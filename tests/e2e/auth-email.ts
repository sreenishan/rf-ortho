/**
 * Email + password sign-in, sign-up, verification and password reset, end to end: a local fake Resend API captures
 * the emails, and a second app server (port 3107) uses EMAIL_PROVIDER=resend against it. Needs a production build and
 * the database running.
 *
 *   npm run test:auth
 *
 * Covers the 20 scenarios in the auth brief (numbered in the step names).
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import "dotenv/config";
import type { BrowserContext, Page } from "playwright-core";
import { PrismaClient } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { launch, assert, overflow } from "./helpers";

const PORT = 3107;
const BASE = `http://localhost:${PORT}`;
const RUN = Date.now().toString(36);
const EMAIL = `dr.test.${RUN}@clinic.example`;
const MOBILE = `9${String(Date.now()).slice(-9)}`;
const PASSWORD = "Tr4ction-Splint!";
const NEW_PASSWORD = "Fibula#Cast-2027";

type Mail = { to: string; subject: string; html: string; text: string; from: string; auth?: string };
const inbox: Mail[] = [];
const fakeResend = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    if (req.method === "POST" && req.url === "/emails") {
      const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
      inbox.push({ to: body.to?.[0], subject: body.subject, html: body.html, text: body.text, from: body.from, auth: req.headers.authorization });
      return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: `fake-${inbox.length}` }));
    }
    res.writeHead(404).end();
  });
});
const mailsTo = (to: string) => inbox.filter((m) => m.to === to);
const linkIn = (m: Mail, path: string) => {
  const url = m.text.match(new RegExp(`https?://[^\\s]+${path}\\?token=[A-Za-z0-9_-]+`))?.[0];
  assert(url, `no ${path} link in "${m.subject}"`);
  return url;
};
async function waitForMail(to: string, count: number, ms = 8000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (mailsTo(to).length >= count) return mailsTo(to)[count - 1];
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`expected ${count} email(s) to ${to}, got ${mailsTo(to).length}`);
}

/** The next email to `to` whose subject matches `re` (after the `seen` ones already there). */
async function nextMail(to: string, re: RegExp, seen: number, ms = 8000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const list = mailsTo(to).filter((m) => re.test(m.subject));
    if (list.length > seen) return list.at(-1)!;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no new "${re.source}" email to ${to}`);
}
const RESET = /Reset your/;

const results: { name: string; ok: boolean; note?: string }[] = [];
async function step(name: string, fn: () => Promise<string | void>) {
  try {
    results.push({ name, ok: true, note: (await fn()) || undefined });
  } catch (e) {
    results.push({ name, ok: false, note: (e as Error).message.split("\n")[0] });
  }
}

async function waitFor(url: string, ms = 90_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function signIn(page: Page, email: string, password: string, remember = false) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  if (remember) await page.getByRole("checkbox", { name: /Remember me/ }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
// The sign-in error box (not Next.js's own, empty route-announcer alert).
const alertText = async (page: Page) => {
  const box = page.locator("#login-error");
  await box.waitFor();
  return (await box.innerText()).trim();
};
const sessionCookie = async (ctx: BrowserContext) => (await ctx.cookies()).find((c) => c.name === "rfo_session");

(async () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  await new Promise<void>((r) => fakeResend.listen(0, "127.0.0.1", r));
  const resendUrl = `http://127.0.0.1:${(fakeResend.address() as AddressInfo).port}`;
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env: {
      ...process.env, APP_URL: BASE, EMAIL_PROVIDER: "resend", RESEND_API_URL: resendUrl, RESEND_API_KEY: "re_test_key_e2e",
      EMAIL_FROM: "RF Health Ortho <no-reply@clinic.example>",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverLog = "";
  app.stdout.on("data", (d) => (serverLog += d));
  app.stderr.on("data", (d) => (serverLog += d));
  const browser = await launch();
  try {
    await waitFor(`${BASE}/api/health`);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();

    await step("17 Protected pages redirect to sign-in without a session", async () => {
      await page.goto(`${BASE}/patients`);
      await page.waitForURL(/\/login/);
      const res = await page.request.get(`${BASE}/api/files/x`, { maxRedirects: 0 });
      assert(res.status() !== 200, "file API answered without a session");
    });

    await step("3 Empty sign-in shows field errors (no request sent)", async () => {
      await page.goto(`${BASE}/login`);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByText("Enter your email address").waitFor();
      await page.getByText("Enter your password").waitFor();
    });

    await step("4 Invalid email format is rejected", async () => {
      await page.getByLabel("Email address").fill("not-an-email");
      await page.getByLabel("Password", { exact: true }).fill("whatever");
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByText(/Enter a valid email address/).waitFor();
    });

    await step("7 + 8 Sign-up: mismatched and weak passwords are refused", async () => {
      await page.goto(`${BASE}/signup`);
      await page.getByLabel("Clinic name").fill("E2E Ortho Clinic");
      await page.getByLabel("Full name").fill("Dr. Test Surgeon");
      await page.getByLabel("Email address").fill(EMAIL);
      await page.getByLabel("Mobile number").fill(MOBILE);
      await page.getByLabel("Password", { exact: true }).fill("password123");
      await page.getByLabel("Confirm password").fill("password124");
      await page.getByRole("checkbox", { name: /I agree/ }).click();
      await page.getByRole("button", { name: "Create account" }).click();
      await page.getByText("The passwords don’t match").waitFor();
      await page.locator("#password-error").waitFor();
      const weak = await page.locator("#password-error").innerText();
      assert(/at least three|too common|10 characters/.test(weak), `weak password message: ${weak}`);
      assert((await prisma.user.count({ where: { email: EMAIL } })) === 0, "account created despite errors");
      return weak;
    });

    await step("5 Successful registration creates a new clinic + doctor and sends a confirmation email", async () => {
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByLabel("Confirm password").fill(PASSWORD);
      await page.getByRole("button", { name: "Create account" }).click();
      await page.getByText(/Check your inbox/).waitFor();
      const mail = await waitForMail(EMAIL, 1);
      assert(/Confirm your email/.test(mail.subject), `subject: ${mail.subject}`);
      assert(mail.auth === "Bearer re_test_key_e2e", "Resend key not sent as a Bearer token");
      const u = await prisma.user.findFirstOrThrow({ where: { email: EMAIL }, include: { clinic: true } });
      assert(u.role === "DOCTOR" && u.clinic.name === "E2E Ortho Clinic", "wrong role or clinic");
      assert(u.passwordHash?.startsWith("scrypt$") && !u.passwordHash.includes(PASSWORD), "password not hashed");
      assert(!u.emailVerifiedAt, "verified before clicking the link");
      const audit = await prisma.auditLog.count({ where: { clinicId: u.clinicId, entity: { in: ["Clinic", "User"] }, action: "CREATE" } });
      assert(audit === 2, `audit rows: ${audit}`);
    });

    await step("6 Registering an existing email: same message, no second account, owner is told", async () => {
      await page.goto(`${BASE}/signup`);
      await page.getByLabel("Clinic name").fill("Someone Else Clinic");
      await page.getByLabel("Full name").fill("Mr. Intruder");
      await page.getByLabel("Email address").fill(EMAIL.toUpperCase());
      await page.getByLabel("Mobile number").fill("9000000999");
      await page.getByLabel("Password", { exact: true }).fill("Another-Strong-1");
      await page.getByLabel("Confirm password").fill("Another-Strong-1");
      await page.getByRole("checkbox", { name: /I agree/ }).click();
      await page.getByRole("button", { name: "Create account" }).click();
      await page.getByText(/Check your inbox/).waitFor();
      const mail = await waitForMail(EMAIL, 2);
      assert((await prisma.user.count({ where: { email: EMAIL } })) === 1, "second account created");
      assert((await prisma.clinic.count({ where: { name: "Someone Else Clinic" } })) === 0, "clinic created for duplicate");
      return `email: "${mail.subject}"`; // unverified + has password → a fresh confirmation link
    });

    await step("9 Unverified account can't sign in; the confirmation link verifies it", async () => {
      await signIn(page, EMAIL, PASSWORD);
      await page.getByText(/confirm your email address first/i).waitFor();
      const mail = mailsTo(EMAIL).at(-1)!;
      const link = linkIn(mail, "/verify-email");
      await page.goto(link);
      await page.getByRole("button", { name: "Confirm email" }).click();
      await page.waitForURL(/\/login\?verified=1/);
      await page.getByText("Email confirmed. You can sign in now.").waitFor();
      await page.goto(link);
      await page.getByText("Email already confirmed").waitFor();
    });

    await step("2 Wrong password and unknown email get the same message", async () => {
      await signIn(page, EMAIL, "Wrong-Password-99");
      const a = await alertText(page);
      await signIn(page, `nobody.${RUN}@clinic.example`, "Wrong-Password-99");
      const b = await alertText(page);
      assert(a === b && /don’t match/.test(a), `messages differ: "${a}" vs "${b}"`);
    });

    await step("1 + 18 Successful sign-in lands the doctor on Today", async () => {
      await signIn(page, EMAIL, PASSWORD);
      await page.waitForURL(/\/today/);
      await page.getByText("E2E Ortho Clinic").first().waitFor();
      const c = await sessionCookie(ctx);
      assert(c && c.httpOnly && c.sameSite === "Lax", "session cookie not httpOnly/Lax");
      assert(c.expires === -1, "without Remember me the cookie should end with the browser session");
    });

    await step("15 + 20 Session survives refresh; signed-in users are sent away from sign-in pages", async () => {
      await page.reload();
      await page.waitForURL(/\/today/);
      for (const p of ["/login", "/signup", "/forgot-password"]) {
        await page.goto(`${BASE}${p}`);
        await page.waitForURL(/\/today/);
      }
    });

    await step("16 Sign out ends the session; Back doesn't bring the data back", async () => {
      await page.getByRole("button", { name: /Dr\. Test Surgeon/ }).click();
      await page.getByRole("menuitem", { name: "Sign out" }).click();
      await page.waitForURL(/\/login/, { timeout: 10_000 });
      assert(!(await sessionCookie(ctx)), "session cookie still set");
      await page.goBack();
      await page.reload();
      await page.waitForURL(/\/login/);
    });

    await step("Remember me keeps the session for 30 days", async () => {
      await signIn(page, EMAIL, PASSWORD, true);
      await page.waitForURL(/\/today/);
      const c = await sessionCookie(ctx);
      const days = c ? (c.expires * 1000 - Date.now()) / 86_400_000 : 0;
      assert(days > 29 && days <= 30.1, `cookie lifetime ${days.toFixed(1)} days`);
    });

    await step("10 Forgot password: same answer for unknown emails; real account gets the link", async () => {
      const other = await browser.newContext();
      const p2 = await other.newPage();
      await p2.goto(`${BASE}/forgot-password`);
      await p2.getByLabel("Email address").fill(`ghost.${RUN}@clinic.example`);
      await p2.getByRole("button", { name: "Send reset link" }).click();
      const ghost = await p2.getByRole("status").innerText();
      await p2.goto(`${BASE}/forgot-password`);
      await p2.getByLabel("Email address").fill(EMAIL);
      await p2.getByRole("button", { name: "Send reset link" }).click();
      const real = await p2.getByRole("status").innerText();
      assert(ghost === real, "forgot-password answer reveals whether the email exists");
      assert(mailsTo(`ghost.${RUN}@clinic.example`).length === 0, "email sent to an unknown address");
      const mail = await nextMail(EMAIL, RESET, 0);
      assert(/expires in 30 minutes/.test(mail.text) && !/patient/i.test(mail.subject), "reset email content");
      await other.close();
    });

    await step("13 Invalid reset link shows a clear message", async () => {
      const p3 = await ctx.newPage();
      await p3.goto(`${BASE}/reset-password?token=not-a-real-token`);
      await p3.getByText("This link isn’t valid").waitFor();
      await p3.goto(`${BASE}/reset-password`);
      await p3.getByText("This link isn’t valid").waitFor();
      await p3.close();
    });

    await step("12 Expired reset link is refused", async () => {
      const ctxX = await browser.newContext();
      const px = await ctxX.newPage();
      await px.goto(`${BASE}/forgot-password`);
      await px.getByLabel("Email address").fill(EMAIL);
      await px.getByRole("button", { name: "Send reset link" }).click();
      await px.getByRole("status").waitFor();
      const mail = await nextMail(EMAIL, RESET, 1);
      const link = linkIn(mail, "/reset-password");
      const user = await prisma.user.findFirstOrThrow({ where: { email: EMAIL } });
      await prisma.authToken.updateMany({ where: { userId: user.id, kind: "RESET_PASSWORD", usedAt: null }, data: { expiresAt: new Date(Date.now() - 60_000) } });
      await px.goto(link);
      await px.getByText("This link has expired").waitFor();
      await ctxX.close();
    });

    await step("11 + 14 Valid reset link: new password saved, all devices signed out, link single-use", async () => {
      // `page` is signed in (Remember me); reset from another browser.
      const ctxR = await browser.newContext();
      const pr = await ctxR.newPage();
      await pr.goto(`${BASE}/forgot-password`);
      await pr.getByLabel("Email address").fill(EMAIL);
      await pr.getByRole("button", { name: "Send reset link" }).click();
      await pr.getByRole("status").waitFor();
      const mail = await nextMail(EMAIL, RESET, 2); // 3rd reset email (steps 10 and 12 sent the first two)
      const link = linkIn(mail, "/reset-password");
      await pr.goto(link);
      await pr.getByLabel("New password", { exact: true }).fill("short");
      await pr.getByLabel("Confirm new password").fill("short");
      await pr.getByRole("button", { name: "Save new password" }).click();
      await pr.locator("#password-error").waitFor();
      await pr.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
      await pr.getByLabel("Confirm new password").fill(NEW_PASSWORD);
      await pr.getByRole("button", { name: "Save new password" }).click();
      await pr.waitForURL(/\/login\?reset=1/);
      await pr.getByText("Password updated.").waitFor();
      // The other device (page) is signed out.
      await page.goto(`${BASE}/today`);
      await page.waitForURL(/\/login/);
      // Old password fails, new one works; the link can't be used again.
      await signIn(pr, EMAIL, PASSWORD);
      await pr.getByText(/don’t match/).waitFor();
      await signIn(pr, EMAIL, NEW_PASSWORD);
      await pr.waitForURL(/\/today/);
      await pr.goto(link);
      await pr.getByText("This link has already been used").waitFor();
      const audit = await prisma.auditLog.count({ where: { entity: "User", action: "UPDATE", diff: { path: ["field"], equals: "password" }, actorId: (await prisma.user.findFirstOrThrow({ where: { email: EMAIL } })).id } });
      assert(audit === 1, `password audit rows: ${audit}`);
      await ctxR.close();
    });

    await step("18 Staff added by the doctor set a password via the reset link and land on their home", async () => {
      const doc = await prisma.user.findFirstOrThrow({ where: { email: EMAIL } });
      const staffEmail = `front.${RUN}@clinic.example`;
      await prisma.user.create({ data: { clinicId: doc.clinicId, name: "Front Desk Tester", mobile: `8${String(Date.now()).slice(-9)}`, email: staffEmail, role: "FRONT_DESK", createdById: doc.id } });
      const ctxS = await browser.newContext();
      const ps = await ctxS.newPage();
      await ps.goto(`${BASE}/forgot-password`);
      await ps.getByLabel("Email address").fill(staffEmail);
      await ps.getByRole("button", { name: "Send reset link" }).click();
      const mail = await waitForMail(staffEmail, 1);
      await ps.goto(linkIn(mail, "/reset-password"));
      await ps.getByLabel("New password", { exact: true }).fill("Plaster-Room-88!");
      await ps.getByLabel("Confirm new password").fill("Plaster-Room-88!");
      await ps.getByRole("button", { name: "Save new password" }).click();
      await ps.waitForURL(/\/login\?reset=1/);
      await signIn(ps, staffEmail, "Plaster-Room-88!");
      await ps.waitForURL(/\/today/);
      // Front desk can't open doctor-only settings: enforced on the server, not just hidden.
      await ps.goto(`${BASE}/settings/users`);
      await ps.waitForURL(/denied=1|\/today/);
      await ctxS.close();
    });

    await step("19 Mobile (375 px): sign-in screens fit without sideways scrolling", async () => {
      const m = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
      const pm = await m.newPage();
      const bad: string[] = [];
      for (const p of ["/login", "/signup", "/forgot-password", "/reset-password?token=x", "/verify-email?token=x"]) {
        await pm.goto(`${BASE}${p}`);
        const o = await pm.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
        if (o) bad.push(p);
      }
      await m.close();
      assert(!bad.length, `overflow on ${bad.join(", ")}`);
      void overflow;
    });

    await step("Rate limit: repeated wrong passwords are throttled", async () => {
      const t = await browser.newContext();
      const pt = await t.newPage();
      let last = "";
      for (let i = 0; i < 11; i++) {
        await signIn(pt, `throttle.${RUN}@clinic.example`, "Wrong-Password-99");
        last = await alertText(pt);
      }
      await t.close();
      assert(/Too many attempts/.test(last), `11th attempt said: ${last}`);
    });

    await step("No passwords, tokens or full emails in the server log", async () => {
      for (const secret of [PASSWORD, NEW_PASSWORD, "re_test_key_e2e", EMAIL]) assert(!serverLog.includes(secret), `server log contains ${secret.slice(0, 4)}…`);
      const tokens = inbox.flatMap((m) => m.text.match(/token=([A-Za-z0-9_-]{43})/g) ?? []);
      assert(tokens.length > 0 && tokens.every((tk) => !serverLog.includes(tk)), "a link token appears in the server log");
      assert(!/"level":"error"|Error:/.test(serverLog.replace(/\[mail\][^\n]*/g, "")), `server errors: ${serverLog.split("\n").find((l) => /error/i.test(l))}`);
    });

    await ctx.close();
  } finally {
    await browser.close();
    app.kill();
    fakeResend.close();
    await prisma.$disconnect();
  }

  console.log("\nEmail + password auth (fake Resend, real app)");
  for (const r of results) console.log(`${r.ok ? "✔" : "✘"} ${r.name}${r.note ? `  ${r.note}` : ""}`);
  console.log(`${results.filter((r) => r.ok).length}/${results.length} passed · ${inbox.length} emails captured`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
