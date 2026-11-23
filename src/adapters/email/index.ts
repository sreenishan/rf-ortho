import "server-only";

/**
 * Transactional email (verification and password-reset links only: never patient data), chosen by EMAIL_PROVIDER:
 *   mock   — development: the message (with its link) is printed to the server console, nothing is sent
 *   resend — https://resend.com (needs RESEND_API_KEY and a verified sender in EMAIL_FROM)
 *   off    — no email; email + password sign-in is hidden
 */
export type Email = { to: string; subject: string; html: string; text: string };
export type SendResult = { ok: true; id?: string } | { ok: false; error: string };

export interface Mailer {
  readonly name: "mock" | "resend" | "off";
  send(email: Email): Promise<SendResult>;
}

export const maskEmail = (email: string) => {
  const [user, domain] = email.split("@");
  return `${user.slice(0, 1)}•••@${domain ?? ""}`;
};

class MockMailer implements Mailer {
  readonly name = "mock" as const;
  async send(email: Email): Promise<SendResult> {
    // Development only (a deployed server never uses the mock unless ALLOW_MOCK_EMAIL=yes on staging).
    console.info(`[mail:dev] to ${maskEmail(email.to)} · ${email.subject}\n${email.text}`);
    return { ok: true, id: `mock-${Date.now().toString(36)}` };
  }
}

class ResendMailer implements Mailer {
  readonly name = "resend" as const;
  async send(email: Email): Promise<SendResult> {
    const base = (process.env.RESEND_API_URL ?? "https://api.resend.com").replace(/\/$/, "");
    try {
      const res = await fetch(`${base}/emails`, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY ?? ""}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [email.to], subject: email.subject, html: email.html, text: email.text }),
        signal: AbortSignal.timeout(10_000),
      });
      const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
      if (!res.ok) return { ok: false, error: `resend ${res.status}${body.name ? ` ${body.name}` : ""}` };
      return { ok: true, id: body.id };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.name : "network error" };
    }
  }
}

class NoMailer implements Mailer {
  readonly name = "off" as const;
  async send(): Promise<SendResult> {
    return { ok: false, error: "email is off" };
  }
}

const provider = process.env.EMAIL_PROVIDER ?? "mock";
export const mailer: Mailer = provider === "resend" ? new ResendMailer() : provider === "off" ? new NoMailer() : new MockMailer();
