// One-time setup of the clinic-owned production backup on THIS computer (keep it in India):
//
//   npm run backup:setup
//
// Writes .env.backup-prod (git-ignored): the production database (session pooler) + CA certificate, a new random
// BACKUP_KEY (AES-256-GCM), the backup folder, and optionally the Supabase S3 key for an off-site copy to the private
// `backups` bucket. The key is put on the clipboard for your password manager: it is never printed. Without that key
// the backups cannot be read, so it must also live somewhere other than this computer.
//
// The nightly run is scripts/backup-prod.cmd (Windows Task Scheduler).
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const OUT = ".env.backup-prod";
if (existsSync(OUT) && !process.argv.includes("--new-key")) {
  console.error(`✘ ${OUT} already exists. A new key would make the existing backups unreadable.`);
  console.error("  Only if you really want a new key (old backups stay readable with the old one): npm run backup:setup -- --new-key");
  process.exit(2);
}

let prod;
try {
  prod = Object.fromEntries(
    readFileSync(".env.supabase-prod", "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), JSON.parse(l.slice(l.indexOf("=") + 1))]),
  );
} catch {
  console.error("✘ .env.supabase-prod not found. Run npm run db:connect -- prod … first.");
  process.exit(2);
}
const ref = decodeURIComponent(new URL(prod.DIRECT_URL).username).split(".")[1];

const dir = path.join(os.homedir(), "RF-Ortho-Backups");
mkdirSync(dir, { recursive: true });
const key = randomBytes(32).toString("base64");

const env = {
  // Session pooler: one consistent read-only snapshot per run.
  DATABASE_URL: prod.DIRECT_URL,
  DATABASE_CA_CERT: prod.DATABASE_CA_CERT,
  BACKUP_KEY: key,
  BACKUP_DIR: dir,
  BACKUP_KEEP_DAYS: "30",
  // Patient files live in Supabase Storage; never copy this computer's local ./storage into a production backup.
  STORAGE_DRIVER: "s3",
};

console.log("Off-site copy to the private Supabase `backups` bucket (optional; press Enter twice to skip).");
const id = (await ask("Supabase PRODUCTION S3 Access key ID: ")).trim();
const secret = id ? (await ask("Supabase PRODUCTION S3 Secret access key (hidden): ", true)).trim() : "";
if (id && secret) {
  Object.assign(env, {
    BACKUP_S3_BUCKET: "backups",
    S3_ENDPOINT: `https://${ref}.storage.supabase.co/storage/v1/s3`,
    S3_REGION: "ap-south-1",
    S3_BUCKET: "patient-files",
    AWS_ACCESS_KEY_ID: id,
    AWS_SECRET_ACCESS_KEY: secret,
  });
}

writeFileSync(
  OUT,
  "# Production backup settings: secrets, never commit or share.\n" +
    Object.entries(env).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join("\n") + "\n",
  { mode: 0o600 },
);
console.log(`✔ Wrote ${OUT} (git-ignored). Backups go to ${dir}${env.BACKUP_S3_BUCKET ? " and the Supabase `backups` bucket" : ""}.`);

if (process.platform === "win32") {
  spawnSync("clip", { input: key });
  console.log("\n🔑 The BACKUP KEY is now on your clipboard. Paste it into your password manager as");
  console.log('   "RF Ortho BACKUP KEY" (Ctrl+V). Without it, no backup can ever be restored.');
  await ask("   Press Enter once it is saved… ", true);
  spawnSync("clip", { input: " " }); // clear the clipboard
  console.log("✔ Clipboard cleared.");
} else {
  console.log(`\nSave BACKUP_KEY from ${OUT} in your password manager.`);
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
          process.stdout.write(hidden && value ? ` (${value.length} characters)\n` : "\n");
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
