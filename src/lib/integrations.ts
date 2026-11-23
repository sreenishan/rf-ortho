/**
 * Which external integrations may actually run.
 *
 * A *simulated* integration (provider = "mock") is fine on a laptop or a demo, but on a real deployment it would lie:
 * staff would see "sent on WhatsApp" when nothing was sent, and ABHA "verification" would accept any number. So on a
 * deployed server (APP_URL not localhost) mocks are switched OFF unless explicitly allowed for a staging demo
 * (ALLOW_MOCK_WHATSAPP=yes / ALLOW_MOCK_ABDM=yes). The UI hides the matching buttons; the adapters refuse as well.
 */
export type Integrations = { whatsapp: boolean; abdm: boolean };

export function isDeployed(env: Record<string, string | undefined> = process.env) {
  if (env.VERCEL) return true; // every Vercel environment, previews included
  try {
    const host = new URL(env.APP_URL ?? "http://localhost").hostname;
    return !["localhost", "127.0.0.1", "[::1]"].includes(host) && !host.endsWith(".localhost");
  } catch {
    return false;
  }
}

export function integrations(env: Record<string, string | undefined> = process.env): Integrations {
  const deployed = isDeployed(env);
  const on = (provider: string | undefined, allowMock: string | undefined) =>
    (provider ?? "mock") !== "mock" || !deployed || allowMock === "yes";
  return {
    whatsapp: on(env.WHATSAPP_PROVIDER, env.ALLOW_MOCK_WHATSAPP),
    abdm: on(env.ABDM_PROVIDER, env.ALLOW_MOCK_ABDM),
  };
}

/**
 * Which sign-in methods the login page offers. Same rule as above: a mock (demo code 123456 / emails only printed
 * to the server console) is off on a deployed server unless allowed for staging. OTP_PROVIDER=off hides the mobile code.
 */
export type LoginMethods = { email: boolean; mobile: boolean };

export function loginMethods(env: Record<string, string | undefined> = process.env): LoginMethods {
  const deployed = isDeployed(env);
  const otp = env.OTP_PROVIDER ?? "mock";
  const mail = env.EMAIL_PROVIDER ?? "mock";
  return {
    email: mail === "resend" || mail === "smtp" || (mail === "mock" && (!deployed || env.ALLOW_MOCK_EMAIL === "yes")),
    mobile: otp === "msg91" || (otp === "mock" && (!deployed || env.ALLOW_MOCK_OTP === "yes")),
  };
}

export class IntegrationOffError extends Error {}

export const WHATSAPP_OFF = "WhatsApp isn’t connected yet. Print the document or call the patient instead.";
export const ABDM_OFF = "ABHA / ABDM isn’t connected yet on this server.";

/** Wrap an adapter so every method refuses while its integration is off (checked per call, so config changes apply). */
export function guarded<T extends object>(impl: T, isOn: () => boolean, message: string): T {
  return new Proxy(impl, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver);
      if (typeof v !== "function") return v;
      return (...args: unknown[]) => {
        if (!isOn()) throw new IntegrationOffError(message);
        return (v as (...a: unknown[]) => unknown).apply(target, args);
      };
    },
  });
}
