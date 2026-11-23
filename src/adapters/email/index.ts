import "server-only";

/**
 * Transactional email (verification and password-reset links only: never patient data), chosen by EMAIL_PROVIDER:
 *   mock   — development: the message (with its link) is printed to the server console, nothing is sent
 *   resend — https://resend.com (needs RESEND_API_KEY and a verified sender in EMAIL_FROM)
 *   smtp   — any mailbox over SMTP, e.g. Gmail with an app password (SMTP_HOST/PORT/USER/PASS, EMAIL_FROM)
 *   off    — no email; email + password sign-in is hidden
 */
export type Email = { to: string; subject: string; html: string; text: string };
export type SendResult = { ok: true; id?: string } | { ok: false; error: string };

export interface Mailer {
  readonly name: "mock" | "resend" | "smtp" | "off";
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

export type SmtpOptions = { host: string; port: number; user: string; pass: string; from: string; secure?: boolean };

/** SMTP (Gmail: smtp.gmail.com, port 465, the Gmail address + a 16-character app password). One connection per send. */
export class SmtpMailer implements Mailer {
  readonly name = "smtp" as const;
  constructor(private readonly opts: () => SmtpOptions) {}
  async send(email: Email): Promise<SendResult> {
    const o = this.opts();
    try {
      const { createTransport } = await import("nodemailer");
      const transport = createTransport({
        host: o.host,
        port: o.port,
        secure: o.secure ?? o.port === 465, // 465 = TLS from the start; 587 = STARTTLS (required below)
        requireTLS: o.port !== 465 && o.secure !== false,
        auth: { user: o.user, pass: o.pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
      const info = await transport.sendMail({ from: o.from, to: email.to, subject: email.subject, html: email.html, text: email.text });
      transport.close();
      return { ok: true, id: info.messageId };
    } catch (e) {
      // Only the error class/code: SMTP errors can echo the address or credentials.
      const code = (e as { code?: string; responseCode?: number }).code ?? (e as { responseCode?: number }).responseCode;
      return { ok: false, error: `smtp ${code ?? (e instanceof Error ? e.name : "error")}` };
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
const env = process.env;
export const mailer: Mailer =
  provider === "resend"
    ? new ResendMailer()
    : provider === "smtp"
      ? new SmtpMailer(() => ({
          host: env.SMTP_HOST ?? "smtp.gmail.com",
          port: Number(env.SMTP_PORT ?? 465),
          user: env.SMTP_USER ?? "",
          // Gmail shows app passwords in groups of four ("abcd efgh ijkl mnop"); the spaces aren't part of it.
          pass: (env.SMTP_PASS ?? "").replace(/\s+/g, ""),
          from: env.EMAIL_FROM || env.SMTP_USER || "",
        }))
      : provider === "off"
        ? new NoMailer()
        : new MockMailer();
