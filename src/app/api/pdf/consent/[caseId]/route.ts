import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { writeAudit, type Ctx } from "@/lib/scoped-db";
import { can } from "@/lib/rbac";
import { buildConsentPdf } from "@/features/surgery/documents";

/** Procedure consent PDF (?lang=en|hi). Clinical roles only; audited as PRINT. */
export async function GET(req: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });
  if (!can.manageSurgeryCase(user.role)) return new NextResponse("Forbidden", { status: 403 });
  const { caseId } = await params;
  const langParam = new URL(req.url).searchParams.get("lang");
  const ctx: Ctx = { clinicId: user.clinicId, userId: user.id, role: user.role, ua: req.headers.get("user-agent") };
  try {
    const { pdf, filename, patientId } = await buildConsentPdf(ctx, caseId, langParam === "hi" ? "hi" : langParam === "en" ? "en" : undefined);
    await writeAudit(ctx, "PRINT", "Consent", caseId, patientId, null);
    return new NextResponse(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${filename}"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("[pdf] consent failed:", e instanceof Error ? e.message : e);
    return new NextResponse("Could not generate the PDF", { status: 500 });
  }
}
