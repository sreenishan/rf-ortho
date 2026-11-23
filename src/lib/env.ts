import "server-only";
import { isSupabaseUrl } from "./pg-config.mjs";
import { loginMethods } from "./integrations";

/**
 * Startup configuration check (called from instrumentation.ts).
 *
 * "Deployed" = APP_URL points somewhere other than localhost. There, unsafe settings stop the server from starting;
 * locally they are only warnings so production builds can still be tried on a laptop.
 */
const DEV_SECRET_PREFIX = "dev-only-";

export type EnvReport = { deployed: boolean; errors: string[]; warnings: string[] };

export function checkEnvironment(env: Record<string, string | undefined> = process.env): EnvReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  let deployed = !!env.VERCEL; // every Vercel environment, previews included
  try {
    const host = new URL(env.APP_URL ?? "http://localhost").hostname;
    deployed ||= !["localhost", "127.0.0.1", "[::1]"].includes(host) && !host.endsWith(".localhost");
  } catch {
    errors.push("APP_URL is not a valid URL");
  }

  if (!env.DATABASE_URL) errors.push("DATABASE_URL is not set");
  if (env.DATABASE_URL && isSupabaseUrl(env.DATABASE_URL) && !env.DATABASE_CA_CERT)
    errors.push("Supabase database: set DATABASE_CA_CERT to the Supabase CA certificate (Database → Settings → SSL configuration), or the connection is refused");
  const secret = env.SESSION_SECRET ?? "";
  if (secret.length < 32) errors.push("SESSION_SECRET must be at least 32 characters");
  else if (secret.startsWith(DEV_SECRET_PREFIX)) (deployed ? errors : warnings).push("SESSION_SECRET is the development value");

  if (deployed && env.APP_URL && !env.APP_URL.startsWith("https://")) errors.push("APP_URL must use https:// (session cookies are Secure)");
  if (env.VERCEL && env.STORAGE_DRIVER !== "s3") errors.push("On Vercel, files need STORAGE_DRIVER=s3 (Supabase Storage or S3): serverless functions have no permanent disk");
  if (env.VERCEL_ENV === "production" && !env.APP_URL) errors.push("Set APP_URL to the production domain (used in WhatsApp links)");
  if (env.STORAGE_DRIVER === "s3" && !env.S3_BUCKET) errors.push("STORAGE_DRIVER=s3 needs S3_BUCKET");
  if (deployed && (env.STORAGE_DRIVER ?? "local") === "local") warnings.push("Files are on local disk: use STORAGE_DRIVER=s3 (Mumbai, versioned) for production");

  // The mock OTP accepts 123456 for every account: never on a real deployment unless explicitly allowed (staging demo).
  const otpProvider = env.OTP_PROVIDER ?? "mock";
  if (!["mock", "msg91", "off"].includes(otpProvider)) errors.push(`OTP_PROVIDER "${otpProvider}" is not supported (mock | msg91 | off)`);
  if (otpProvider === "msg91") {
    const missing = ["MSG91_AUTH_KEY", "MSG91_OTP_TEMPLATE_ID"].filter((k) => !env[k]);
    if (missing.length) (deployed ? errors : warnings).push(`OTP_PROVIDER=msg91 needs ${missing.join(" and ")}`);
  }
  if (otpProvider === "mock") {
    if (deployed && env.ALLOW_MOCK_OTP !== "yes") errors.push("OTP_PROVIDER is the mock (anyone could sign in with 123456). Configure a real provider, or set ALLOW_MOCK_OTP=yes for a staging demo only");
    else warnings.push("OTP is mocked (code 123456)");
  }
  // Email + password sign-in (verification and reset links). The mock only prints links to the server console.
  const emailProvider = env.EMAIL_PROVIDER ?? "mock";
  if (!["mock", "resend", "smtp", "off"].includes(emailProvider)) errors.push(`EMAIL_PROVIDER "${emailProvider}" is not supported (mock | resend | smtp | off)`);
  if (emailProvider === "smtp") {
    const missing = ["SMTP_USER", "SMTP_PASS"].filter((k) => !env[k]);
    if (missing.length) (deployed ? errors : warnings).push(`EMAIL_PROVIDER=smtp needs ${missing.join(" and ")}`);
    if ((env.SMTP_HOST ?? "smtp.gmail.com").includes("gmail")) warnings.push("Email is sent through Gmail: fine for a pilot (about 500 emails a day); use a sending domain for production volume");
  }
  if (emailProvider === "resend") {
    const missing = ["RESEND_API_KEY", "EMAIL_FROM"].filter((k) => !env[k]);
    if (missing.length) (deployed ? errors : warnings).push(`EMAIL_PROVIDER=resend needs ${missing.join(" and ")}`);
  }
  if (emailProvider === "mock")
    warnings.push(deployed && env.ALLOW_MOCK_EMAIL !== "yes" ? "Email is not connected: email + password sign-in is hidden" : "Email is simulated: links are printed in the server log");
  const methods = loginMethods(env);
  if (deployed && !methods.email && !methods.mobile) errors.push("No sign-in method: connect email (EMAIL_PROVIDER=smtp or resend) or SMS (OTP_PROVIDER=msg91)");

  if ((env.WHATSAPP_PROVIDER ?? "mock") === "mock")
    warnings.push(deployed && env.ALLOW_MOCK_WHATSAPP !== "yes" ? "WhatsApp is not connected: WhatsApp buttons are hidden and reminders are not sent" : "WhatsApp is simulated: messages only appear in the Outbox");
  if ((env.ABDM_PROVIDER ?? "mock") === "mock")
    warnings.push(deployed && env.ALLOW_MOCK_ABDM !== "yes" ? "ABDM is not connected: ABHA linking and record sharing are hidden" : "ABDM is simulated (ABHA OTP 123456)");
  if (!env.CRON_SECRET || env.CRON_SECRET.length < 16) warnings.push("CRON_SECRET not set: automatic reminders are off");
  if (deployed && !env.BACKUP_KEY) warnings.push("BACKUP_KEY not set: backups will not be encrypted");
  if (deployed && !env.ERROR_WEBHOOK_URL) warnings.push("ERROR_WEBHOOK_URL not set: server errors are only logged");

  return { deployed, errors, warnings };
}
