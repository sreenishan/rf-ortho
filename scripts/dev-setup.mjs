/**
 * Dev-only helper: set a known password on all seeded demo accounts and create a
 * platform admin so new doctor registrations can be approved.
 *
 * Run once after `npm run db:seed`:
 *   node scripts/dev-setup.mjs
 *
 * Credentials after running this:
 *   Username    Password        Role
 *   dr.mehta    Doctor@123      Doctor
 *   dr.iyer     Doctor@123      Doctor
 *   pooja.shinde  Doctor@123    Assistant
 *   rahul.patil   Doctor@123    Front desk
 *   admin         Admin@123     Platform admin  (sign in at /admin/login)
 */
import { randomBytes, scrypt } from "node:crypto";
import { Client } from "pg";
import "dotenv/config";

// ── scrypt hashing (same params as src/lib/auth/password.ts) ──────────────
const N = 1 << 15, R = 8, P = 1, KEYLEN = 32, MAXMEM = 64 * 1024 * 1024;

function derive(password, salt) {
  return new Promise((res, rej) =>
    scrypt(password.normalize("NFKC"), salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM },
      (err, key) => (err ? rej(err) : res(key))));
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt);
  return ["scrypt", N, R, P, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

// ── main ──────────────────────────────────────────────────────────────────
const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL not set"); process.exit(1); }

const client = new Client({ connectionString: url });
await client.connect();

console.log("Setting passwords for demo accounts (password: Doctor@123) …");
const demoAccounts = ["dr.mehta", "dr.iyer", "pooja.shinde", "rahul.patil"];
for (const username of demoAccounts) {
  const hash = await hashPassword("Doctor@123");
  const r = await client.query(
    "UPDATE users SET password_hash = $1 WHERE username = $2 RETURNING name, role",
    [hash, username]
  );
  if (r.rowCount) {
    console.log(`  ✔  ${username} (${r.rows[0].name}, ${r.rows[0].role})`);
  } else {
    console.log(`  ⚠  ${username} not found — run npm run db:seed first`);
  }
}

console.log("\nCreating platform admin (username: admin, password: Admin@123) …");
const existing = await client.query("SELECT id FROM platform_admins WHERE username = 'admin'");
if (existing.rowCount) {
  console.log("  ℹ  Admin 'admin' already exists — skipping.");
} else {
  const adminHash = await hashPassword("Admin@123");
  await client.query(
    "INSERT INTO platform_admins (id, username, name, email, password_hash, active, created_at, updated_at) VALUES (gen_random_uuid(), 'admin', 'Dev Admin', 'admin@rfhealth.dev', $1, true, now(), now())",
    [adminHash]
  );
  console.log("  ✔  Platform admin created. Sign in at http://localhost:3000/admin/login");
}

await client.end();

console.log(`
─────────────────────────────────────────────────────────────
  Dev login credentials
─────────────────────────────────────────────────────────────
  App login   →  http://localhost:3000/login
    Username        Password       Role
    dr.mehta        Doctor@123     Doctor
    dr.iyer         Doctor@123     Doctor
    pooja.shinde    Doctor@123     Assistant
    rahul.patil     Doctor@123     Front desk

  Admin panel →  http://localhost:3000/admin/login
    Username: admin    Password: Admin@123

  OTP login (alternative): click "Sign in with a mobile code"
    Mobile: 9800000001  Code: 123456  (always works in dev)
─────────────────────────────────────────────────────────────
`);
