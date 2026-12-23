// Starts a local embedded Postgres for development. No install required.
// Data persists in ./.pgdata. Stop with Ctrl+C.
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Store the DB data outside the project so Turbopack's file watcher never
// sees Postgres WAL/checkpoint writes and endlessly triggers HMR.
const dir = process.env.PGDATA_DIR ?? path.join(
  process.env.LOCALAPPDATA ?? path.join(process.env.HOME ?? ".", ".local", "share"),
  "rf-ortho", "pgdata"
);
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "postgres",
  password: "postgres",
  port: 5439,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
});

async function isPortInUse(port) {
  const { createConnection } = await import("node:net");
  return new Promise((resolve) => {
    const c = createConnection({ port, host: "127.0.0.1" });
    c.once("connect", () => { c.destroy(); resolve(true); });
    c.once("error", () => { c.destroy(); resolve(false); });
  });
}

export async function startDb() {
  if (await isPortInUse(5439)) {
    console.log("[db] Postgres already running on localhost:5439");
    return pg;
  }
  const fresh = !existsSync(dir);
  if (fresh) await pg.initialise();
  await pg.start();
  if (fresh) await pg.createDatabase("rf_ortho");
  console.log("[db] Postgres ready on localhost:5439 (rf_ortho)");
  return pg;
}

export async function stopDb() {
  await pg.stop();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startDb();
  const shutdown = async () => {
    await stopDb();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  setInterval(() => {}, 1 << 30);
}
