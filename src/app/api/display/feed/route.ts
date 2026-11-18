import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { Ctx } from "@/lib/scoped-db";
import { getOtFeed, getQueueFeed } from "@/features/display/queries";

/** Polled by the Clinic Display screens every few seconds. Not audited per poll (no patient record is opened). */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const ctx: Ctx = { clinicId: user.clinicId, userId: user.id, role: user.role };
  const mode = new URL(req.url).searchParams.get("mode");
  const data = mode === "ot" ? await getOtFeed(ctx) : await getQueueFeed(ctx);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
