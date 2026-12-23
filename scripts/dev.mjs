// `npm run dev`: start embedded Postgres (unless DATABASE_URL points elsewhere), then Next.js.
import { spawn } from "node:child_process";
import "dotenv/config";
import { startDb, stopDb } from "./db.mjs";

const usesLocalDb = (process.env.DATABASE_URL ?? "").includes("localhost:5439");
if (usesLocalDb) await startDb();

import { fileURLToPath } from "node:url";
const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const next = spawn(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], { stdio: "inherit" });
const shutdown = async () => {
  next.kill();
  if (usesLocalDb) await stopDb();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
next.on("exit", shutdown);
