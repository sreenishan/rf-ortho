// Decrypt the patient-files mirror written by scripts/backup-files.mjs:
//   node --env-file=.env.backup-prod scripts/restore-files.mjs --to-dir <dir>
//       writes <dir>/<key> for every file in <BACKUP_DIR>/files/index.json, checking each SHA-256
//   node --env-file=.env.backup-prod scripts/restore-files.mjs --to-bucket --yes-overwrite-bucket [--force]
//       uploads them to S3_BUCKET (disaster recovery into a new project). Keys already in the bucket are
//       skipped unless --force.
// Exit code 1 on any checksum mismatch or failed file.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { backupKey, decrypt, loadEnv, sha256 } from "./backup-lib.mjs";

loadEnv();
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const toDir = opt("--to-dir");
const toBucket = args.includes("--to-bucket");
const force = args.includes("--force");
if (Boolean(toDir) === toBucket) {
  console.error("Usage: node scripts/restore-files.mjs --to-dir <dir>");
  console.error("       node scripts/restore-files.mjs --to-bucket --yes-overwrite-bucket [--force]");
  process.exit(2);
}
if (toBucket && !args.includes("--yes-overwrite-bucket")) {
  console.error(`Refusing to write to bucket ${process.env.S3_BUCKET ?? "(S3_BUCKET not set)"}: add --yes-overwrite-bucket`);
  process.exit(2);
}
const key = backupKey();
if (!key) throw new Error("BACKUP_KEY is not set");
const root = path.resolve(process.env.BACKUP_DIR ?? "./backups", "files");
const index = JSON.parse(await readFile(path.join(root, "index.json"), "utf8"));

/** Resolve `k` under `dir`, or null if the key could escape it. */
function under(dir, k, suffix = "") {
  if (!k || k.startsWith("/") || k.includes("\\") || k.split("/").some((p) => p === ".." || p === ".")) return null;
  const p = path.resolve(dir, k + suffix);
  return p.startsWith(dir + path.sep) ? p : null;
}

let s3;
let cmd;
if (toBucket) {
  for (const name of ["S3_ENDPOINT", "S3_BUCKET", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"]) {
    if (!process.env[name]) throw new Error(`${name} is not set`);
  }
  cmd = await import("@aws-sdk/client-s3");
  s3 = new cmd.S3Client({
    region: process.env.S3_REGION ?? "ap-south-1",
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}
const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".pdf": "application/pdf" };
const outDir = toDir ? path.resolve(toDir) : null;

async function existsInBucket(k) {
  try {
    await s3.send(new cmd.HeadObjectCommand({ Bucket: process.env.S3_BUCKET, Key: k }));
    return true;
  } catch (e) {
    if (e?.name === "NotFound" || e?.$metadata?.httpStatusCode === 404) return false;
    throw e;
  }
}

let restored = 0;
let skipped = 0;
let mismatched = 0;
let failed = 0;
for (const [k, meta] of Object.entries(index.files ?? {})) {
  try {
    const src = under(root, k, ".enc");
    if (!src) throw new Error("unsafe key");
    if (!existsSync(src)) throw new Error("missing from backup");
    const buf = decrypt(await readFile(src), key);
    if (sha256(buf) !== meta.sha256) {
      mismatched++;
      console.error(`[restore-files] checksum mismatch: ${k}`);
      continue;
    }
    if (outDir) {
      const dest = under(outDir, k);
      if (!dest) throw new Error("unsafe key");
      await mkdir(path.dirname(dest), { recursive: true });
      await writeFile(dest, buf);
    } else {
      if (!force && (await existsInBucket(k))) {
        skipped++;
        continue;
      }
      const type = TYPES[path.extname(k).toLowerCase()] ?? "application/octet-stream";
      await s3.send(new cmd.PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: k, Body: buf, ContentType: type }));
    }
    restored++;
  } catch (e) {
    failed++;
    console.error(`[restore-files] failed ${k}: ${e?.message ?? e}`);
  }
}

const where = outDir ?? `bucket ${process.env.S3_BUCKET}`;
console.log(`[restore-files] ${restored} restored → ${where} · ${skipped} skipped (already there) · ${mismatched} checksum mismatch · ${failed} failed`);
if (mismatched || failed) process.exitCode = 1;
