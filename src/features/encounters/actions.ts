"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, stamp, writeAudit, type Ctx } from "@/lib/scoped-db";
import { addDays, istDay } from "@/lib/dates";
import { can } from "@/lib/rbac";
import { TEMPLATE_BY_REGION } from "@/clinical/templates";
import { defaultChecklist, PROCEDURE_BY_CODE } from "@/clinical/procedures";
import { PROTOCOL_BY_ID } from "@/clinical/exercises";
import { storage, newKey } from "@/adapters/storage";
import { maskMobile, whatsapp, WA_BODY } from "@/adapters/whatsapp";
import { adviseSurgerySchema, consultDraftSchema, type AdviseSurgeryInput, type ConsultDraft } from "./schema";
import { buildPrescriptionPdf } from "./documents";

const id = z.string().cuid();

/**
 * One diagnosis row per (visit, ICD code). The id is derived from both, so two devices autosaving the same consult at
 * once can't insert the code twice: the second insert hits the primary key and becomes an update.
 * Hashed so the code itself never appears in ids (audit rows, logs).
 */
const diagnosisId = (encounterId: string, code: string) =>
  `dx${createHash("sha256").update(`${encounterId}:${code}`).digest("hex").slice(0, 23)}`;
const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "P2002";

async function editableEncounter(ctx: Ctx, encounterId: string) {
  const enc = await db(ctx).encounter.findFirst({ where: { id: id.parse(encounterId) } });
  if (!enc) throw new Error("Visit not found");
  if (enc.status === "SIGNED") throw new Error("This visit is signed. Amend it to make changes.");
  return enc;
}

/**
 * Autosave the whole consult. Diagnoses are diffed by ICD code (soft-deleting removed ones),
 * the prescription is upserted, and newly used drug sets get their usage count bumped (favourites rise to the top).
 */
export async function saveConsult(encounterId: string, draft: ConsultDraft) {
  return run(async () => {
    const { ctx, user } = await requireActionUser(["DOCTOR", "ASSISTANT"]);
    if (!can.editEncounterDraft(user.role)) throw new Error("Not allowed");
    const v = consultDraftSchema.parse(draft);
    const enc = await editableEncounter(ctx, encounterId);
    const d = db(ctx);
    const tmpl = TEMPLATE_BY_REGION[v.region];

    await d.encounter.update({
      where: { id: enc.id },
      data: {
        region: v.region,
        side: v.side,
        chiefComplaint: v.chiefComplaint || null,
        templateId: tmpl.id,
        templateVersion: tmpl.version,
        answers: v.answers as object,
        bodyMarks: v.bodyMarks,
        notes: v.notes || null,
      },
    });

    // Diagnoses: diff by code
    const existing = await d.diagnosis.findMany({ where: { encounterId: enc.id } });
    const byCode = new Map(existing.map((x) => [x.icd10Code, x]));
    const wanted = new Set(v.diagnoses.map((x) => x.icd10Code));
    for (const x of existing) {
      if (!wanted.has(x.icd10Code)) await d.diagnosis.update({ where: { id: x.id }, data: { deletedAt: new Date() } });
    }
    for (const x of v.diagnoses) {
      const cur = byCode.get(x.icd10Code);
      const data = {
        icd10Label: x.icd10Label, side: x.side, isPrimary: x.isPrimary,
        classificationSystem: x.classificationSystem, classificationCode: x.classificationCode,
      };
      if (!cur) {
        const dxId = diagnosisId(enc.id, x.icd10Code);
        try {
          // Also revives the row if this code was removed earlier in the visit.
          await d.diagnosis.upsert({
            where: { id: dxId },
            create: { id: dxId, ...stamp(ctx), encounterId: enc.id, icd10Code: x.icd10Code, ...data },
            update: { ...data, deletedAt: null },
          });
        } catch (e) {
          if (!isUniqueViolation(e)) throw e;
          await d.diagnosis.update({ where: { id: dxId }, data: { ...data, deletedAt: null } });
        }
      } else if (
        cur.icd10Label !== x.icd10Label || cur.side !== x.side || cur.isPrimary !== x.isPrimary ||
        cur.classificationSystem !== x.classificationSystem || cur.classificationCode !== x.classificationCode
      ) {
        await d.diagnosis.update({ where: { id: cur.id }, data });
      }
    }

    // Prescription
    const followUpOn = v.rx.followUpDays ? addDays(istDay(enc.date), v.rx.followUpDays) : null;
    const prev = await d.prescription.findFirst({ where: { encounterId: enc.id }, select: { id: true, drugSetIds: true } });
    const rxData = {
      items: v.rx.items,
      investigations: v.rx.investigations,
      advice: v.rx.advice || null,
      followUpOn,
      drugSetIds: v.rx.drugSetIds,
      // Pin the protocol version, so a later content change doesn't silently alter what this patient was given.
      handouts: v.rx.handouts.map((h) => ({ ...h, version: PROTOCOL_BY_ID[h.protocolId].version })),
    };
    if (prev) await d.prescription.update({ where: { id: prev.id }, data: rxData });
    else await d.prescription.create({ data: { ...stamp(ctx), encounterId: enc.id, ...rxData } });

    const newlyUsed = v.rx.drugSetIds.filter((s) => !(prev?.drugSetIds ?? []).includes(s));
    if (newlyUsed.length) {
      await d.drugSet.updateMany({ where: { id: { in: newlyUsed } }, data: { usageCount: { increment: 1 } } });
    }
    return { savedAt: new Date().toISOString() };
  });
}

