/**
 * Orthopaedic doctor authentication, end to end: username + password sign-in, doctor registration, email
 * verification, platform-admin approval (approve / reject / suspend / reactivate), forgot + reset password.
 * A local fake Resend API captures the emails; a second app server (port 3107) uses EMAIL_PROVIDER=resend against it.
 * Needs a production build and the database running.
 *
 *   npm run test:auth
 *
 * Step names carry the scenario numbers from the auth brief (1–15) plus extra security checks.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import "dotenv/config";
import type { BrowserContext, Page } from "playwright-core";
import { PrismaClient } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../../src/lib/auth/password";
import { launch, assert } from "./helpers";

const PORT = 3107;
const BASE = `http://localhost:${PORT}`;
const RUN = Date.now().toString(36);
const ADMIN_EMAIL = `ops.${RUN}@rfhealth.example`;
const ADMIN = { username: `ops${RUN}`, password: "Platform-Admin-91!" };

const DOC = {
  name: "Dr. Test Surgeon", username: `dr.test${RUN}`, email: `dr.test.${RUN}@clinic.example`, mobile: `9${String(Date.now()).slice(-9)}`,
  password: "Tr4ction-Splint!", council: "Tamil Nadu Medical Council", reg: `TNMC ${RUN.toUpperCase()}`, clinic: "E2E Ortho Clinic", city: "Chennai",
};
const NEW_PASSWORD = "Fibula#Cast-2027";

// ── Fake Resend ─────────────────────────────────────────────────────────────
type Mail = { to: string; subject: string; text: string; auth?: string };
const inbox: Mail[] = [];
const fakeResend = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    if (req.method === "POST" && req.url === "/emails") {
      const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
      inbox.push({ to: body.to?.[0], subject: body.subject, text: body.text, auth: req.headers.authorization });
      return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: `fake-${inbox.length}` }));
    }
    res.writeHead(404).end();
  });
});
const mailsTo = (to: string, re: RegExp) => inbox.filter((m) => m.to === to && re.test(m.subject));
async function nextMail(to: string, re: RegExp, seen: number, ms = 8000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const list = mailsTo(to, re);
    if (list.length > seen) return list.at(-1)!;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no new "${re.source}" email to ${to}`);
}
const linkIn = (m: Mail, path: string) => {
  const url = m.text.match(new RegExp(`https?://[^\\s]+${path}\\?token=[A-Za-z0-9_-]+`))?.[0];
  assert(url, `no ${path} link in "${m.subject}"`);
  return url;
};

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

// ── Page helpers ────────────────────────────────────────────────────────────
async function signIn(page: Page, username: string, password: string, remember = false) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  if (remember) await page.getByRole("checkbox", { name: /Remember me/ }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
/** The sign-in error box (not Next.js's own, empty route-announcer alert). */
const loginError = async (page: Page) => {
  const box = page.locator("#login-error");
  await box.waitFor();
  return (await box.innerText()).trim();
};
const sessionCookie = async (ctx: BrowserContext) => (await ctx.cookies()).find((c) => c.name === "rfo_session");

async function register(page: Page, d: typeof DOC) {
  await page.goto(`${BASE}/signup`);
  await page.getByLabel("Doctor full name").fill(d.name);
  await page.getByLabel("Username").fill(d.username);
  await page.getByLabel("Email address").fill(d.email);
  await page.getByLabel("Mobile number").fill(d.mobile);
  await page.getByLabel("Password", { exact: true }).fill(d.password);
  await page.getByLabel("Confirm password").fill(d.password);
  await page.getByLabel("Medical registration number").fill(d.reg);
  await page.getByLabel("Medical council / registration authority").selectOption(d.council);
  await page.getByRole("button", { name: "MBBS", exact: true }).click();
  await page.getByRole("button", { name: "MS (Orthopaedics)", exact: true }).click();
  await page.getByLabel("Specialization").selectOption("Spine Surgery");
  await page.getByLabel("Years of experience").fill("9");
  await page.getByLabel("Hospital / clinic name").fill(d.clinic);
  await page.getByLabel("City").fill(d.city);
  await page.getByRole("checkbox", { name: /Terms and Conditions/ }).click();
  await page.getByRole("checkbox", { name: /Privacy Policy/ }).click();
  await page.getByRole("button", { name: "Register as Orthopaedic Doctor" }).click();
}

