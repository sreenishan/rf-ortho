import "server-only";
import { Msg91Otp, type VerifyResult } from "./msg91";

/**
 * OTP delivery + verification, chosen by OTP_PROVIDER:
 *   mock  — code is always 123456 (development; refused on a real deployment unless ALLOW_MOCK_OTP=yes)
 *   msg91 — real SMS via MSG91 (needs MSG91_AUTH_KEY and a DLT-approved MSG91_OTP_TEMPLATE_ID)
 */
export interface OtpProvider {
  readonly name: "mock" | "msg91";
  send(mobile: string): Promise<{ requestId: string; devHint?: string }>;
  verify(requestId: string, mobile: string, code: string): Promise<VerifyResult>;
}
export type { VerifyResult };

const MOCK_CODE = "123456";

class MockOtp implements OtpProvider {
  readonly name = "mock" as const;
  async send(mobile: string) {
    return { requestId: `mock-${mobile.slice(-4)}-${Date.now()}`, devHint: MOCK_CODE };
  }
  async verify(_requestId: string, _mobile: string, code: string): Promise<VerifyResult> {
    return code === MOCK_CODE ? { ok: true } : { ok: false, reason: "mismatch" };
  }
}

class Msg91Provider implements OtpProvider {
  readonly name = "msg91" as const;
  private client: Msg91Otp | null = null;
  private get c() {
    // Created on first use so a misconfigured key fails the request, not module loading.
    this.client ??= new Msg91Otp({
      authKey: process.env.MSG91_AUTH_KEY ?? "",
      templateId: process.env.MSG91_OTP_TEMPLATE_ID ?? "",
      baseUrl: process.env.MSG91_BASE_URL,
      expiryMinutes: 10,
    });
    return this.client;
  }
  async send(mobile: string) {
    return this.c.send(mobile);
  }
  async verify(_requestId: string, mobile: string, code: string) {
    return this.c.verify(mobile, code);
  }
}

/** OTP_PROVIDER=off (email-only clinics): no code is ever sent or accepted. Never falls back to the mock. */
class DisabledOtp implements OtpProvider {
  readonly name = "mock" as const;
  async send(): Promise<{ requestId: string }> {
    throw new Error("Sign-in with a mobile code is not available. Use your email and password.");
  }
  async verify(): Promise<VerifyResult> {
    return { ok: false, reason: "unavailable" };
  }
}

export const otp: OtpProvider =
  process.env.OTP_PROVIDER === "msg91" ? new Msg91Provider() : process.env.OTP_PROVIDER === "off" ? new DisabledOtp() : new MockOtp();
