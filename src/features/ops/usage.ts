import "server-only";
import { basePrisma } from "@/lib/db";
import { hit, reset } from "@/lib/rate-limit";
import { mailer, maskEmail } from "@/adapters/email";
import { usageWarningMessage } from "@/features/auth/emails";

/**
 * Free-plan headroom: database size and file storage against the plan's limits (Supabase Free: 500 MB database,
 * 1 GB files). Override with FREE_DB_MB / FREE_FILES_MB, or PLAN_LIMITS=off once on a paid plan.
 * Runs from the daily job; emails the platform admins at 70% (and again at 90%), at most once a week per level.
 */
export type Usage = { name: "Database" | "Files"; usedMb: number; limitMb: number; pct: number };

const MB = 1024 * 1024;
const WEEK = 7 * 86_400;
const round = (n: number) => Math.round(n * 10) / 10;

/** A positive limit in MB, or the default when unset/blank/invalid (avoids NaN or Infinity percentages). */
function limitMb(raw: string | undefined, fallback: number) {
  const n = Number(raw?.trim() || NaN);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const entry = (name: Usage["name"], bytes: number, limit: number): Usage => ({
  name,
  usedMb: round(bytes / MB),
  limitMb: limit,
  pct: Math.round((bytes / MB / limit) * 100),
});

export async function measureUsage(env: Record<string, string | undefined> = process.env): Promise<Usage[]> {
  if (env.PLAN_LIMITS?.trim().toLowerCase() === "off") return [];
  const [db] = await basePrisma.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database()) AS bytes`;
  const out: Usage[] = [entry("Database", Number(db?.bytes ?? 0), limitMb(env.FREE_DB_MB, 500))];
  try {
    // Supabase keeps object sizes in its storage schema (not present on a plain Postgres: then files are skipped).
    const [files] = await basePrisma.$queryRaw<{ bytes: bigint | null }[]>`
      SELECT COALESCE(SUM((metadata->>'size')::bigint), 0)::bigint AS bytes FROM storage.objects WHERE bucket_id = ${env.S3_BUCKET || "patient-files"}`;
    out.push(entry("Files", Number(files?.bytes ?? 0), limitMb(env.FREE_FILES_MB, 1024)));
  } catch {
    // not Supabase
  }
  return out;
}

export async function checkUsageAndAlert(env: Record<string, string | undefined> = process.env) {
  const usage = await measureUsage(env);
  const top = Math.max(0, ...usage.map((u) => u.pct));
  const level = top >= 90 ? 90 : top >= 70 ? 70 : 0;
  let alerted = false;
  if (!level) return { usage, level, alerted };

  const to = env.ADMIN_NOTIFY_EMAIL?.trim()
    ? [env.ADMIN_NOTIFY_EMAIL.trim()]
    : (await basePrisma.platformAdmin.findMany({ where: { active: true }, select: { email: true } })).map((a) => a.email);
  // Only spend the weekly slot when there is someone to email.
  const key = `usage-alert:${level}`;
  if (!to.length || !(await hit(key, 1, WEEK))) return { usage, level, alerted };

  const lines = usage.map((u) => `${u.name}: ${u.usedMb} MB of ${u.limitMb} MB (${u.pct}%)`);
  for (const addr of to) {
    try {
      const r = await mailer.send(usageWarningMessage(addr, lines, "https://supabase.com/dashboard/org/_/usage"));
      if (r.ok) alerted = true;
      else console.error(`[usage] alert to ${maskEmail(addr)} failed: ${r.error}`);
    } catch (e) {
      console.error(`[usage] alert to ${maskEmail(addr)} failed: ${e instanceof Error ? e.name : "error"}`);
    }
  }
  // Nobody was reached: free the slot so tomorrow's run tries again.
  if (!alerted) await reset(key).catch(() => undefined);
  return { usage, level, alerted };
}
