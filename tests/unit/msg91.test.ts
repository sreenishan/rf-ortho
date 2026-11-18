import { describe, expect, it } from "vitest";
import { Msg91Otp } from "@/adapters/otp/msg91";
import { checkEnvironment } from "@/lib/env";

type Call = { url: URL; init: RequestInit };

/** Fake fetch: records calls, replies from a script. */
function fake(reply: (url: URL) => { status?: number; body?: unknown } | "timeout" | "down") {
  const calls: Call[] = [];
  const f = (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, init: init ?? {} });
    const r = reply(url);
    if (r === "timeout") throw Object.assign(new Error("timed out"), { name: "TimeoutError" });
    if (r === "down") throw new TypeError("fetch failed");
    return new Response(r.body === undefined ? "oops" : JSON.stringify(r.body), { status: r.status ?? 200 });
  }) as typeof fetch;
  return { f, calls };
}

const make = (f: typeof fetch) => new Msg91Otp({ authKey: "SECRET-KEY", templateId: "tpl123", fetchImpl: f, baseUrl: "https://msg91.test" });

describe("MSG91 OTP adapter", () => {
  it("sends with the template, 91-prefixed mobile, 6 digits, 10-minute expiry and the key in a header", async () => {
    const { f, calls } = fake(() => ({ body: { type: "success", request_id: "abc123" } }));
    expect(await make(f).send("98765 43210")).toEqual({ requestId: "abc123" });
    const { url, init } = calls[0];
    expect(init.method).toBe("POST");
    expect(url.pathname).toBe("/api/v5/otp");
    expect(Object.fromEntries(url.searchParams)).toEqual({ template_id: "tpl123", mobile: "919876543210", otp_length: "6", otp_expiry: "10" });
    expect((init.headers as Record<string, string>).authkey).toBe("SECRET-KEY");
    expect(url.toString()).not.toContain("SECRET-KEY"); // never in the URL (logs, proxies)
  });

  it("treats an error body as failure even with HTTP 200, without leaking the key or number", async () => {
    const { f } = fake(() => ({ body: { type: "error", message: "Invalid authkey" } }));
    const err = await make(f).send("9876543210").catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toMatch(/Invalid authkey/);
    expect((err as Error).message).not.toMatch(/SECRET-KEY|9876543210/);
  });

  it("reports timeouts, outages and HTTP errors as plain messages", async () => {
    await expect(make(fake(() => "timeout").f).send("9876543210")).rejects.toThrow("SMS service timed out");
    await expect(make(fake(() => "down").f).send("9876543210")).rejects.toThrow("SMS service unreachable");
    await expect(make(fake(() => ({ status: 502 })).f).send("9876543210")).rejects.toThrow("HTTP 502");
  });

  it("rejects invalid numbers before calling MSG91", async () => {
    const { f, calls } = fake(() => ({ body: { type: "success" } }));
    await expect(make(f).send("12345")).rejects.toThrow("Invalid mobile number");
    expect(calls).toHaveLength(0);
  });

  it("verifies codes and classifies failures", async () => {
    const verify = (body: unknown) => make(fake(() => ({ body })).f).verify("9876543210", "123456");
    expect(await verify({ type: "success", message: "OTP verified success" })).toEqual({ ok: true });
    expect(await verify({ type: "error", message: "OTP not match" })).toEqual({ ok: false, reason: "mismatch" });
    expect(await verify({ type: "error", message: "OTP expired" })).toEqual({ ok: false, reason: "expired" });
    expect(await verify({ type: "error", message: "Mobile no. already verified" })).toEqual({ ok: false, reason: "expired" });
    expect(await make(fake(() => "down").f).verify("9876543210", "123456")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("calls verify as GET with otp and mobile", async () => {
    const { f, calls } = fake(() => ({ body: { type: "success" } }));
    await make(f).verify("9876543210", "482913");
    expect(calls[0].init.method).toBe("GET");
    expect(calls[0].url.pathname).toBe("/api/v5/otp/verify");
    expect(Object.fromEntries(calls[0].url.searchParams)).toEqual({ otp: "482913", mobile: "919876543210" });
  });

  it("refuses to start without credentials", () => {
    expect(() => new Msg91Otp({ authKey: "", templateId: "x" })).toThrow(/not configured/);
  });
});

describe("startup check for MSG91", () => {
  const base = { APP_URL: "https://ortho.example.in", DATABASE_URL: "x", SESSION_SECRET: "s".repeat(40), STORAGE_DRIVER: "s3", S3_BUCKET: "b" };
  it("requires the key and template on a real deployment", () => {
    expect(checkEnvironment({ ...base, OTP_PROVIDER: "msg91" }).errors.join()).toMatch(/MSG91_AUTH_KEY and MSG91_OTP_TEMPLATE_ID/);
    expect(checkEnvironment({ ...base, OTP_PROVIDER: "msg91", MSG91_AUTH_KEY: "k", MSG91_OTP_TEMPLATE_ID: "t" }).errors).toEqual([]);
  });
  it("rejects unknown providers", () => {
    expect(checkEnvironment({ ...base, OTP_PROVIDER: "twilio" }).errors.join()).toMatch(/not supported/);
  });
});
