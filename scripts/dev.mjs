// `npm run dev`: start embedded Postgres (unless DATABASE_URL points elsewhere), then Next.js.
import { spawn } from "node:child_process";
import "dotenv/config";
import { startDb, stopDb } from "./db.mjs";

const usesLocalDb = (process.env.DATABASE_URL ?? "").includes("localhost:5439");
if (usesLocalDb) await startDb();

const next = spawn("npx", ["next", "dev", ...process.argv.slice(2)], { stdio: "inherit", shell: true });
const shutdown = async () => {
  next.kill();
  if (usesLocalDb) await stopDb();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
next.on("exit", shutdown);
