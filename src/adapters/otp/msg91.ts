/**
 * MSG91 OTP (API v5). Kept free of Next/server-only imports so `scripts/otp-test.ts` can use it directly.
 *
 *   send:   POST {base}/api/v5/otp?template_id=…&mobile=91XXXXXXXXXX&otp_length=6&otp_expiry=10   header: authkey
 *   verify: GET  {base}/api/v5/otp/verify?otp=…&mobile=91XXXXXXXXXX                              header: authkey
 *   retry:  POST {base}/api/v5/otp/retry?mobile=…&retrytype=text                                   header: authkey
 *
 * MSG91 decides the code and sends it with your DLT-approved SMS template (which must contain ##OTP##). Responses are
 * JSON `{ type: "success" | "error", message?, request_id? }`; we check the body, not just the HTTP status. Note that
 * MSG91 can answer "success" even for a key it won't deliver with: verify the setup once with `npm run otp:test`.
 * Errors never include the auth key or the mobile number.
 */
export type Msg91Config = {
  authKey: string;
  templateId: string;
  baseUrl?: string;
  otpLength?: number;
  expiryMinutes?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

export type VerifyResult = { ok: true } | { ok: false; reason: "mismatch" | "expired" | "unavailable" };

type Msg91Response = { type?: string; message?: string; request_id?: string };

export class Msg91Error extends Error {}

export class Msg91Otp {
  private base: string;
  private f: typeof fetch;
  constructor(private cfg: Msg91Config) {
    if (!cfg.authKey || !cfg.templateId) throw new Msg91Error("MSG91 is not configured (MSG91_AUTH_KEY, MSG91_OTP_TEMPLATE_ID)");
    this.base = (cfg.baseUrl ?? "https://control.msg91.com").replace(/\/$/, "");
    this.f = cfg.fetchImpl ?? fetch;
  }

  /** 10-digit Indian mobile → 91XXXXXXXXXX */
  private msisdn(mobile: string) {
    const d = mobile.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(d)) throw new Msg91Error("Invalid mobile number");
    return `91${d}`;
  }

  private async call(method: "GET" | "POST", path: string, params: Record<string, string>): Promise<Msg91Response> {
    const url = `${this.base}${path}?${new URLSearchParams(params)}`;
    let res: Response;
    try {
      res = await this.f(url, {
        method,
        headers: { authkey: this.cfg.authKey, accept: "application/json", "content-type": "application/json" },
        signal: AbortSignal.timeout(this.cfg.timeoutMs ?? 8000),
      });
    } catch (e) {
      throw new Msg91Error(e instanceof Error && e.name === "TimeoutError" ? "SMS service timed out" : "SMS service unreachable");
    }
    let body: Msg91Response = {};
    try {
      body = (await res.json()) as Msg91Response;
    } catch {
      // non-JSON error page
    }
    if (!res.ok && body.type !== "error") throw new Msg91Error(`SMS service error (HTTP ${res.status})`);
    return body;
  }

  async send(mobile: string): Promise<{ requestId: string }> {
    const body = await this.call("POST", "/api/v5/otp", {
      template_id: this.cfg.templateId,
      mobile: this.msisdn(mobile),
      otp_length: String(this.cfg.otpLength ?? 6),
      otp_expiry: String(this.cfg.expiryMinutes ?? 10),
    });
    if (body.type !== "success") throw new Msg91Error(`SMS not sent: ${(body.message ?? "unknown error").slice(0, 120)}`);
    return { requestId: body.request_id ?? "msg91" };
  }

  async verify(mobile: string, code: string): Promise<VerifyResult> {
    let body: Msg91Response;
    try {
      body = await this.call("GET", "/api/v5/otp/verify", { otp: code, mobile: this.msisdn(mobile) });
    } catch {
      return { ok: false, reason: "unavailable" };
    }
    if (body.type === "success") return { ok: true };
    const m = (body.message ?? "").toLowerCase();
    // "OTP expired"; "Mobile no. already verified" means this code was already used, so treat as spent.
    if (m.includes("expire") || m.includes("already verified")) return { ok: false, reason: "expired" };
    return { ok: false, reason: "mismatch" };
  }

  async resend(mobile: string): Promise<void> {
    const body = await this.call("POST", "/api/v5/otp/retry", { mobile: this.msisdn(mobile), retrytype: "text" });
    if (body.type !== "success") throw new Msg91Error(`SMS not resent: ${(body.message ?? "unknown error").slice(0, 120)}`);
  }
}
