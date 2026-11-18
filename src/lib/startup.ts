import "server-only";
import { checkEnvironment } from "./env";

/** Node-only startup check (imported from instrumentation.ts): warn locally, refuse a real deployment. */
export function enforceEnvironment() {
  const r = checkEnvironment();
  for (const w of r.warnings) console.warn(`[config] ${w}`);
  if (!r.errors.length) return;
  for (const e of r.errors) console.error(`[config] ${e}`);
  if (r.deployed) {
    console.error(`[config] Refusing to start: ${r.errors.length} configuration problem(s).`);
    // Exit outright so the platform marks the release failed instead of serving errors.
    process.exit(1);
  }
}
