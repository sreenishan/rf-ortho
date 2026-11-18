import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { formatDay } from "@/lib/dates";
import { TEMPLATES, REGION_LABEL } from "@/clinical/templates";
import { summarizeAnswers } from "@/clinical/summary";
import { formatClassification } from "@/clinical/fractures";
import { opNoteTemplateFor } from "@/clinical/op-notes";
import type { RxItem } from "@/clinical/types";
import {
  buildOpConsultBundle, buildOpNoteBundle, buildPrescriptionBundle, validateBundle, DOC_TYPES,
  type Bundle, type Common, type DiagnosisIn, type PrescriptionIn,
} from "@/adapters/abdm/fhir";
import type { CareContext } from "@/adapters/abdm/hip";

/**
 * Maps signed clinical records to ABDM care contexts and FHIR bundles.
 * Only signed documents are shareable: drafts can still change and must never leave the clinic.
 */
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export type ShareableRecord = CareContext & { sourceId: string; date: Date };

export async function careContextsFor(ctx: Ctx, patientId: string): Promise<ShareableRecord[]> {
  const d = db(ctx);
  const [encounters, cases, doctors] = await Promise.all([
    d.encounter.findMany({
      where: { patientId, status: "SIGNED" },
      select: { id: true, date: true, doctorId: true, region: true, prescription: { select: { id: true, items: true } } },
      orderBy: { date: "desc" },
    }),
    d.surgeryCase.findMany({
      where: { patientId, opNote: { is: { signedAt: { not: null }, deletedAt: null } } },
      select: { id: true, procedureName: true, actualDate: true, plannedDate: true, surgeonId: true, opNote: { select: { id: true, signedAt: true } } },
    }),
    d.user.findMany({ where: { role: "DOCTOR", deletedAt: undefined }, select: { id: true, name: true } }),
  ]);
  const doc = new Map(doctors.map((u) => [u.id, u.name]));
  const out: ShareableRecord[] = [];
  for (const e of encounters) {
    const who = doc.get(e.doctorId) ?? "Doctor";
    const region = e.region ? ` · ${REGION_LABEL[e.region]}` : "";
    out.push({ referenceNumber: `enc_${e.id}`, kind: "opConsult", hiType: DOC_TYPES.opConsult.hiType, display: `OP consult${region} · ${formatDay(e.date)} · ${who}`, sourceId: e.id, date: e.date });
    if (e.prescription && (e.prescription.items as unknown[]).length) {
      out.push({ referenceNumber: `rx_${e.prescription.id}`, kind: "prescription", hiType: DOC_TYPES.prescription.hiType, display: `Prescription · ${formatDay(e.date)} · ${who}`, sourceId: e.id, date: e.date });
    }
  }
  for (const c of cases) {
    const date = c.actualDate ?? c.opNote!.signedAt!;
    out.push({ referenceNumber: `op_${c.opNote!.id}`, kind: "opNote", hiType: DOC_TYPES.opNote.hiType, display: `Op note · ${c.procedureName} · ${formatDay(date)}`, sourceId: c.id, date });
  }
  return out;
}

async function common(ctx: Ctx, patientId: string, doctorId: string, generatedAt: string): Promise<Common> {
  const d = db(ctx);
  const [p, u, c] = await Promise.all([
    d.patient.findFirstOrThrow({ where: { id: patientId } }),
    d.user.findFirstOrThrow({ where: { id: doctorId, deletedAt: undefined } }),
    d.clinic.findFirstOrThrow({}),
  ]);
  return {
    generatedAt,
    patient: { id: p.id, clinicId: p.clinicId, uhid: p.uhid, name: p.name, sex: p.sex, dob: p.dob ? ymd(p.dob) : null, abhaNumber: p.abhaNumber, abhaAddress: p.abhaAddress },
    practitioner: { id: u.id, name: u.name, registrationNo: u.registrationNo, hprId: u.hprId, qualifications: u.qualifications },
    organization: { id: c.id, name: c.name, hfrId: c.hfrId, phone: c.phone, address: c.address },
  };
}

