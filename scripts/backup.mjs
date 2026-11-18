// Daily backup: `npm run backup` (schedule it with Task Scheduler / cron; see README → Backups).
//
//   backups/rfo-20261117-0230/
//     db.json.gz[.enc]   every table, as Postgres-native JSON (restorable with scripts/restore.mjs)
//     db.dump            pg_dump custom format instead, when pg_dump is installed (restore with pg_restore)
//     storage/           uploaded files (local storage driver only; for S3 use bucket versioning + replication)
//     manifest.json      row counts, checksums, schema version
//
// Managed Postgres (Neon / Supabase / RDS, Mumbai) already keeps daily snapshots + PITR. This script is the
// provider-independent copy the clinic owns. Backups contain patient data: keep them on an encrypted disk and
// set BACKUP_KEY to encrypt the database file (AES-256-GCM).
import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import pg from "pg";
import { pgConfig } from "../src/lib/pg-config.mjs";
import { backupKey, encrypt, loadEnv, redactUrl, sha256 } from "./backup-lib.mjs";

loadEnv();
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const root = path.resolve(process.env.BACKUP_DIR ?? "./backups");
const keepDays = Number(process.env.BACKUP_KEEP_DAYS ?? 14);
const key = backupKey();

const now = new Date();
const stamp = now.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 13);
const dir = path.join(root, `rfo-${stamp}`);
await mkdir(dir, { recursive: true });
const manifest = { format: 1, createdAt: now.toISOString(), database: redactUrl(url), encrypted: Boolean(key), tables: {}, files: {} };

const pgDump = process.env.PG_DUMP ?? "pg_dump";
const hasPgDump = spawnSync(pgDump, ["--version"], { stdio: "ignore" }).status === 0;

const client = new pg.Client(pgConfig(url));
await client.connect();
try {
  // One consistent snapshot for every table.
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const { rows: tables } = await client.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`,
  );
  const { rows: mig } = await client.query(`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY finished_at`);
  manifest.migrations = mig.map((m) => m.migration_name);

  if (hasPgDump) {
    await client.query("COMMIT");
    const out = path.join(dir, "db.dump");
    const r = spawnSync(pgDump, ["--format=custom", "--no-owner", "--file", out, url], { stdio: ["ignore", "inherit", "inherit"] });
    if (r.status !== 0) throw new Error("pg_dump failed");
    manifest.method = "pg_dump";
  } else {
    const data = {};
    for (const { table_name: t } of tables) {
      const { rows } = await client.query(`SELECT coalesce(json_agg(x), '[]'::json) AS rows FROM (SELECT * FROM "${t}" ORDER BY 1) x`);
      data[t] = rows[0].rows;
      manifest.tables[t] = data[t].length;
    }
    await client.query("COMMIT");
    let buf = gzipSync(Buffer.from(JSON.stringify({ format: 1, createdAt: manifest.createdAt, migrations: manifest.migrations, data })));
    const name = key ? "db.json.gz.enc" : "db.json.gz";
    if (key) buf = encrypt(buf, key);
    await writeFile(path.join(dir, name), buf);
    manifest.method = "json";
    manifest.files[name] = { bytes: buf.length, sha256: sha256(buf) };
  }
} finally {
  await client.end();
}

if ((process.env.STORAGE_DRIVER ?? "local") === "local") {
  const src = path.resolve(process.env.STORAGE_DIR ?? "./storage");
  if (existsSync(src)) {
    await cp(src, path.join(dir, "storage"), { recursive: true });
    manifest.storage = "copied";
  }
} else {
  manifest.storage = "s3 (protected by bucket versioning + replication, not copied)";
}

await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));

// Off-site copy (e.g. a private "backups" bucket in the same Supabase Mumbai project, or S3 ap-south-1).
// Uses the same S3_* connection settings as file storage. Only the (encrypted) database file and the manifest go up.
if (process.env.BACKUP_S3_BUCKET) {
  if (!key) throw new Error("Refusing to upload an unencrypted backup: set BACKUP_KEY");
  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const s3 = new S3Client({
    region: process.env.S3_REGION ?? "ap-south-1",
    ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true } : {}),
    // Same as the app (src/adapters/storage s3ClientOptions): no default CRC32 checksums.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const prefix = `backups/${path.basename(dir)}/`;
  for (const name of [...Object.keys(manifest.files), "manifest.json"]) {
    await s3.send(new PutObjectCommand({ Bucket: process.env.BACKUP_S3_BUCKET, Key: prefix + name, Body: await readFile(path.join(dir, name)) }));
  }
  manifest.offsite = `${process.env.BACKUP_S3_BUCKET}/${prefix}`;
  console.log(`[backup] uploaded to ${manifest.offsite}`);
}

// Retention: remove our own backup folders older than BACKUP_KEEP_DAYS.
let pruned = 0;
for (const name of await readdir(root)) {
  if (!/^rfo-\d{8}-\d{4}$/.test(name)) continue;
  const p = path.join(root, name);
  if (p === dir) continue;
  if (now.getTime() - (await stat(p)).mtimeMs > keepDays * 86_400_000) {
    await rm(p, { recursive: true, force: true });
    pruned++;
  }
}

const rows = Object.values(manifest.tables).reduce((a, b) => a + b, 0);
console.log(`[backup] ${manifest.method} → ${path.relative(process.cwd(), dir)} · ${Object.keys(manifest.tables).length || "all"} tables · ${rows} rows · ${key ? "encrypted" : "NOT encrypted (set BACKUP_KEY)"} · pruned ${pruned}`);
