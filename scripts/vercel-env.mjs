// Load a Supabase environment's settings into Vercel without secrets appearing on screen or in a chat.
//
//   npx vercel login            (once)
//   npx vercel link             (once, in this folder)
//   npm run vercel:env -- staging       → Vercel "Preview"    (from .env.supabase-staging)
//   npm run vercel:env -- prod          → Vercel "Production" (from .env.supabase-prod)
//   npm run vercel:env -- staging email → only the sign-in email settings (Gmail), nothing else changes
//   npm run vercel:env -- prod storage  → only the Supabase S3 key (checked against the bucket first)
//                                          add --from-backup to reuse the key saved by npm run backup:setup
//
// Reads DATABASE_URL / DIRECT_URL / DATABASE_CA_CERT from .env.supabase-<name> (written by `npm run db:connect`),
// asks for the Supabase S3 access key (hidden), generates SESSION_SECRET and CRON_SECRET, and adds everything with
// `vercel env add` (values go through stdin, never the command line). Production also needs the MSG91 keys and APP_URL.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const name = process.argv[2];
const emailOnly = process.argv[3] === "email";
const target = { staging: "preview", prod: "production" }[name];
if (!target) {
  console.error("Usage: npm run vercel:env -- <staging|prod> [email|storage]");
  process.exit(2);
}

const file = `.env.supabase-${name}`;
let saved;
try {
  saved = Object.fromEntries(
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), JSON.parse(l.slice(l.indexOf("=") + 1))]),
  );
} catch {
  console.error(`✘ ${file} not found. Run npm run db:connect -- ${name} … first.`);
  process.exit(2);
}
for (const k of ["DATABASE_URL", "DIRECT_URL", "DATABASE_CA_CERT"]) if (!saved[k]) throw new Error(`${file} has no ${k}`);

// The project ref is in the pooler username (postgres.<ref>); the storage endpoint follows from it.
const ref = decodeURIComponent(new URL(saved.DATABASE_URL).username).split(".")[1];
if (!ref) throw new Error("Could not read the Supabase project ref from DATABASE_URL");

