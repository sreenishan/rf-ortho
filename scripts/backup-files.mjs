// Incremental, encrypted mirror of the patient-files bucket (X-rays, logos, implant stickers):
//   node --env-file=.env.backup-prod scripts/backup-files.mjs      (npm run backup:files; nightly via backup-prod.cmd)
//
//   <BACKUP_DIR>/files/<key>.enc   one AES-256-GCM file per object (same format as the database backup)
//   <BACKUP_DIR>/files/index.json  { format, updatedAt, files: { [key]: { bytes, sha256 (plaintext), savedAt } } }
//
// Object keys are immutable, so a key already on disk is never downloaded again. Files removed from the bucket
// stay in the backup. Raw uploads under /incoming/ are temporary and skipped. Restore: scripts/restore-files.mjs.
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { backupKey, encrypt, loadEnv, sha256 } from "./backup-lib.mjs";

loadEnv();
if ((process.env.STORAGE_DRIVER ?? "local") !== "s3") {
  console.log("[backup-files] skipped: STORAGE_DRIVER is not s3 (local files are copied by npm run backup)");
  process.exit(0);
}
const key = backupKey();
if (!key) throw new Error("BACKUP_KEY is not set: refusing to store patient files unencrypted");
for (const name of ["S3_ENDPOINT", "S3_BUCKET", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"]) {
  if (!process.env[name]) throw new Error(`${name} is not set`);
}
const bucket = process.env.S3_BUCKET;
const root = path.resolve(process.env.BACKUP_DIR ?? "./backups", "files");
const indexPath = path.join(root, "index.json");

const s3 = new S3Client({
  region: process.env.S3_REGION ?? "ap-south-1",
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

/** Local path for an object key, or null when the key could escape the backup folder. */
function localPath(dir, k) {
  if (!k || k.startsWith("/") || k.includes("\\") || k.split("/").some((p) => p === ".." || p === ".")) return null;
  const p = path.resolve(dir, `${k}.enc`);
  return p.startsWith(dir + path.sep) ? p : null;
}

await mkdir(root, { recursive: true });
const index = existsSync(indexPath)
  ? JSON.parse(await readFile(indexPath, "utf8"))
  : { format: 1, updatedAt: null, files: {} };
index.files ??= {};

// 1. List the bucket.
const keys = [];
let token;
do {
  const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
  for (const o of page.Contents ?? []) {
    if (o.Key && !o.Key.includes("/incoming/") && !o.Key.endsWith("/")) keys.push(o.Key);
  }
  token = page.IsTruncated ? page.NextContinuationToken : undefined;
} while (token);

// 2. Download what we don't have yet, 4 at a time.
let added = 0;
let failed = 0;
const todo = keys.filter((k) => {
  const p = localPath(root, k);
  if (!p) {
    failed++;
    console.error(`[backup-files] refused unsafe key: ${JSON.stringify(k)}`);
    return false;
  }
  return !(existsSync(p) && index.files[k]);
});

async function save(k) {
  const p = localPath(root, k);
  const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: k }));
  const buf = Buffer.from(await res.Body.transformToByteArray());
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(`${p}.tmp`, encrypt(buf, key));
  await rename(`${p}.tmp`, p);
  index.files[k] = { bytes: buf.length, sha256: sha256(buf), savedAt: new Date().toISOString() };
  added++;
}

let next = 0;
await Promise.all(
  Array.from({ length: Math.min(4, todo.length) }, async () => {
    while (next < todo.length) {
      const k = todo[next++];
      try {
        await save(k);
      } catch (e) {
        failed++;
        console.error(`[backup-files] failed ${k}: ${e?.name ?? "Error"} ${e?.message ?? ""}`.trim());
      }
    }
  }),
);

index.updatedAt = new Date().toISOString();
await writeFile(`${indexPath}.tmp`, JSON.stringify(index, null, 2));
await rename(`${indexPath}.tmp`, indexPath);

const entries = Object.values(index.files);
const mb = (entries.reduce((a, f) => a + f.bytes, 0) / 1024 / 1024).toFixed(1);
console.log(`[backup-files] ${added} new · ${entries.length} total · ${mb} MB · ${failed} failed`);
if (failed) process.exitCode = 1;