const toDiagnoses = (rows: { id: string; icd10Code: string; icd10Label: string; side: DiagnosisIn["side"]; classificationSystem: string | null; classificationCode: string | null; isPrimary: boolean }[]): DiagnosisIn[] =>
  rows.map((x) => ({ id: x.id, icd10Code: x.icd10Code, icd10Label: x.icd10Label, side: x.side, isPrimary: x.isPrimary, classification: formatClassification(x.classificationSystem, x.classificationCode) || null }));

const toPrescription = (rx: { id: string; items: unknown; investigations: unknown; advice: string | null; followUpOn: Date | null }): PrescriptionIn => ({
  id: rx.id,
  items: (rx.items ?? []) as RxItem[],
  investigations: (rx.investigations ?? []) as { name: string; note?: string }[],
  advice: rx.advice,
  followUpOn: rx.followUpOn ? ymd(rx.followUpOn) : null,
});

/** Build (and validate) the bundle for one care context. Throws if the record isn't shareable. */
export async function bundleFor(ctx: Ctx, patientId: string, record: Pick<ShareableRecord, "kind" | "sourceId">, generatedAt = new Date().toISOString()): Promise<Bundle> {
  const d = db(ctx);
  let bundle: Bundle;
  if (record.kind === "opNote") {
    const c = await d.surgeryCase.findFirstOrThrow({
      where: { id: record.sourceId, patientId },
      include: { opNote: true, implants: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } } },
    });
    const n = c.opNote;
    if (!n?.signedAt || n.deletedAt) throw new Error("Only signed op notes can be shared");
    const tmpl = opNoteTemplateFor(n.templateId);
    const answers = (n.answers ?? {}) as Record<string, unknown>;
    const fields = tmpl.fields.flatMap((f) => {
      const v = answers[f.id];
      if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) return [];
      return [{ label: f.label, value: Array.isArray(v) ? v.join(", ") : String(v) }];
    });
    bundle = buildOpNoteBundle({
      ...(await common(ctx, patientId, c.surgeonId, generatedAt)),
      caseId: c.id, opNoteId: n.id, version: n.updatedAt.toISOString(),
      date: c.actualDate ? ymd(c.actualDate) : n.signedAt.toISOString(),
      procedureName: c.procedureName, side: c.side, hospital: c.hospital, indication: c.indication,
      fields, findings: n.findings, steps: n.steps ?? tmpl.steps, complications: n.complications, postOpPlan: n.postOpPlan,
      implants: c.implants.map((i) => ({ id: i.id, component: i.component, brand: i.brand, model: i.model, size: i.size, lotNumber: i.lotNumber, serialNumber: i.serialNumber })),
    });
  } else {
    const e = await d.encounter.findFirstOrThrow({
      where: { id: record.sourceId, patientId },
      include: { diagnoses: { where: { deletedAt: null }, orderBy: { isPrimary: "desc" } }, prescription: true },
    });
    if (e.status !== "SIGNED") throw new Error("Only signed visits can be shared");
    const base = await common(ctx, patientId, e.doctorId, generatedAt);
    const diagnoses = toDiagnoses(e.diagnoses);
    const rx = e.prescription && !e.prescription.deletedAt ? toPrescription(e.prescription) : null;
    const version = e.updatedAt.toISOString();
    if (record.kind === "prescription") {
      if (!rx || !rx.items.length) throw new Error("This visit has no prescription");
      bundle = buildPrescriptionBundle({ ...base, encounterId: e.id, date: e.date.toISOString(), version, diagnoses, prescription: rx });
    } else {
      const tmpl = TEMPLATES[e.templateId];
      bundle = buildOpConsultBundle({
        ...base, encounterId: e.id, date: e.date.toISOString(), version,
        chiefComplaint: e.chiefComplaint, regionLabel: e.region ? REGION_LABEL[e.region] : null, side: e.side,
        findings: tmpl ? summarizeAnswers(tmpl, (e.answers ?? {}) as Record<string, unknown>) : [],
        notes: e.notes, diagnoses, prescription: rx,
      });
    }
  }
  const errors = validateBundle(bundle);
  if (errors.length) throw new Error(`FHIR bundle failed validation: ${errors[0]}`);
  return bundle;
}
