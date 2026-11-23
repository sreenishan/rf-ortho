/**
 * Real-provider login path, end to end, without real SMS: a local fake MSG91 API plus a second app server started with
 * OTP_PROVIDER=msg91 pointing at it. Needs a production build (`npm run build`) and the database running.
 *
 *   npm run test:otp
 *
 * Checks: correct code signs in; wrong and expired codes get the right message; an unregistered number gets the same
 * screen but no SMS is sent (and nothing is verified); an MSG91 outage shows a friendly error.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { launch, assert } from "./helpers";

const PORT = 3105;
const BASE = `http://127.0.0.1:${PORT}`;
const CODE = "424242";

type Call = { path: string; mobile: string | null; otp: string | null; authkey: string | undefined };
const calls: Call[] = [];
let down = false;

const fake = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://fake");
  calls.push({ path: url.pathname, mobile: url.searchParams.get("mobile"), otp: url.searchParams.get("otp"), authkey: req.headers.authkey as string | undefined });
  res.setHeader("content-type", "application/json");
  if (down) return res.writeHead(502).end(JSON.stringify({ message: "bad gateway" }));
  if (url.pathname === "/api/v5/otp") return res.end(JSON.stringify({ type: "success", request_id: "fake-req-1" }));
  if (url.pathname === "/api/v5/otp/verify") {
    const otp = url.searchParams.get("otp");
    if (otp === CODE) return res.end(JSON.stringify({ type: "success", message: "OTP verified success" }));
    if (otp === "000000") return res.end(JSON.stringify({ type: "error", message: "OTP expired" }));
    return res.end(JSON.stringify({ type: "error", message: "OTP not match" }));
  }
  res.writeHead(404).end("{}");
});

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

const results: { name: string; ok: boolean; note?: string }[] = [];
async function step(name: string, fn: () => Promise<string | void>) {
  try {
    results.push({ name, ok: true, note: (await fn()) || undefined });
  } catch (e) {
    results.push({ name, ok: false, note: (e as Error).message.split("\n")[0] });
  }
}

(async () => {
  await new Promise<void>((r) => fake.listen(0, "127.0.0.1", r));
  const fakeUrl = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env: { ...process.env, OTP_PROVIDER: "msg91", MSG91_AUTH_KEY: "test-auth-key", MSG91_OTP_TEMPLATE_ID: "tpl-test", MSG91_BASE_URL: fakeUrl, APP_URL: `http://localhost:${PORT}` },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  app.stdout.on("data", (d) => (log += d));
  app.stderr.on("data", (d) => (log += d));
  const browser = await launch();
  try {
    await waitFor(`${BASE}/api/health`);

    const signIn = async (mobile: string) => {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(`${BASE}/login?mode=mobile`);
      await page.getByLabel("Mobile number").fill(mobile);
      await page.getByRole("button", { name: "Send code" }).click();
      return { ctx, page };
    };
    const typeCode = async (page: import("playwright-core").Page, code: string) => {
      const box = page.getByLabel("6-digit code");
      await box.fill("");
      await box.fill(code);
    };

    await step("Registered number: SMS sent via MSG91 with the key in the header", async () => {
      const { ctx, page } = await signIn("9800000004");
      await page.getByLabel("6-digit code").waitFor();
      const send = calls.find((c) => c.path === "/api/v5/otp" && c.mobile === "919800000004");
      assert(send, "no send call for the registered number");
      assert(send.authkey === "test-auth-key", "authkey header missing");
      assert(!(await page.getByText(/Dev mode: the code is/).count()), "dev hint must not show for a real provider");

      await typeCode(page, "111111");
      await page.getByText("That code didn’t work. Check the number and try again.").waitFor();
      await typeCode(page, "000000");
      await page.getByText("That code has expired. Send a new one.").waitFor();
      await typeCode(page, CODE);
      await page.waitForURL(/\/today/, { timeout: 30_000 });
      await ctx.close();
      return "wrong / expired / correct";
    });

    await step("Unregistered number: same screen, no SMS, nothing verified", async () => {
      const before = calls.length;
      const { ctx, page } = await signIn("9811111111");
      await page.getByLabel("6-digit code").waitFor();
      await typeCode(page, CODE);
      await page.getByText("That code didn’t work. Check the number and try again.").waitFor();
      const touched = calls.slice(before).filter((c) => c.mobile === "919811111111");
      assert(touched.length === 0, `MSG91 was called for an unregistered number (${touched.length}×)`);
      await ctx.close();
      return "0 SMS sent";
    });

    await step("MSG91 outage: friendly error, no crash", async () => {
      down = true;
      const { ctx, page } = await signIn("9800000003");
      await page.getByText("Couldn’t send the code right now. Please try again in a minute.").waitFor();
      down = false;
      await ctx.close();
    });

    await step("Server log never contains the auth key or full numbers", async () => {
      assert(!log.includes("test-auth-key"), "auth key appeared in the server log");
      assert(!/9800000004|9811111111/.test(log), "a mobile number appeared in the server log");
    });
  } finally {
    await browser.close();
    app.kill();
    fake.close();
  }

  console.log("\nMSG91 OTP login (fake MSG91, real app)");
  for (const r of results) console.log(`${r.ok ? "✔" : "✘"} ${r.name}${r.note ? `  ${r.note}` : ""}`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