/** Sign the visit (doctor only). Marks the token seen and returns the next waiting token for this doctor. */
export async function signConsult(encounterId: string) {
  return run(async () => {
    const { ctx, user } = await requireActionUser(["DOCTOR"]);
    const enc = await editableEncounter(ctx, encounterId);
    const d = db(ctx);
    const dxCount = await d.diagnosis.count({ where: { encounterId: enc.id } });
    if (!dxCount) throw new Error("Add at least one diagnosis before signing");
    await d.encounter.update({ where: { id: enc.id }, data: { status: "SIGNED", signedAt: new Date() } });
    if (enc.appointmentId) {
      await d.appointment.update({ where: { id: enc.appointmentId }, data: { status: "DONE", completedAt: new Date() } });
    }
    const next = await d.appointment.findFirst({
      where: { doctorId: user.id, date: istDay(), status: "WAITING" },
      orderBy: { tokenNo: "asc" },
      select: { id: true, tokenNo: true, patient: { select: { name: true } } },
    });
    revalidatePath("/today");
    revalidatePath(`/patients/${enc.patientId}`);
    return { next: next ? { appointmentId: next.id, tokenNo: next.tokenNo, name: next.patient.name } : null };
  });
}

/** Re-open a signed visit for correction. The amendment is audited. */
export async function amendConsult(encounterId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR"]);
    await db(ctx).encounter.update({ where: { id: id.parse(encounterId) }, data: { status: "DRAFT", signedAt: null } });
    return null;
  });
}

/** One-tap "Advise surgery": creates a surgery case at ADVISED with the procedure's default checklist. */
export async function adviseSurgery(encounterId: string, input: AdviseSurgeryInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR"]);
    const v = adviseSurgerySchema.parse(input);
    const d = db(ctx);
    const enc = await d.encounter.findFirstOrThrow({ where: { id: id.parse(encounterId) } });
    const primary = await d.diagnosis.findFirst({ where: { encounterId: enc.id }, orderBy: { isPrimary: "desc" } });
    const proc = PROCEDURE_BY_CODE[v.procedureCode];
    const sCase = await d.surgeryCase.create({
      data: {
        ...stamp(ctx),
        patientId: enc.patientId,
        surgeonId: enc.doctorId,
        advisedEncounterId: enc.id,
        procedureCode: v.procedureCode,
        procedureName: proc?.name ?? v.procedureName,
        side: v.side,
        indication: v.indication || primary?.icd10Label || null,
        hospital: v.hospital,
        plannedDate: v.plannedDate ? new Date(`${v.plannedDate}T00:00:00Z`) : null,
        estimateInr: v.estimateInr,
        status: "ADVISED",
        checklist: defaultChecklist(v.procedureCode),
      },
    });
    revalidatePath("/surgeries");
    revalidatePath("/today");
    return { caseId: sCase.id };
  });
}

/** Generate the prescription PDF, store it, and send it on WhatsApp (respecting the patient's consent). */
export async function sendPrescriptionWhatsApp(encounterId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR", "ASSISTANT"]);
    const encId = id.parse(encounterId);
    const d = db(ctx);
    const enc = await d.encounter.findFirstOrThrow({ where: { id: encId }, select: { id: true, patientId: true } });
    const p = await d.patient.findFirstOrThrow({ where: { id: enc.patientId }, select: { consentWhatsApp: true } });
    if (!p.consentWhatsApp) throw new Error("Patient has not consented to WhatsApp messages. Print instead.");

    const { pdf, filename, patient, doctor, letterhead, lang } = await buildPrescriptionPdf(ctx, encId);
    const key = newKey(ctx.clinicId, "documents", "pdf");
    await storage.put(key, pdf, "application/pdf");

    const params = [patient.name.split(" ")[0], doctor.name, letterhead.clinicName];
    const res = await whatsapp.sendDocument({
      to: `91${patient.mobile}`,
      template: "prescription",
      language: lang,
      params,
      document: { url: storage.signedUrl(key, 60 * 60 * 24), filename },
    });
    await d.outboundMessage.create({
      data: {
        ...stamp(ctx),
        patientId: patient.id,
        template: "prescription",
        toMasked: maskMobile(patient.mobile),
        body: WA_BODY.prescription(lang, params),
        documentKey: key,
        entity: "Encounter",
        entityId: encId,
        status: res.status,
        providerId: res.providerId,
        error: res.error,
      },
    });
    if (res.status === "FAILED") throw new Error(res.error ?? "WhatsApp send failed");
    await d.prescription.updateMany({ where: { encounterId: encId }, data: { sharedAt: new Date() } });
    await writeAudit(ctx, "SHARE", "Prescription", encId, patient.id, { channel: "whatsapp" });
    return { sentTo: maskMobile(patient.mobile) };
  });
}
