"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, stamp, writeAudit, type Ctx } from "@/lib/scoped-db";
import { istDay } from "@/lib/dates";
import { financialYear, formatInr } from "@/lib/money";
import { can } from "@/lib/rbac";
import { maskMobile, whatsapp, WA_BODY } from "@/adapters/whatsapp";
import { newKey, storage } from "@/adapters/storage";
import { buildReceiptPdf } from "./documents";
import { feesSchema, receiptSchema, voidSchema, type FeeItem, type ReceiptInput } from "./schema";

const id = z.string().cuid();

/** Next number in this clinic's financial-year sequence: "2026-27/00042". */
async function nextReceiptNo(ctx: Ctx) {
  const prefix = `${financialYear(istDay())}/`;
  const last = await db(ctx).receipt.findFirst({
    where: { receiptNo: { startsWith: prefix } },
    orderBy: { receiptNo: "desc" },
    select: { receiptNo: true },
  });
  const seq = last ? Number(last.receiptNo.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(seq).padStart(5, "0")}`;
}

/** Issue a fee receipt. Any signed-in role (the front desk collects most fees). */
export async function createReceipt(input: ReceiptInput) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const v = receiptSchema.parse(input);
    const d = db(ctx);
    await d.patient.findFirstOrThrow({ where: { id: v.patientId }, select: { id: true } });
    if (v.appointmentId) await d.appointment.findFirstOrThrow({ where: { id: v.appointmentId, patientId: v.patientId }, select: { id: true } });
    const totalInr = v.items.reduce((a, i) => a + i.amountInr, 0);
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await d.receipt.create({
          data: {
            ...stamp(ctx), patientId: v.patientId, appointmentId: v.appointmentId ?? null, receiptNo: await nextReceiptNo(ctx),
            items: v.items, totalInr, mode: v.mode, reference: v.reference ?? null,
          },
        });
        revalidatePath(`/patients/${v.patientId}`);
        revalidatePath("/today");
        return { id: r.id, receiptNo: r.receiptNo, totalInr };
      } catch (e) {
        // Two desks issuing at the same instant collide on (clinic, receiptNo): take the next number.
        if ((e as { code?: string })?.code !== "P2002" || attempt >= 4) throw e;
      }
    }
  });
}

/** Void instead of delete, so the numbering stays complete. The issuer can void on the same day; doctors any time. */
export async function voidReceipt(receiptId: string, reason: string) {
  return run(async () => {
    const { ctx, user } = await requireActionUser();
    const v = voidSchema.parse({ reason });
    const d = db(ctx);
    const r = await d.receipt.findFirstOrThrow({ where: { id: id.parse(receiptId) } });
    if (r.voidedAt) throw new Error("Already void");
    const sameDayIssuer = r.createdById === user.id && istDay(r.paidAt).getTime() === istDay().getTime();
    if (user.role !== "DOCTOR" && !sameDayIssuer) throw new Error("Ask a doctor to void this receipt");
    await d.receipt.update({ where: { id: r.id }, data: { voidedAt: new Date(), voidReason: v.reason } });
    revalidatePath(`/patients/${r.patientId}`);
    revalidatePath("/today");
    return null;
  });
}

export async function shareReceiptWhatsApp(receiptId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const d = db(ctx);
    const r = await d.receipt.findFirstOrThrow({ where: { id: id.parse(receiptId) }, include: { patient: true } });
    if (r.voidedAt) throw new Error("This receipt is void");
    if (!r.patient.consentWhatsApp) throw new Error("Patient has not consented to WhatsApp messages");
    const { pdf, filename } = await buildReceiptPdf(ctx, r.id);
    const key = newKey(ctx.clinicId, "documents", "pdf");
    await storage.put(key, pdf, "application/pdf");
    const clinic = await d.clinic.findFirstOrThrow({ select: { name: true } });
    const lang = r.patient.preferredLanguage === "hi" ? "hi" : "en";
    const params = [r.patient.name.split(" ")[0], formatInr(r.totalInr), clinic.name];
    const res = await whatsapp.sendDocument({
      to: `91${r.patient.mobile}`, template: "fee_receipt", language: lang, params,
      document: { url: storage.signedUrl(key, 86_400), filename },
    });
    await d.outboundMessage.create({
      data: {
        ...stamp(ctx), patientId: r.patientId, template: "fee_receipt", toMasked: maskMobile(r.patient.mobile),
        body: WA_BODY.fee_receipt(lang, params), documentKey: key, entity: "Receipt", entityId: r.id,
        status: res.status, providerId: res.providerId, error: res.error,
      },
    });
    if (res.status !== "SENT") throw new Error("WhatsApp did not accept the message. Print it instead.");
    await d.receipt.update({ where: { id: r.id }, data: { sharedAt: new Date() } });
    await writeAudit(ctx, "SHARE", "Receipt", r.id, r.patientId, { channel: "whatsapp" });
    revalidatePath(`/patients/${r.patientId}`);
    return { sentTo: maskMobile(r.patient.mobile) };
  });
}

/** Clinic fee list (Settings → Clinic). Doctors only. */
export async function saveFees(items: FeeItem[]) {
  return run(async () => {
    const { ctx, user } = await requireActionUser();
    if (!can.manageSettings(user.role)) throw new Error("Only doctors can change fees");
    const fees = feesSchema.parse(items);
    const d = db(ctx);
    const clinic = await d.clinic.findFirstOrThrow({ select: { settings: true } });
    await d.clinic.update({ where: { id: ctx.clinicId }, data: { settings: { ...((clinic.settings ?? {}) as object), fees } } });
    revalidatePath("/settings/clinic");
    return null;
  });
}
