import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { sendAppointmentReminders, sendDueReminders } from "@/features/surgery/reminders";
import { purgeExpired } from "@/lib/rate-limit";
import { checkUsageAndAlert } from "@/features/ops/usage";
import { cleanUpUnconfirmedRegistrations } from "@/features/ops/cleanup";

/**
 * Daily WhatsApp reminders: post-op follow-ups due in the next 2 days, and appointments booked for tomorrow. Call once a day (≈ 9:00 IST) from any scheduler:
 *   Vercel Cron, GitHub Actions, cron + curl, or `npm run job:reminders`.
 * Auth: `Authorization: Bearer $CRON_SECRET`. Without CRON_SECRET set, the endpoint does not exist.
 * The response carries counts only — never patient data.
 */
const digest = (s: string) => createHash("sha256").update(s).digest();

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return null;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return timingSafeEqual(digest(given), digest(secret));
}

async function handle(req: Request) {
  const ok = authorized(req);
  if (ok === null) return new NextResponse(null, { status: 404 });
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const followUps = await sendDueReminders();
  const appointments = await sendAppointmentReminders();
  const rateLimitsPurged = await purgeExpired(); // daily housekeeping
  const unconfirmedRemoved = await cleanUpUnconfirmedRegistrations().catch((e) => (console.error("[cleanup] failed:", e instanceof Error ? e.message : e), null));
  // Free-plan headroom (emails the admins at 70% / 90%). Never blocks the reminders above.
  const usage = await checkUsageAndAlert().catch((e) => (console.error("[usage] check failed:", e instanceof Error ? e.message : e), null));
  return NextResponse.json({ ok: true, ranAt: new Date().toISOString(), followUps, appointments, rateLimitsPurged, unconfirmedRemoved, usage }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = handle; // Vercel Cron uses GET
export const POST = handle;
