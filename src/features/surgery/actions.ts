"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, restore, softDelete, stamp, writeAudit, type Ctx } from "@/lib/scoped-db";
import { addDays, istDay } from "@/lib/dates";
import { FOLLOW_UP_SCHEDULE, PROCEDURE_BY_CODE, checklistProgress, type ChecklistItem } from "@/clinical/procedures";
import { opNoteTemplateFor } from "@/clinical/op-notes";
import { maskMobile, whatsapp, WA_BODY } from "@/adapters/whatsapp";
import { newKey, storage } from "@/adapters/storage";
import { verifyReceipt } from "@/features/imaging/processing";
import type { SurgeryStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { basePrisma } from "@/lib/db";
import {
  checklistUpdateSchema, detailsSchema, implantSchema, moveSchema, opNoteSchema,
  type DetailsInput, type ImplantInput, type OpNoteInput,
} from "./schema";
import { buildConsentPdf } from "./documents";
import { complicationInputSchema, type Complication, type ComplicationInput } from "@/clinical/complications";
import { deliverFollowUpReminder } from "./reminders";

const ROLES: ("DOCTOR" | "ASSISTANT")[] = ["DOCTOR", "ASSISTANT"];
const id = z.string().cuid();
const toDate = (s: string) => new Date(`${s}T00:00:00Z`);

type CaseRow = NonNullable<Awaited<ReturnType<typeof basePrisma.surgeryCase.findFirst>>>;

/**
 * Read-modify-write of a case row under a row lock. The checklist is one JSON document, so two quick taps
 * (or two staff members at once) would otherwise overwrite each other’s changes.
 */
async function withCaseLock<T>(
  ctx: Ctx,
  caseId: string,
  fn: (c: CaseRow) => { data: Prisma.SurgeryCaseUpdateInput; result: T },
): Promise<T> {
  const { result, before, after } = await basePrisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM surgery_cases WHERE id = ${caseId} AND clinic_id = ${ctx.clinicId} FOR UPDATE`;
    const c = await tx.surgeryCase.findFirst({ where: { id: caseId, clinicId: ctx.clinicId, deletedAt: null } });
    if (!c) throw new Error("Case not found");
    const { data, result } = fn(c);
    const updated = await tx.surgeryCase.update({ where: { id: c.id }, data });
    return { result, before: c, after: updated };
  });
  const changed: Record<string, unknown> = Object.fromEntries(
    (["status", "consentSignedAt", "consentLanguage"] as const)
      .filter((k) => String(before[k]) !== String(after[k]))
      .map((k) => [k, [before[k], after[k]]]),
  );
  if (JSON.stringify(before.checklist) !== JSON.stringify(after.checklist)) changed.checklist = "(json changed)";
  if (JSON.stringify(before.complications) !== JSON.stringify(after.complications)) changed.complications = "(json changed)";
  await writeAudit(ctx, "UPDATE", "SurgeryCase", caseId, before.patientId, Object.keys(changed).length ? changed : null);
  return result;
}

function revalidateCase(caseId: string, patientId?: string) {
  revalidatePath("/surgeries");
  revalidatePath(`/surgeries/${caseId}`);
  revalidatePath("/today");
  if (patientId) revalidatePath(`/patients/${patientId}`);
}

/** Create or re-date the standard follow-up schedule from the surgery date (keeps ones already seen). */
async function syncFollowUps(ctx: Ctx, caseId: string, patientId: string, surgeryDate: Date) {
  const d = db(ctx);
  const existing = await d.followUp.findMany({ where: { surgeryCaseId: caseId } });
  for (const f of FOLLOW_UP_SCHEDULE) {
    const dueOn = addDays(surgeryDate, f.days);
    const cur = existing.find((e) => e.kind === f.kind);
    if (!cur) await d.followUp.create({ data: { ...stamp(ctx), surgeryCaseId: caseId, patientId, kind: f.kind, dueOn } });
    else if (cur.status === "DUE" && cur.dueOn.getTime() !== dueOn.getTime()) await d.followUp.update({ where: { id: cur.id }, data: { dueOn } });
  }
}

/** Move a case on the board. Scheduling needs a date; marking done records the surgery date and creates follow-ups. */
export async function moveCase(caseId: string, input: z.input<typeof moveSchema>) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const v = moveSchema.parse(input);
    const d = db(ctx);
    const c = await d.surgeryCase.findFirstOrThrow({ where: { id: id.parse(caseId) } });
    const data: Record<string, unknown> = { status: v.status, statusChangedAt: new Date() };

    if (v.status === "SCHEDULED") {
      const planned = v.date ? toDate(v.date) : c.plannedDate;
      if (!planned) throw new Error("Pick the surgery date to schedule this case");
      data.plannedDate = planned;
    }
    if (v.status === "DONE" || v.status === "FOLLOW_UP") {
      const actual = v.date ? toDate(v.date) : c.actualDate ?? c.plannedDate ?? istDay();
      if (actual > addDays(istDay(), 1)) throw new Error("Surgery date can’t be in the future");
      data.actualDate = actual;
      await syncFollowUps(ctx, c.id, c.patientId, actual);
    }
    await d.surgeryCase.update({ where: { id: c.id }, data });
    revalidateCase(c.id, c.patientId);
    return { previous: c.status as SurgeryStatus };
  });
}

export async function updateCaseDetails(caseId: string, input: DetailsInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const v = detailsSchema.parse(input);
    const d = db(ctx);
    const c = await d.surgeryCase.update({
      where: { id: id.parse(caseId) },
      data: {
        procedureName: v.procedureName, side: v.side, hospital: v.hospital,
        plannedDate: v.plannedDate ? toDate(v.plannedDate) : null,
        actualDate: v.actualDate ? toDate(v.actualDate) : null,
        estimateInr: v.estimateInr, indication: v.indication, notes: v.notes,
      },
    });
    if (c.actualDate && (c.status === "DONE" || c.status === "FOLLOW_UP")) await syncFollowUps(ctx, c.id, c.patientId, c.actualDate);
    revalidateCase(c.id, c.patientId);
    return null;
  });
}

/** Tick a checklist item. The first completed item moves an Advised case to Pre-op automatically. */
export async function updateChecklistItem(caseId: string, input: z.input<typeof checklistUpdateSchema>) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const v = checklistUpdateSchema.parse(input);
    const cid = id.parse(caseId);
    const progress = await withCaseLock(ctx, cid, (c) => {
      const items = ((c.checklist as ChecklistItem[]) ?? []).map((i) =>
        i.key === v.key ? { ...i, status: v.status, note: v.note ?? i.note, updatedAt: new Date().toISOString(), updatedBy: ctx.userId } : i,
      );
      const progress = checklistProgress(items);
      return {
        result: progress,
        data: {
          checklist: items,
          ...(c.status === "ADVISED" && progress.done > 0 ? { status: "PRE_OP" as const, statusChangedAt: new Date() } : {}),
          ...(v.key === "consent_procedure" ? { consentSignedAt: v.status === "DONE" ? c.consentSignedAt ?? new Date() : null } : {}),
        },
      };
    });
    revalidateCase(cid);
    return progress;
  });
}

export async function setConsent(caseId: string, input: { language: "en" | "hi"; signed?: boolean }) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const v = z.object({ language: z.enum(["en", "hi"]), signed: z.boolean().optional() }).parse(input);
    const cid = id.parse(caseId);
    await withCaseLock(ctx, cid, (c) => {
      const items = ((c.checklist as ChecklistItem[]) ?? []).map((i) =>
        i.key === "consent_procedure" && v.signed !== undefined
          ? { ...i, status: (v.signed ? "DONE" : "PENDING") as ChecklistItem["status"], updatedAt: new Date().toISOString(), updatedBy: ctx.userId }
          : i,
      );
      return {
        result: null,
        data: {
          consentLanguage: v.language,
          ...(v.signed !== undefined ? { consentSignedAt: v.signed ? new Date() : null, checklist: items } : {}),
        },
      };
    });
    revalidateCase(cid);
    return null;
  });
}

export async function sendConsentWhatsApp(caseId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const d = db(ctx);
    const c = await d.surgeryCase.findFirstOrThrow({ where: { id: id.parse(caseId) }, include: { patient: true } });
    if (!c.patient.consentWhatsApp) throw new Error("Patient has not consented to WhatsApp messages");
    const { pdf, lang } = await buildConsentPdf(ctx, c.id);
    const key = newKey(ctx.clinicId, "documents", "pdf");
    await storage.put(key, pdf, "application/pdf");
    const params = [c.patient.name.split(" ")[0], c.procedureName];
    const res = await whatsapp.sendDocument({
      to: `91${c.patient.mobile}`, template: "consent_form", language: lang, params,
      document: { url: storage.signedUrl(key, 86_400), filename: `Consent-${c.patient.uhid}.pdf` },
    });
    await d.outboundMessage.create({
      data: {
        ...stamp(ctx), patientId: c.patientId, template: "consent_form", toMasked: maskMobile(c.patient.mobile),
        body: WA_BODY.consent_form(lang, params), documentKey: key, entity: "SurgeryCase", entityId: c.id,
        status: res.status, providerId: res.providerId, error: res.error,
      },
    });
    await writeAudit(ctx, "SHARE", "Consent", c.id, c.patientId, { channel: "whatsapp" });
    revalidateCase(c.id);
    return { sentTo: maskMobile(c.patient.mobile) };
  });
}

// ── Op note ──────────────────────────────────────────────────

export async function saveOpNote(caseId: string, input: OpNoteInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const v = opNoteSchema.parse(input);
    const d = db(ctx);
    const c = await d.surgeryCase.findFirstOrThrow({ where: { id: id.parse(caseId) }, include: { opNote: true } });
    if (c.opNote?.signedAt) throw new Error("Op note is signed. Amend it to make changes.");
    const tmpl = opNoteTemplateFor(PROCEDURE_BY_CODE[c.procedureCode]?.opNoteTemplate ?? "arthroscopy");
    const data = {
      answers: v.answers as object, steps: v.steps, findings: v.findings || null,
      complications: v.complications || null, postOpPlan: v.postOpPlan || null,
    };
    if (c.opNote) await d.opNote.update({ where: { id: c.opNote.id }, data });
    else await d.opNote.create({ data: { ...stamp(ctx), surgeryCaseId: c.id, templateId: tmpl.id, templateVersion: tmpl.version, ...data } });
    return { savedAt: new Date().toISOString() };
  });
}

export async function signOpNote(caseId: string, sign: boolean) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR"]);
    const d = db(ctx);
    const note = await d.opNote.findFirstOrThrow({ where: { surgeryCaseId: id.parse(caseId) } });
    await d.opNote.update({ where: { id: note.id }, data: { signedAt: sign ? new Date() : null } });
    revalidateCase(caseId);
    return null;
  });
}

// ── Implants ─────────────────────────────────────────────────

export async function addImplant(caseId: string, input: ImplantInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const v = implantSchema.parse(input);
    if (v.sticker && !verifyReceipt(ctx.clinicId, v.sticker.file, v.sticker.receipt, "implants")) {
      throw new Error("Sticker photo upload expired. Add it again.");
    }
    const d = db(ctx);
    const c = await d.surgeryCase.findFirstOrThrow({ where: { id: id.parse(caseId) }, select: { id: true, patientId: true } });
    const imp = await d.implant.create({
      data: {
        ...stamp(ctx), surgeryCaseId: c.id, component: v.component, brand: v.brand, model: v.model, size: v.size,
        lotNumber: v.lotNumber, serialNumber: v.serialNumber, stickerPhotoKey: v.sticker?.file.key,
      },
    });
    revalidateCase(c.id);
    return { implantId: imp.id };
  });
}

export async function removeImplant(implantId: string, undo = false) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    if (undo) await restore(ctx, "implant", id.parse(implantId));
    else await softDelete(ctx, "implant", id.parse(implantId));
    return null;
  });
}

// ── Follow-ups ───────────────────────────────────────────────

export async function setFollowUpStatus(followUpId: string, status: "DUE" | "DONE" | "MISSED") {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const s = z.enum(["DUE", "DONE", "MISSED"]).parse(status);
    const d = db(ctx);
    const f = await d.followUp.update({ where: { id: id.parse(followUpId) }, data: { status: s } });
    const c = await d.surgeryCase.findFirstOrThrow({ where: { id: f.surgeryCaseId }, select: { id: true, status: true, patientId: true } });
    // The first follow-up seen moves a "Done" case into "Follow-up".
    if (s === "DONE" && c.status === "DONE") await d.surgeryCase.update({ where: { id: c.id }, data: { status: "FOLLOW_UP", statusChangedAt: new Date() } });
    revalidateCase(c.id, c.patientId);
    return null;
  });
}

export async function sendFollowUpReminder(followUpId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const d = db(ctx);
    const f = await d.followUp.findFirstOrThrow({ where: { id: id.parse(followUpId) }, include: { patient: true } });
    if (!f.patient.consentWhatsApp) throw new Error("Patient has not consented to WhatsApp messages. Call instead.");
    const clinic = await d.clinic.findFirstOrThrow({ select: { name: true } });
    const res = await deliverFollowUpReminder(ctx, f, clinic.name);
    if (res.status !== "SENT") throw new Error(`WhatsApp did not accept the message${res.error ? `: ${res.error}` : ""}. Try again or call.`);
    await d.followUp.update({ where: { id: f.id }, data: { status: f.status === "DUE" ? "REMINDED" : f.status, reminderSentAt: new Date() } });
    revalidateCase(f.surgeryCaseId);
    return { sentTo: maskMobile(f.patient.mobile) };
  });
}

// ── Complications (P1) ───────────────────────────────────────

/** Record a post-operative complication on the case (doctors and assistants). */
export async function addComplication(caseId: string, input: ComplicationInput) {
  return run(async () => {
    const { ctx, user } = await requireActionUser(ROLES);
    const v = complicationInputSchema.parse(input);
    const cid = id.parse(caseId);
    const entry = await withCaseLock(ctx, cid, (c) => {
      if (c.actualDate && v.on < c.actualDate.toISOString().slice(0, 10)) throw new Error("The date is before the operation");
      const list = (Array.isArray(c.complications) ? c.complications : []) as Complication[];
      const e: Complication = { id: crypto.randomUUID().slice(0, 12), ...v, by: user.name.slice(0, 60), at: new Date().toISOString() };
      return { data: { complications: [...list, e] as unknown as Prisma.InputJsonValue }, result: e };
    });
    revalidateCase(cid);
    revalidatePath("/dashboard");
    return entry;
  });
}

/** Remove (soft) or restore a complication entry; restore is the undo. */
export async function setComplicationRemoved(caseId: string, complicationId: string, removed: boolean) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const cid = id.parse(caseId);
    const target = z.string().min(4).max(40).parse(complicationId);
    await withCaseLock(ctx, cid, (c) => {
      const list = (Array.isArray(c.complications) ? c.complications : []) as Complication[];
      if (!list.some((x) => x.id === target)) throw new Error("Not found");
      const next = list.map((x) => (x.id === target ? { ...x, removedAt: removed ? new Date().toISOString() : undefined } : x));
      return { data: { complications: next as unknown as Prisma.InputJsonValue }, result: null };
    });
    revalidateCase(cid);
    revalidatePath("/dashboard");
    return null;
  });
}