// Windows can't spawn npx.cmd directly; going through cmd.exe explicitly avoids Node's shell-args warning.
// (All arguments here are fixed names and flags; values go through stdin.)
const vercel = (args, input) =>
  process.platform === "win32"
    ? spawnSync(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", "npx", "-y", "vercel@latest", ...args], { input, encoding: "utf8" })
    : spawnSync("npx", ["-y", "vercel@latest", ...args], { input, encoding: "utf8" });
const who = vercel(["whoami"]);
if (who.status !== 0) {
  console.error("✘ Not signed in to Vercel. Run: npx vercel login");
  process.exit(2);
}
const linked = (() => {
  try {
    return JSON.parse(readFileSync(".vercel/project.json", "utf8"));
  } catch {
    return null;
  }
})();
if (!linked) {
  console.error("✘ This folder is not linked to a Vercel project. Run: npx vercel link");
  process.exit(2);
}
console.log(`Vercel: ${who.stdout.trim().split("\n").pop()} · project ${linked.projectName ?? linked.projectId} · environment: ${target}`);

/** Sign-in emails through a Gmail mailbox (2-Step Verification on, plus an app password). Returns false if skipped. */
async function askGmail(into) {
  const address = (await ask("Gmail address for sign-in emails (Enter to skip): ")).trim().toLowerCase();
  if (!address) return false;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new Error("That doesn't look like an email address");
  const appPassword = (await ask("Gmail app password, 16 letters (hidden): ", true)).replace(/\s+/g, "");
  if (appPassword.length !== 16) throw new Error("A Gmail app password has 16 letters. Create one at myaccount.google.com/apppasswords");
  Object.assign(into, {
    EMAIL_PROVIDER: "smtp",
    SMTP_HOST: "smtp.gmail.com",
    SMTP_PORT: "465",
    SMTP_USER: address,
    SMTP_PASS: appPassword,
    EMAIL_FROM: `RF Health Ortho <${address}>`,
  });
  return true;
}

if (emailOnly) {
  const vars = {};
  if (!(await askGmail(vars))) throw new Error("Nothing to set");
  save(vars);
}

/** Ask for the S3 key and prove it works on THIS project's bucket before saving (catches a key from another project). */
async function askStorageKey() {
  let id, secret;
  if (process.argv.includes("--from-backup")) {
    // Reuse the key already saved for the nightly backup (npm run backup:setup) instead of typing it again.
    const b = Object.fromEntries(
      readFileSync(".env.backup-prod", "utf8")
        .split(/\r?\n/)
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => [l.slice(0, l.indexOf("=")), JSON.parse(l.slice(l.indexOf("=") + 1))]),
    );
    [id, secret] = [b.AWS_ACCESS_KEY_ID, b.AWS_SECRET_ACCESS_KEY];
    if (!id || !secret) throw new Error(".env.backup-prod has no S3 key (it was set up without the off-site copy)");
    console.log(`Using the S3 key saved for backups (${id.slice(0, 8)}…)`);
  } else {
    id = (await ask("Supabase S3 Access key ID: ")).trim();
    secret = (await ask("Supabase S3 Secret access key (hidden): ", true)).trim();
  }
  if (!id || !secret) throw new Error("Both S3 keys are needed");
  const { S3Client, ListObjectsV2Command } = await import("@aws-sdk/client-s3");
  const s3 = new S3Client({
    region: "ap-south-1",
    endpoint: `https://${ref}.storage.supabase.co/storage/v1/s3`,
    forcePathStyle: true,
    credentials: { accessKeyId: id, secretAccessKey: secret },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  try {
    await s3.send(new ListObjectsV2Command({ Bucket: "patient-files", MaxKeys: 1 }));
    console.log(`  ✔ Key works on project ${ref} (bucket patient-files)`);
  } catch (e) {
    throw new Error(`That key doesn't work on project ${ref} (${e?.name ?? "error"}). Use the access key created in THIS project's Storage → S3 page.`);
  }
  return { AWS_ACCESS_KEY_ID: id, AWS_SECRET_ACCESS_KEY: secret };
}

if (process.argv[3] === "storage") save(await askStorageKey());

const { AWS_ACCESS_KEY_ID: accessKeyId, AWS_SECRET_ACCESS_KEY: secretKey } = await askStorageKey();

const env = {
  DATABASE_URL: saved.DATABASE_URL,
  DIRECT_URL: saved.DIRECT_URL,
  DATABASE_CA_CERT: saved.DATABASE_CA_CERT,
  SESSION_SECRET: randomBytes(48).toString("base64"),
  CRON_SECRET: randomBytes(32).toString("base64url"),
  STORAGE_DRIVER: "s3",
  S3_ENDPOINT: `https://${ref}.storage.supabase.co/storage/v1/s3`,
  S3_REGION: "ap-south-1",
  S3_BUCKET: "patient-files",
  S3_SSE: "none",
  AWS_ACCESS_KEY_ID: accessKeyId,
  AWS_SECRET_ACCESS_KEY: secretKey,
};

if (target === "production") {
  const appUrl = (await ask("APP_URL (e.g. https://ortho.yourclinic.in): ")).trim().replace(/\/$/, "");
  if (!/^https:\/\/[^/]+$/.test(appUrl)) throw new Error("APP_URL must be https://your-domain");
  env.APP_URL = appUrl;
  // Sign-in: email + password (Gmail or Resend) and/or a mobile code (MSG91). At least one; press Enter to skip.
  const gmail = await askGmail(env);
  const resendKey = gmail ? "" : (await ask("Resend API key for email sign-in (hidden; Enter to skip): ", true)).trim();
  if (gmail) {
    // EMAIL_PROVIDER=smtp and the SMTP_* settings were set by askGmail
  } else if (resendKey) {
    env.EMAIL_PROVIDER = "resend";
    env.RESEND_API_KEY = resendKey;
    env.EMAIL_FROM = (await ask('Sender, e.g. RF Health Ortho <no-reply@yourclinic.in>: ')).trim();
    if (!/@/.test(env.EMAIL_FROM)) throw new Error("EMAIL_FROM must contain an email address on a domain verified in Resend");
  } else env.EMAIL_PROVIDER = "off";
  const msg91Key = (await ask("MSG91 auth key for mobile-code sign-in (hidden; Enter to skip): ", true)).trim();
  if (msg91Key) {
    env.OTP_PROVIDER = "msg91";
    env.MSG91_AUTH_KEY = msg91Key;
    env.MSG91_OTP_TEMPLATE_ID = (await ask("MSG91 OTP template ID: ")).trim();
    if (!env.MSG91_OTP_TEMPLATE_ID) throw new Error("MSG91 needs the OTP template ID");
  } else env.OTP_PROVIDER = "off";
  if (!gmail && !resendKey && !msg91Key) throw new Error("Production needs at least one sign-in method: Gmail or Resend (email), or MSG91 (mobile code)");
} else {
  // Staging has no SMS yet: the demo code works there, and simulated WhatsApp/ABHA stay visible for testing.
  await askGmail(env);
  env.OTP_PROVIDER = "mock";
  env.ALLOW_MOCK_OTP = "yes";
  env.ALLOW_MOCK_WHATSAPP = "yes";
  env.ALLOW_MOCK_ABDM = "yes";
}

save(env);

/** Add each variable with `vercel env add` (value through stdin), then exit. */
function save(vars) {
  const SECRET = new Set(["DATABASE_URL", "DIRECT_URL", "SESSION_SECRET", "CRON_SECRET", "AWS_SECRET_ACCESS_KEY", "MSG91_AUTH_KEY", "RESEND_API_KEY", "SMTP_PASS"]);
  let failed = 0;
  for (const [k, v] of Object.entries(vars)) {
    const r = vercel(["env", "add", k, "--environment", target, "--force", "--yes", SECRET.has(k) ? "--sensitive" : "--no-sensitive"], v);
    const ok = r.status === 0;
    if (!ok) failed++;
    console.log(`${ok ? "✔" : "✘"} ${k}${SECRET.has(k) ? " (secret)" : ""}${ok ? "" : `  ${(r.stderr || r.stdout).trim().split("\n").pop()}`}`);
  }
  console.log(failed ? `\n✘ ${failed} variable(s) failed` : `\n✔ All ${Object.keys(vars).length} variables set for ${target}. Redeploy for them to take effect.`);
  process.exit(failed ? 1 : 0);
}

function ask(prompt, hidden = false) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error("Run this in an interactive terminal (PowerShell or the Terminal panel)"));
    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write(hidden ? ` (${value.length} characters)\n` : "\n");
          return resolve(value);
        }
        if (ch === "\u0003") process.exit(130);
        if (ch === "\u007f" || ch === "\b") {
          if (value) {
            value = value.slice(0, -1);
            if (!hidden) process.stdout.write("\b \b");
          }
        } else {
          value += ch;
          if (!hidden) process.stdout.write(ch);
        }
      }
    };
    stdin.on("data", onData);
  });
}
