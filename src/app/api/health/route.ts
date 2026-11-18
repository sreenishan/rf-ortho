import { NextResponse } from "next/server";
import { basePrisma } from "@/lib/db";
import { storage } from "@/adapters/storage";

/**
 * Uptime check for a monitor (UptimeRobot, Better Stack, a load balancer). Public; returns no data, only whether the
 * database and file storage answer, and how long they took. 503 when either is down.
 */
export async function GET() {
  const t0 = Date.now();
  let db = false;
  try {
    await basePrisma.$queryRaw`SELECT 1`;
    db = true;
  } catch {
    // reported below
  }
  const dbMs = Date.now() - t0;
  const t1 = Date.now();
  let files = false;
  try {
    // A missing object returns null (not an error) when the store is reachable.
    await storage.get("__health__/probe.txt");
    files = true;
  } catch {
    // reported below
  }
  const ok = db && files;
  return NextResponse.json(
    { ok, db, dbMs, files, filesMs: Date.now() - t1, release: process.env.APP_RELEASE ?? null },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
