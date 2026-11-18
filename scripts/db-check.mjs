// Check a database before deploying: `npm run db:check` (uses DATABASE_URL and DIRECT_URL from the shell or .env).
//
// For each URL: connects with the same TLS settings as the app, and reports the server, whether the certificate was
// verified, applied migrations, and whether every table has row-level security (Supabase's public API lockdown).
// Never prints passwords.
import pg from "pg";
import { isSupabaseUrl, pgConfig } from "../src/lib/pg-config.mjs";
import { loadEnv, redactUrl } from "./backup-lib.mjs";

loadEnv();
const targets = [
  ["DATABASE_URL (app, runtime)", process.env.DATABASE_URL],
  ["DIRECT_URL (migrations, scripts)", process.env.DIRECT_URL],
].filter(([, url]) => url);
if (!targets.length) {
  console.error("✘ Set DATABASE_URL (and DIRECT_URL) first");
  process.exit(2);
}

let failed = false;
for (const [label, url] of targets) {
  console.log(`\n${label}: ${redactUrl(url)}`);
  if (isSupabaseUrl(url) && !process.env.DATABASE_CA_CERT) {
    console.log("  ✘ Supabase needs DATABASE_CA_CERT (the CA certificate's PEM text). See DEPLOY-VERCEL.md §1");
    failed = true;
    continue;
  }
  const cfg = pgConfig(url);
  const client = new pg.Client({ ...cfg, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    const { rows: [v] } = await client.query("SELECT current_setting('server_version') AS version, current_database() AS db");
    console.log(`  ✔ Connected: PostgreSQL ${v.version}, database "${v.db}"`);
    console.log(cfg.ssl ? "  ✔ TLS certificate verified against DATABASE_CA_CERT" : "  · TLS settings from the URL");
    const mig = await client.query("SELECT count(*)::int AS n FROM _prisma_migrations WHERE finished_at IS NOT NULL").catch(() => null);
    console.log(mig ? `  ✔ ${mig.rows[0].n} migrations applied` : "  · No migrations yet (the first production deploy applies them)");
    if (mig) {
      const { rows } = await client.query(
        `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity`,
      );
      if (rows.length) {
        console.log(`  ✘ Row-level security is off on ${rows.length} table(s): ${rows.map((r) => r.relname).join(", ")}`);
        failed = true;
      } else console.log("  ✔ Row-level security on every table");
    }
  } catch (e) {
    failed = true;
    const msg = /** @type {Error} */ (e).message;
    console.log(`  ✘ ${msg}`);
    if (/self[- ]signed|unable to verify|certificate/i.test(msg)) console.log("    → DATABASE_CA_CERT is missing or is not Supabase's CA certificate");
    if (/password authentication|Tenant or user not found/i.test(msg)) console.log("    → Check the user (postgres.<project-ref>) and the database password");
  } finally {
    await client.end().catch(() => {});
  }
}
process.exit(failed ? 1 : 0);