async function adminDecide(page: Page, doctorName: string, decision: "Approve" | "Reject" | "Suspend" | "Reactivate", tab: string, reason?: string) {
  await page.goto(`${BASE}/admin?status=${tab}`);
  await page.getByRole("link", { name: new RegExp(doctorName) }).first().click();
  await page.waitForURL(/\/admin\/doctors\//);
  if (reason) await page.getByLabel(/Reason/).fill(reason);
  await page.getByRole("button", { name: decision, exact: true }).click();
  await page.getByRole("status").filter({ hasText: /approved|rejected|suspended|reactivated/ }).waitFor();
}

(async () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  await prisma.platformAdmin.create({ data: { username: ADMIN.username, name: "Ops Tester", email: ADMIN_EMAIL, passwordHash: await hashPassword(ADMIN.password) } });

  await new Promise<void>((r) => fakeResend.listen(0, "127.0.0.1", r));
  const resendUrl = `http://127.0.0.1:${(fakeResend.address() as AddressInfo).port}`;
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env: {
      ...process.env, APP_URL: BASE, EMAIL_PROVIDER: "resend", RESEND_API_URL: resendUrl, RESEND_API_KEY: "re_test_key_e2e",
      EMAIL_FROM: "RF Health Ortho <no-reply@clinic.example>", ADMIN_NOTIFY_EMAIL: ADMIN_EMAIL,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverLog = "";
  app.stdout.on("data", (d) => (serverLog += d));
  app.stderr.on("data", (d) => (serverLog += d));
  const browser = await launch();
  try {
    await waitFor(`${BASE}/api/health`);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const admin = await adminCtx.newPage();

    await step("14 Internal pages and the admin area need a sign-in", async () => {
      await page.goto(`${BASE}/today`);
      await page.waitForURL(/\/login/);
      await page.goto(`${BASE}/admin`);
      await page.waitForURL(/\/admin\/login/);
    });

    await step("2a Empty sign-in shows field errors", async () => {
      await page.goto(`${BASE}/login`);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByText("Enter your username").waitFor();
      await page.getByText("Enter your password").waitFor();
    });

    await step("4 Doctor registration: profile + professional details saved, status Pending Verification", async () => {
      // A weak password is refused first.
      await register(page, { ...DOC, password: "password123" });
      await page.locator("#password-error").waitFor();
      assert((await prisma.user.count({ where: { username: DOC.username } })) === 0, "created despite a weak password");
      await register(page, DOC);
      await page.getByText(/Registration received/).waitFor();
      await nextMail(DOC.email, /Confirm your email/, 0);
      const u = await prisma.user.findFirstOrThrow({ where: { username: DOC.username }, include: { clinic: true } });
      assert(u.role === "DOCTOR" && u.accountStatus === "PENDING_VERIFICATION", `role ${u.role}, status ${u.accountStatus}`);
      assert(u.registrationNo === DOC.reg && u.medicalCouncil === DOC.council && u.specialization === "Spine Surgery" && u.experienceYears === 9, "professional details not saved");
      assert(u.qualifications === "MBBS, MS (Orthopaedics)" && u.clinic.name === DOC.clinic && u.clinic.city === DOC.city, "qualifications / clinic not saved");
      assert(u.passwordHash?.startsWith("scrypt$") && !u.passwordHash.includes(DOC.password), "password not hashed");
      await page.waitForURL(/\/login\?registered=1/, { timeout: 12_000 }); // sent to sign-in after the success message
    });

    await step("3 Duplicate username (any letter case) is refused", async () => {
      await register(page, { ...DOC, username: DOC.username.toUpperCase(), email: `other.${RUN}@clinic.example`, mobile: "9000000999" });
      await page.getByText("That username is already taken").waitFor();
      assert((await prisma.user.count({ where: { email: `other.${RUN}@clinic.example` } })) === 0, "second account created");
    });

    await step("6a Pending verification: can't sign in, by password or by mobile code", async () => {
      await signIn(page, DOC.username, DOC.password);
      assert(/confirm your email/i.test(await loginError(page)), "wrong message");
      await page.goto(`${BASE}/login?mode=mobile`);
      await page.getByLabel("Mobile number").fill(DOC.mobile);
      await page.getByRole("button", { name: "Send code" }).click();
      await page.getByLabel("6-digit code").fill("123456");
      await page.getByText(/code didn’t work/).waitFor();
      assert(!(await sessionCookie(ctx)), "a session was created");
    });

    await step("5 Email verification moves the account to Pending Admin Approval and alerts the admins", async () => {
      const link = linkIn(mailsTo(DOC.email, /Confirm your email/).at(-1)!, "/verify-email");
      await page.goto(link);
      await page.getByRole("button", { name: "Confirm email" }).click();
      await page.waitForURL(/\/login\?verified=1/);
      const u = await prisma.user.findFirstOrThrow({ where: { username: DOC.username } });
      assert(u.accountStatus === "PENDING_APPROVAL" && u.emailVerifiedAt, `status ${u.accountStatus}`);
      const alert = await nextMail(ADMIN_EMAIL, /New orthopaedic doctor to review/, 0);
      assert(alert.text.includes(DOC.reg), "admin email lacks the registration number");
    });

    await step("6b Pending admin approval: still can't sign in", async () => {
      await signIn(page, DOC.username, DOC.password);
      assert(/being reviewed/.test(await loginError(page)), "wrong message");
    });

    await step("Admin sign-in: wrong password refused, right one accepted, both audited", async () => {
      await admin.goto(`${BASE}/admin/login`);
      await admin.getByLabel("Admin username").fill(ADMIN.username);
      await admin.getByLabel("Password", { exact: true }).fill("Wrong-Password-1");
      await admin.getByRole("button", { name: "Sign in" }).click();
      await admin.locator("#login-error").waitFor();
      await admin.getByLabel("Admin username").fill(ADMIN.username);
      await admin.getByLabel("Password", { exact: true }).fill(ADMIN.password);
      await admin.getByRole("button", { name: "Sign in" }).click();
      await admin.waitForURL(/\/admin$/);
      const a = await prisma.platformAdmin.findUniqueOrThrow({ where: { username: ADMIN.username } });
      const audit = await prisma.platformAudit.count({ where: { adminId: a.id, action: { in: ["LOGIN", "LOGIN_FAILED"] } } });
      assert(audit === 2, `admin sign-in audit rows: ${audit}`);
    });

    await step("7 Admin approves → doctor emailed → approved doctor signs in (username, any case) to the dashboard", async () => {
      await adminDecide(admin, DOC.name, "Approve", "PENDING_APPROVAL");
      await nextMail(DOC.email, /is approved/, 0);
      await signIn(page, DOC.username.toUpperCase(), DOC.password);
      await page.waitForURL(/\/today/);
      await page.getByText(DOC.clinic).first().waitFor();
      const c = await sessionCookie(ctx);
      assert(c && c.httpOnly && c.sameSite === "Lax" && c.expires === -1, "session cookie flags / lifetime");
      // An approved doctor's clinic session still can't open the admin area (no self-approval).
      await page.goto(`${BASE}/admin`);
      await page.waitForURL(/\/admin\/login/);
    });

    await step("1 + 12 Valid sign-in survives refresh; signed-in doctors are sent away from sign-in pages", async () => {
      await page.goto(`${BASE}/today`);
      await page.reload();
      await page.waitForURL(/\/today/);
      for (const p of ["/login", "/signup", "/forgot-password"]) {
        await page.goto(`${BASE}${p}`);
        await page.waitForURL(/\/today/);
      }
    });

    await step("13 Logout ends the session; Back doesn't bring the dashboard back", async () => {
      await page.getByRole("button", { name: /Dr\. Test Surgeon/ }).click();
      await page.getByRole("menuitem", { name: "Sign out" }).click();
      await page.waitForURL(/\/login/);
      assert(!(await sessionCookie(ctx)), "session cookie still set");
      await page.goBack();
      await page.reload();
      await page.waitForURL(/\/login/);
    });

    await step("2b Wrong password and unknown username get the same message", async () => {
      await signIn(page, DOC.username, "Wrong-Password-99");
      const a = await loginError(page);
      await signIn(page, `nobody${RUN}`, "Wrong-Password-99");
      const b = await loginError(page);
      assert(a === b && /don’t match/.test(a), `"${a}" vs "${b}"`);
    });

    await step("Remember me keeps the session for 30 days", async () => {
      await signIn(page, DOC.username, DOC.password, true);
      await page.waitForURL(/\/today/);
      const c = await sessionCookie(ctx);
      const days = c ? (c.expires * 1000 - Date.now()) / 86_400_000 : 0;
      assert(days > 29 && days <= 30.1, `cookie lifetime ${days.toFixed(1)} days`);
    });

    await step("9 Suspension ends open sessions at once; suspended doctor sees the reason; reactivation restores access", async () => {
      await adminDecide(admin, DOC.name, "Suspend", "APPROVED", "Registration certificate expired");
      await page.goto(`${BASE}/today`);
      await page.waitForURL(/\/login/);
      await signIn(page, DOC.username, DOC.password);
      const msg = await loginError(page);
      assert(/suspended/.test(msg) && /certificate expired/.test(msg), msg);
      await nextMail(DOC.email, /suspended/, 0);
      await adminDecide(admin, DOC.name, "Reactivate", "SUSPENDED");
      await signIn(page, DOC.username, DOC.password);
      await page.waitForURL(/\/today/);
    });

    await step("10 Forgot password: username + registered email; a wrong pair gets the same answer and no email", async () => {
      const other = await browser.newContext();
      const p2 = await other.newPage();
      const ask = async (u: string, e: string) => {
        await p2.goto(`${BASE}/forgot-password`);
        await p2.getByLabel("Username").fill(u);
        await p2.getByLabel("Registered email address").fill(e);
        await p2.getByRole("button", { name: "Send reset link" }).click();
        return p2.getByRole("status").innerText();
      };
      const wrongPair = await ask(DOC.username, `someone.${RUN}@clinic.example`);
      const unknown = await ask(`ghost${RUN}`, DOC.email);
      const real = await ask(DOC.username, DOC.email);
      assert(wrongPair === real && unknown === real, "the answer reveals whether the account exists");
      const reset = await nextMail(DOC.email, /Reset your/, 0);
      assert(mailsTo(`someone.${RUN}@clinic.example`, /./).length === 0, "email sent to a non-matching address");
      assert(mailsTo(DOC.email, /Reset your/).length === 1, "reset sent for a wrong username + right email");
      assert(/30 minutes/.test(reset.text), "reset email content");
      await other.close();
    });

    await step("Expired and invalid reset links are refused", async () => {
      const link = linkIn(mailsTo(DOC.email, /Reset your/).at(-1)!, "/reset-password");
      const u = await prisma.user.findFirstOrThrow({ where: { username: DOC.username } });
      await prisma.authToken.updateMany({ where: { userId: u.id, kind: "RESET_PASSWORD", usedAt: null }, data: { expiresAt: new Date(Date.now() - 60_000) } });
      const px = await ctx.newPage();
      await px.goto(link);
      await px.getByText("This link has expired").waitFor();
      await px.goto(`${BASE}/reset-password?token=not-a-real-token`);
      await px.getByText("This link isn’t valid").waitFor();
      await px.close();
    });

    await step("11 Password reset: new password saved, all devices signed out, old password and link dead", async () => {
      const ctxR = await browser.newContext();
      const pr = await ctxR.newPage();
      await pr.goto(`${BASE}/forgot-password`);
      await pr.getByLabel("Username").fill(DOC.username);
      await pr.getByLabel("Registered email address").fill(DOC.email);
      await pr.getByRole("button", { name: "Send reset link" }).click();
      const link = linkIn(await nextMail(DOC.email, /Reset your/, 1), "/reset-password");
      await pr.goto(link);
      await pr.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
      await pr.getByLabel("Confirm new password").fill(NEW_PASSWORD);
      await pr.getByRole("button", { name: "Save new password" }).click();
      await pr.waitForURL(/\/login\?reset=1/);
      await page.goto(`${BASE}/today`); // the other device
      await page.waitForURL(/\/login/);
      await signIn(pr, DOC.username, DOC.password);
      assert(/don’t match/.test(await loginError(pr)), "old password still works");
      await signIn(pr, DOC.username, NEW_PASSWORD);
      await pr.waitForURL(/\/today/);
      await pr.goto(link);
      await pr.getByText("This link has already been used").waitFor();
      await ctxR.close();
    });

    await step("8 Rejected doctor: admin rejects with a reason; the doctor sees it at sign-in and is emailed", async () => {
      const D2 = { ...DOC, name: "Dr. Second Applicant", username: `dr.second${RUN}`, email: `second.${RUN}@clinic.example`, mobile: `8${String(Date.now()).slice(-9)}`, reg: `KMC ${RUN}` };
      const c2 = await browser.newContext();
      const p2 = await c2.newPage();
      await register(p2, D2);
      await p2.getByText(/Registration received/).waitFor();
      await p2.goto(linkIn(await nextMail(D2.email, /Confirm your email/, 0), "/verify-email"));
      await p2.getByRole("button", { name: "Confirm email" }).click();
      await p2.waitForURL(/verified=1/);
      await adminDecide(admin, D2.name, "Reject", "PENDING_APPROVAL", "Registration number not found with the council");
      await nextMail(D2.email, /About your/, 0);
      await signIn(p2, D2.username, D2.password);
      const msg = await loginError(p2);
      assert(/wasn’t approved/.test(msg) && /not found with the council/.test(msg), msg);
      await c2.close();
    });

    await step("Change password in Settings → My account: needs the current one, signs out other devices", async () => {
      const THIRD = "Patella#Brace-2028";
      const a = await browser.newContext();
      const b = await browser.newContext();
      const pa = await a.newPage();
      const pb = await b.newPage();
      await signIn(pa, DOC.username, NEW_PASSWORD);
      await pa.waitForURL(/\/today/);
      await signIn(pb, DOC.username, NEW_PASSWORD);
      await pb.waitForURL(/\/today/);
      await pa.goto(`${BASE}/settings/account`);
      await pa.getByLabel("Current password").fill("Not-My-Password-1");
      await pa.getByLabel("New password", { exact: true }).fill(THIRD);
      await pa.getByLabel("Confirm new password").fill(THIRD);
      await pa.getByRole("button", { name: "Change password" }).click();
      await pa.getByText("That isn’t your current password").waitFor();
      await pa.getByLabel("Current password").fill(NEW_PASSWORD);
      await pa.getByRole("button", { name: "Change password" }).click();
      await pa.getByText(/Password changed/).waitFor();
      await pa.goto(`${BASE}/today`); // this device stays signed in
      await pa.waitForURL(/\/today/);
      await pb.goto(`${BASE}/today`); // the other device is signed out
      await pb.waitForURL(/\/login/);
      await signIn(pb, DOC.username, NEW_PASSWORD);
      assert(/don’t match/.test(await loginError(pb)), "old password still works");
      await signIn(pb, DOC.username, THIRD);
      await pb.waitForURL(/\/today/);
      await a.close();
      await b.close();
    });

    await step("Admin decisions are audited (platform + clinic audit); reserved usernames refused", async () => {
      const u = await prisma.user.findFirstOrThrow({ where: { username: DOC.username } });
      const actions = (await prisma.platformAudit.findMany({ where: { targetId: u.id }, orderBy: { createdAt: "asc" } })).map((a) => a.action);
      assert(actions.join() === "APPROVE,SUSPEND,REACTIVATE", actions.join());
      const clinicRows = await prisma.auditLog.count({ where: { entityId: u.id, actorId: { startsWith: "admin:" } } });
      assert(clinicRows === 3, `clinic audit rows ${clinicRows}`);
      await admin.goto(`${BASE}/admin/doctors/${u.id}`);
      await admin.getByLabel("Username", { exact: true }).fill("admin");
      await admin.getByRole("button", { name: "Change" }).click();
      await admin.getByText(/reserved/).waitFor();
    });

    await step("15 Mobile (375 px): sign-in, registration, recovery and admin screens fit", async () => {
      const m = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
      const pm = await m.newPage();
      const bad: string[] = [];
      for (const p of ["/login", "/signup", "/forgot-password", "/reset-password?token=x", "/verify-email?token=x", "/admin/login"]) {
        await pm.goto(`${BASE}${p}`);
        if (await pm.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(p);
      }
      await m.addCookies((await adminCtx.cookies()).filter((c) => c.name === "rfo_admin"));
      await pm.goto(`${BASE}/admin?status=APPROVED`);
      await pm.getByRole("heading", { name: "Doctors" }).waitFor();
      if (await pm.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push("/admin");
      await m.close();
      assert(!bad.length, `overflow on ${bad.join(", ")}`);
    });

    await step("Rate limit: repeated wrong passwords are throttled", async () => {
      const t = await browser.newContext();
      const pt = await t.newPage();
      let last = "";
      for (let i = 0; i < 11; i++) {
        await signIn(pt, `throttle${RUN}`, "Wrong-Password-99");
        last = await loginError(pt);
      }
      await t.close();
      assert(/Too many attempts/.test(last), `11th attempt said: ${last}`);
    });

    await step("No passwords, tokens, keys or full emails in the server log", async () => {
      for (const secret of [DOC.password, NEW_PASSWORD, ADMIN.password, "re_test_key_e2e", DOC.email]) assert(!serverLog.includes(secret), `server log contains ${secret.slice(0, 4)}…`);
      const tokens = inbox.flatMap((m) => m.text.match(/token=([A-Za-z0-9_-]{43})/g) ?? []);
      assert(tokens.length > 0 && tokens.every((tk) => !serverLog.includes(tk)), "a link token appears in the server log");
      assert(!/Error:/.test(serverLog), `server errors: ${serverLog.split("\n").find((l) => /Error:/.test(l))}`);
    });

    await ctx.close();
    await adminCtx.close();
  } finally {
    await browser.close();
    app.kill();
    fakeResend.close();
    await prisma.$disconnect();
  }

  console.log("\nOrthopaedic doctor auth (fake Resend, real app)");
  for (const r of results) console.log(`${r.ok ? "✔" : "✘"} ${r.name}${r.note ? `  ${r.note}` : ""}`);
  console.log(`${results.filter((r) => r.ok).length}/${results.length} passed · ${inbox.length} emails captured`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
