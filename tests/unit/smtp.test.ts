import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SMTPServer } from "smtp-server";
import type { AddressInfo } from "node:net";
import { SmtpMailer } from "@/adapters/email";
import { checkEnvironment } from "@/lib/env";
import { loginMethods } from "@/lib/integrations";

// A real SMTP conversation with a local server (no TLS here; Gmail uses port 465 with TLS from the start).
const received: { from: string; to: string[]; data: string; user?: string }[] = [];
const server = new SMTPServer({
  secure: false,
  disabledCommands: ["STARTTLS"],
  allowInsecureAuth: true,
  authMethods: ["PLAIN", "LOGIN"],
  onAuth(auth, _session, cb) {
    if (auth.username === "rfhealthortho@gmail.com" && auth.password === "abcdefghijklmnop") return cb(null, { user: auth.username });
    cb(Object.assign(new Error("Invalid login"), { responseCode: 535 }));
  },
  onData(stream, session, cb) {
    let data = "";
    stream.on("data", (c: Buffer) => (data += c.toString()));
    stream.on("end", () => {
      received.push({ from: session.envelope.mailFrom ? session.envelope.mailFrom.address : "", to: session.envelope.rcptTo.map((r) => r.address), data, user: session.user as string });
      cb();
    });
  },
});
let port = 0;

beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  port = (server.server.address() as AddressInfo).port;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

const opts = (pass: string) => () => ({ host: "127.0.0.1", port, secure: false, user: "rfhealthortho@gmail.com", pass, from: "RF Health Ortho <rfhealthortho@gmail.com>" });

describe("SMTP (Gmail) mailer", () => {
  it("signs in and delivers the message with sender, recipient, subject and both bodies", async () => {
    const r = await new SmtpMailer(opts("abcdefghijklmnop")).send({ to: "dr.kumar@clinic.in", subject: "Confirm your email", html: "<p>Hi</p>", text: "Hi, open https://x/verify-email?token=abc" });
    expect(r.ok).toBe(true);
    const m = received.at(-1)!;
    expect(m.user).toBe("rfhealthortho@gmail.com");
    expect(m.from).toBe("rfhealthortho@gmail.com");
    expect(m.to).toEqual(["dr.kumar@clinic.in"]);
    expect(m.data).toMatch(/Subject: Confirm your email/);
    expect(m.data).toMatch(/verify-email\?token=abc/);
    expect(m.data).toMatch(/text\/html/);
  });

  it("reports a wrong app password without echoing it", async () => {
    const r = await new SmtpMailer(opts("wrong-password-xyz")).send({ to: "a@b.in", subject: "s", html: "h", text: "t" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toMatch(/smtp/);
      expect(r.error).not.toContain("wrong-password-xyz");
    }
  });

  it("is a real sign-in method on a deployed server only when fully configured", () => {
    const live = { VERCEL: "1", DATABASE_URL: "x", SESSION_SECRET: "s".repeat(40), STORAGE_DRIVER: "s3", S3_BUCKET: "b", OTP_PROVIDER: "off" };
    expect(loginMethods({ VERCEL: "1", EMAIL_PROVIDER: "smtp", OTP_PROVIDER: "off" })).toEqual({ email: true, mobile: false });
    expect(checkEnvironment({ ...live, EMAIL_PROVIDER: "smtp", SMTP_USER: "a@gmail.com" }).errors.join()).toMatch(/SMTP_PASS/);
    expect(checkEnvironment({ ...live, EMAIL_PROVIDER: "smtp", SMTP_USER: "a@gmail.com", SMTP_PASS: "x" }).errors).toEqual([]);
  });
});
