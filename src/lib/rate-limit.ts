import "server-only";
import { createHash } from "node:crypto";
import { basePrisma } from "./db";

const hash = (key: string) => createHash("sha256").update(`rfo-rl:${key}`).digest("hex");

/**
 * Count one hit against `key` in a fixed window, shared across all app servers (one atomic upsert).
 * Returns false when the limit is exceeded. Keys are hashed, so mobiles/IPs never sit in the table.
 */
export async function hit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await basePrisma.$queryRaw<{ count: number }[]>`
    INSERT INTO rate_limits (key, count, window_ends)
    VALUES (${hash(key)}, 1, now() + make_interval(secs => ${windowSeconds}))
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_ends < now() THEN 1 ELSE rate_limits.count + 1 END,
      window_ends = CASE WHEN rate_limits.window_ends < now() THEN now() + make_interval(secs => ${windowSeconds}) ELSE rate_limits.window_ends END
    RETURNING count`;
  return (rows[0]?.count ?? 1) <= limit;
}

export async function reset(...keys: string[]) {
  await basePrisma.rateLimit.deleteMany({ where: { key: { in: keys.map(hash) } } });
}

/** Housekeeping for the daily job. */
export async function purgeExpired() {
  const r = await basePrisma.rateLimit.deleteMany({ where: { windowEnds: { lt: new Date() } } });
  return r.count;
}
