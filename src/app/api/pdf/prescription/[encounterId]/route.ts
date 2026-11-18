import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { db, writeAudit, type Ctx } from "@/lib/scoped-db";
import { can } from "@/lib/rbac";
import { buildPrescriptionPdf } from "@/features/encounters/documents";

/** Prescription PDF (with any exercise handout pages), opened inline for printing. `?part=exercises` prints the handout alone. Clinical roles only; audited as PRINT. */
export async function GET(req: Request, { params }: { params: Promise<{ encounterId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });
  if (!can.viewClinical(user.role)) return new NextResponse("Forbidden", { status: 403 });
  const { encounterId } = await params;
  const ctx: Ctx = { clinicId: user.clinicId, userId: user.id, role: user.role, ua: req.headers.get("user-agent") };
  try {
    const part = new URL(req.url).searchParams.get("part") === "exercises" ? "exercises" : "all";
    const { pdf, filename, patient } = await buildPrescriptionPdf(ctx, encounterId, part);
    if (part === "all") await db(ctx).prescription.updateMany({ where: { encounterId }, data: { printedAt: new Date() } });
    await writeAudit(ctx, "PRINT", "Prescription", encounterId, patient.id, part === "exercises" ? { part: "exercises" } : null);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("[pdf] prescription failed:", e instanceof Error ? e.message : e);
    return new NextResponse("Could not generate the PDF", { status: 500 });
  }
}
