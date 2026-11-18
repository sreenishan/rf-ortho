// Vercel build: apply database migrations for PRODUCTION deploys only, then build.
// Running migrations here means the new schema exists before the new code goes live. Preview deploys never touch
// the production schema (give previews their own database if they need one).
import { spawnSync } from "node:child_process";

const run = (cmd, args) => {
  const r = spawnSync(process.execPath, [cmd, ...args], { stdio: "inherit", env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DIRECT_URL) {
    console.error("[build] DIRECT_URL is not set: migrations need Supabase's direct/session connection string");
    process.exit(1);
  }
  console.log("[build] applying migrations (production)…");
  run("node_modules/prisma/build/index.js", ["migrate", "deploy"]);
} else {
  console.log(`[build] ${process.env.VERCEL_ENV ?? "local"} build: skipping migrations`);
}
run("node_modules/next/dist/bin/next", ["build"]);
