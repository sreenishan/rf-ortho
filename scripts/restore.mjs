// Restore a JSON backup into an EMPTY database:
//   node scripts/restore.mjs backups/rfo-20261117-0230 --target "postgresql://…/rf_ortho_restore" [--storage-dir ./storage-restored]
//
// Steps: apply Prisma migrations to the target, then load every table in one transaction with triggers off
// (session_replication_role = replica, so FK order and the audit_log guard don't block the load), then fix sequences.
// Refuses a target that already has patients. pg_dump backups (db.dump) restore with pg_restore instead.
import { spawnSync } from "node:child_process";
import { cp, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import pg from "pg";
import { pgConfig } from "../src/lib/pg-config.mjs";
import { backupKey, decrypt, loadEnv, redactUrl, sha256 } from "./backup-lib.mjs";

loadEnv();
const args = process.argv.slice(2);
const dir = args[0];
const opt = (name) => {
  const i = args.indexOf(name);
  return i > 0 ? args[i + 1] : undefined;
};
const target = opt("--target");
const storageDir = opt("--storage-dir");
if (!dir || !target) {
  console.error('Usage: node scripts/restore.mjs <backup-dir> --target "<postgres url>" [--storage-dir <dir>]');
  process.exit(2);
}

const manifest = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
if (manifest.method !== "json") throw new Error("This backup was made with pg_dump: use pg_restore --no-owner -d <target> db.dump");
const name = manifest.encrypted ? "db.json.gz.enc" : "db.json.gz";
let buf = await readFile(path.join(dir, name));
if (manifest.files?.[name]?.sha256 && sha256(buf) !== manifest.files[name].sha256) throw new Error("Checksum mismatch: backup file is damaged");
if (manifest.encrypted) {
  const key = backupKey();
  if (!key) throw new Error("This backup is encrypted: set BACKUP_KEY");
  buf = decrypt(buf, key);
}
const { data } = JSON.parse(gunzipSync(buf).toString("utf8"));

console.log(`[restore] migrating ${redactUrl(target)}…`);
const prismaCli = path.resolve("node_modules/prisma/build/index.js");
const mig = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: target, DIRECT_URL: target }, stdio: "inherit" });
if (mig.status !== 0) throw new Error("prisma migrate deploy failed on the target");

const client = new pg.Client(pgConfig(target));
await client.connect();
try {
  const { rows } = await client.query(`SELECT count(*)::int AS n FROM patients`);
  if (rows[0].n > 0) throw new Error("Target database already has patients. Restore only into an empty database.");
  await client.query("BEGIN");
  await client.query("SET LOCAL session_replication_role = replica");
  let total = 0;
  for (const [table, list] of Object.entries(data)) {
    if (table === "_prisma_migrations" || !list.length) continue;
    // json_populate_recordset turns Postgres-native JSON back into typed rows (dates, enums, arrays, jsonb, bigint).
    await client.query(`INSERT INTO "${table}" SELECT * FROM json_populate_recordset(NULL::"${table}", $1::json)`, [JSON.stringify(list)]);
    total += list.length;
  }
  // Serial columns (audit_log.id) must continue after the restored max.
  const { rows: seqs } = await client.query(`
    SELECT c.table_name, c.column_name FROM information_schema.columns c
    WHERE c.table_schema = 'public' AND c.column_default LIKE 'nextval(%'`);
  for (const s of seqs) {
    await client.query(
      `SELECT setval(pg_get_serial_sequence('"${s.table_name}"', '${s.column_name}'), coalesce((SELECT max("${s.column_name}") FROM "${s.table_name}"), 0) + 1, false)`,
    );
  }
  await client.query("COMMIT");
  console.log(`[restore] ${total} rows into ${Object.keys(data).length - 1} tables`);
} catch (e) {
  await client.query("ROLLBACK").catch(() => {});
  throw e;
} finally {
  await client.end();
}

if (storageDir && existsSync(path.join(dir, "storage"))) {
  await cp(path.join(dir, "storage"), path.resolve(storageDir), { recursive: true });
  console.log(`[restore] files → ${storageDir}`);
}
