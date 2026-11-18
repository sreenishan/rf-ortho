// Load the demo clinic (patients, consults, X-rays, surgeries, a year of history) into STAGING:
//
//   npm run seed:staging
//
// WIPES the staging database first (every table), then runs prisma/seed with --history. Demo X-ray images go to the
// staging Supabase bucket. Uses .env.supabase-staging and asks for the staging S3 key (hidden). Refuses to run if the
// target is the production project.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const read = (file) =>
  Object.fromEntries(
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), JSON.parse(l.slice(l.indexOf("=") + 1))]),
  );
const ref = (url) => decodeURIComponent(new URL(url).username).split(".")[1];

let staging;
try {
  staging = read(".env.supabase-staging");
} catch {
  console.error("✘ .env.supabase-staging not found. Run npm run db:connect -- staging … first.");
  process.exit(2);
}
const stagingRef = ref(staging.DIRECT_URL);
let prodRef = null;
try {
  prodRef = ref(read(".env.supabase-prod").DIRECT_URL);
} catch {
  // no production settings on this computer
}
if (!stagingRef || stagingRef === prodRef) {
  console.error("✘ Refusing: this would wipe the PRODUCTION database.");
  process.exit(2);
}

console.log(`Staging project ${stagingRef}: EVERY table will be wiped and replaced with demo data.`);
if ((await ask('Type STAGING to continue: ')).trim() !== "STAGING") {
  console.log("Cancelled.");
  process.exit(1);
}
const id = (await ask("Supabase STAGING S3 Access key ID: ")).trim();
const secret = (await ask("Supabase STAGING S3 Secret access key (hidden): ", true)).trim();
if (!id || !secret) throw new Error("Both staging S3 keys are needed for the demo X-ray images");

const env = {
  ...process.env,
  DATABASE_URL: staging.DIRECT_URL,
  DIRECT_URL: staging.DIRECT_URL,
  DATABASE_CA_CERT: staging.DATABASE_CA_CERT,
  SEED_ALLOW_WIPE: "yes",
  STORAGE_DRIVER: "s3",
  S3_ENDPOINT: `https://${stagingRef}.storage.supabase.co/storage/v1/s3`,
  S3_REGION: "ap-south-1",
  S3_BUCKET: "patient-files",
  S3_SSE: "none",
  AWS_ACCESS_KEY_ID: id,
  AWS_SECRET_ACCESS_KEY: secret,
};
const r = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "prisma/seed/index.ts", "--history"], { env, stdio: "inherit" });
process.exit(r.status ?? 1);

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
