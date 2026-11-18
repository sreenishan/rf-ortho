// Build and test the two Supabase connection strings without the password ever appearing on screen or in a chat.
//
//   npm run db:connect -- staging "<Transaction pooler string from Supabase → Connect>" ~/Downloads/prod-ca-2021.crt
//
// Asks for the database password (hidden), percent-encodes it (any characters are fine), builds
//   DATABASE_URL  transaction pooler, port 6543, sslmode=require
//   DIRECT_URL    session pooler,     port 5432, sslmode=require
// adds DATABASE_CA_CERT, writes them to .env.supabase-<name> (git-ignored), then runs `npm run db:check` with them.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import os from "node:os";

const [name, pooler, caPath] = process.argv.slice(2);
if (!name || !pooler || !caPath || !/^[a-z0-9-]+$/.test(name)) {
  console.error('Usage: npm run db:connect -- <staging|prod> "<transaction pooler string>" <path to CA certificate>');
  process.exit(2);
}

const u = new URL(pooler.trim());
// A real password typed here ends up in the shell history (and on screen): refuse it.
if (u.password && !/^(\[|%5B)/i.test(u.password)) {
  console.error("✘ The string contains a real password. Keep the [YOUR-DATABASE-PASSWORD] placeholder: you'll be asked for the password separately, hidden.");
  console.error("  The password you typed is now in your terminal history: reset it in Supabase (Database → Settings → Reset database password).");
  process.exit(2);
}
if (!/^postgres(ql)?:$/.test(u.protocol)) throw new Error("That is not a postgresql:// connection string");
if (!/\.pooler\.supabase\.com$/.test(u.hostname)) throw new Error("Use the Transaction pooler string (host …pooler.supabase.com), not Direct connection");
if (!/^postgres\.[a-z0-9]+$/.test(decodeURIComponent(u.username))) throw new Error("The username should be postgres.<project-id>: copy it from Connect → Transaction pooler");
if (!u.hostname.includes("ap-south-1")) console.warn("⚠ This project is not in Mumbai (ap-south-1). Patient data must stay in India: recreate it in South Asia (Mumbai).");

const ca = readFileSync(caPath.replace(/^~(?=$|[\\/])/, os.homedir()), "utf8").trim();
if (!ca.includes("BEGIN CERTIFICATE")) throw new Error("That file is not a PEM certificate");

const password = await askHidden("Database password (hidden): ");
if (!password) throw new Error("No password entered");
// The length only (never the characters), to spot a paste that didn't arrive or picked up extra spaces.
console.log(`  (received ${password.length} characters${/^\s|\s$/.test(password) ? ", with a space at the start or end" : ""})`);

const build = (port) => {
  const x = new URL(u.toString());
  x.password = encodeURIComponent(password);
  x.port = String(port);
  x.pathname = "/postgres";
  x.search = "?sslmode=require";
  return x.toString();
};
const env = { DATABASE_URL: build(6543), DIRECT_URL: build(5432), DATABASE_CA_CERT: ca };

const file = `.env.supabase-${name}`;
writeFileSync(
  file,
  `# Supabase ${name}: secrets, never commit or share. Copy these into Vercel (see DEPLOY-VERCEL.md §3).\n` +
    Object.entries(env).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join("\n") + "\n",
  { mode: 0o600 },
);
console.log(`✔ Wrote ${file} (git-ignored). Testing the connection…`);

// Run the check with only these database settings (not the local .env's).
const r = spawnSync(process.execPath, ["scripts/db-check.mjs"], { env: { ...process.env, ...env }, stdio: "inherit" });
process.exit(r.status ?? 1);

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error("Run this in an interactive terminal (PowerShell or Windows Terminal) so the password stays hidden"));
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
          process.stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") process.exit(130); // Ctrl+C
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}
