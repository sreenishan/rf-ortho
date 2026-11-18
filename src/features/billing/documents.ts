import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { ageFromDob, formatDay } from "@/lib/dates";
import { renderPdf } from "@/adapters/pdf";
import { clinicLetterhead } from "@/features/encounters/documents";
import { footerHtml } from "@/pdf-templates/prescription";
import { receiptHtml } from "@/pdf-templates/receipt";
import { PAYMENT_MODE_LABEL, type FeeItem } from "./schema";

const SEX: Record<string, string> = { MALE: "M", FEMALE: "F", OTHER: "O" };

export async function buildReceiptPdf(ctx: Ctx, receiptId: string) {
  const d = db(ctx);
  const r = await d.receipt.findFirstOrThrow({ where: { id: receiptId }, include: { patient: true, appointment: { select: { doctorId: true } } } });
  const [issuer, doctor, letterhead] = await Promise.all([
    d.user.findFirst({ where: { id: r.createdById, deletedAt: undefined }, select: { name: true } }),
    r.appointment ? d.user.findFirst({ where: { id: r.appointment.doctorId, deletedAt: undefined }, select: { name: true } }) : Promise.resolve(null),
    clinicLetterhead(ctx),
  ]);
  const html = receiptHtml({
    letterhead,
    receiptNo: r.receiptNo,
    date: formatDay(r.paidAt),
    patient: { name: r.patient.name, uhid: r.patient.uhid, ageSex: `${ageFromDob(r.patient.dob) ?? "—"} / ${SEX[r.patient.sex]}` },
    doctor: doctor?.name ?? null,
    items: r.items as FeeItem[],
    totalInr: r.totalInr,
    mode: PAYMENT_MODE_LABEL[r.mode],
    reference: r.reference,
    issuedBy: issuer?.name ?? "Clinic",
    voided: r.voidedAt ? { reason: r.voidReason ?? "" } : null,
  });
  const pdf = await renderPdf(html, { footerHtml: footerHtml(`${letterhead.clinicName} · Receipt ${r.receiptNo}`) });
  return { pdf, receipt: r, filename: `Receipt-${r.receiptNo.replace("/", "-")}.pdf` };
}
