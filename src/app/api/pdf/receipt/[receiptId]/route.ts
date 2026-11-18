import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { writeAudit, type Ctx } from "@/lib/scoped-db";
import { buildReceiptPdf } from "@/features/billing/documents";

/** Fee receipt PDF. Any signed-in role (the front desk prints receipts); audited as PRINT. */
export async function GET(req: Request, { params }: { params: Promise<{ receiptId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });
  const { receiptId } = await params;
  const ctx: Ctx = { clinicId: user.clinicId, userId: user.id, role: user.role, ua: req.headers.get("user-agent") };
  try {
    const { pdf, filename, receipt } = await buildReceiptPdf(ctx, receiptId);
    await writeAudit(ctx, "PRINT", "Receipt", receipt.id, receipt.patientId, null);
    return new NextResponse(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${filename}"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("[pdf] receipt failed:", e instanceof Error ? e.message : e);
    return new NextResponse("Could not generate the PDF", { status: 500 });
  }
}
