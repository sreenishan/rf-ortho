import { createHash } from "node:crypto";
import type { Finding } from "@/clinical/summary";
import type { RxItem } from "@/clinical/types";

/**
 * ABDM M2 — FHIR R4 document bundles, mapped from our relational rows only at the boundary.
 * Profiles follow the NRCeS ABDM implementation guide (OPConsultRecord, PrescriptionRecord). The op note has no
 * ABDM record type, so it is a plain document bundle shared under the HealthDocumentRecord HI type.
 *
 * Builders are pure: same input → byte-identical bundle (deterministic UUIDs), which keeps them testable and lets
 * a care context be re-sent without creating a new document. Free text stays as text: we only emit codes we are
 * sure of (ICD-10 from the picker, SNOMED for document/section types).
 */

// ── Minimal R4 typing (enough to keep builders honest; validation lives in validate.ts) ──
export type Coding = { system?: string; code?: string; display?: string };
export type CodeableConcept = { coding?: Coding[]; text?: string };
export type Reference = { reference: string; display?: string };
export type Resource = { resourceType: string; id: string; meta?: { profile?: string[]; lastUpdated?: string } } & Record<string, unknown>;
export type BundleEntry = { fullUrl: string; resource: Resource };
export type Bundle = {
  resourceType: "Bundle";
  id: string;
  meta: { lastUpdated: string; profile: string[]; security?: Coding[] };
  identifier: { system: string; value: string };
  type: "document";
  timestamp: string;
  entry: BundleEntry[];
};

// ── Inputs ──
export type PatientIn = {
  id: string;
  clinicId: string;
  uhid: string;
  name: string;
  sex: "MALE" | "FEMALE" | "OTHER";
  dob: string | null; // YYYY-MM-DD
  abhaNumber: string | null;
  abhaAddress: string | null;
};
export type PractitionerIn = { id: string; name: string; registrationNo: string | null; hprId: string | null; qualifications: string | null };
export type OrganizationIn = { id: string; name: string; hfrId: string | null; phone: string | null; address: string };
export type SideIn = "LEFT" | "RIGHT" | "BILATERAL" | "NOT_APPLICABLE" | null;
export type DiagnosisIn = {
  id: string;
  icd10Code: string;
  icd10Label: string;
  side: SideIn;
  classification: string | null; // already formatted, e.g. "Schatzker II"
  isPrimary: boolean;
};
export type PrescriptionIn = {
  id: string;
  items: RxItem[];
  investigations: { name: string; note?: string }[];
  advice: string | null;
  followUpOn: string | null; // YYYY-MM-DD
};
export type Common = { patient: PatientIn; practitioner: PractitionerIn; organization: OrganizationIn; generatedAt: string };

export type OpConsultIn = Common & {
  encounterId: string;
  date: string; // ISO
  version: string; // updatedAt ISO; a new version is a new document
  chiefComplaint: string | null;
  regionLabel: string | null;
  side: SideIn;
  findings: Finding[];
  notes: string | null;
  diagnoses: DiagnosisIn[];
  prescription: PrescriptionIn | null;
};

export type PrescriptionDocIn = Common & {
  encounterId: string;
  date: string;
  version: string;
  diagnoses: DiagnosisIn[];
  prescription: PrescriptionIn;
};

export type OpNoteIn = Common & {
  caseId: string;
  opNoteId: string;
  date: string; // surgery date (YYYY-MM-DD) or signedAt
  version: string;
  procedureName: string;
  side: SideIn;
  hospital: string;
  indication: string | null;
  fields: Finding[];
  findings: string | null;
  steps: string | null;
  complications: string | null;
  postOpPlan: string | null;
  implants: { id: string; component: string | null; brand: string; model: string; size: string; lotNumber: string; serialNumber: string | null }[];
};

// ── Constants ──
const SNOMED = "http://snomed.info/sct";
const ICD10 = "http://hl7.org/fhir/sid/icd-10";
const NRCES = "https://nrces.in/ndhm/fhir/r4/StructureDefinition";
export const SYSTEMS = {
  abhaNumber: "https://healthid.abdm.gov.in",
  abhaAddress: "https://healthid.abdm.gov.in/address",
  hpr: "https://doctor.ndhm.gov.in",
  hfr: "https://facility.ndhm.gov.in",
  uhid: (clinicId: string) => `urn:rfo:clinic:${clinicId}:uhid`,
  bundle: "urn:rfo:fhir-bundle",
};

export const DOC_TYPES = {
  opConsult: { code: "371530004", display: "Clinical consultation report", profile: "OPConsultRecord", hiType: "OPConsultation" },
  prescription: { code: "440545006", display: "Prescription record", profile: "PrescriptionRecord", hiType: "Prescription" },
  opNote: { code: "371526002", display: "Operative procedure report", profile: null, hiType: "HealthDocumentRecord" },
} as const;
export type DocKind = keyof typeof DOC_TYPES;

const SECTION = {
  chiefComplaints: { code: "422843007", display: "Chief complaint section" },
  examination: { code: "425044008", display: "Physical exam section" },
  diagnosis: { code: "439401001", display: "Diagnosis" },
  medications: { code: "721912009", display: "Medication summary document" },
  investigationAdvice: { code: "721963009", display: "Order document" },
  followUp: { code: "736271009", display: "Outpatient care plan" },
  procedure: { code: "371525003", display: "Clinical procedure report" },
};

// ── Helpers ──
/** RFC 4122 v5-style UUID from a stable key, so the same record always maps to the same resource id. */
export function stableUuid(key: string) {
  const h = createHash("sha1").update(`rf-ortho:${key}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

const urn = (id: string) => `urn:uuid:${id}`;
const ref = (r: Resource, display?: string): Reference => ({ reference: urn(r.id), ...(display ? { display } : {}) });
const profile = (name: string) => ({ profile: [`${NRCES}/${name}`] });
const text = (s: string): CodeableConcept => ({ text: s });
const SIDE_TEXT: Record<string, string> = { LEFT: "Left", RIGHT: "Right", BILATERAL: "Bilateral" };
const sideText = (s: SideIn) => (s ? SIDE_TEXT[s] ?? null : null);
const nonEmpty = <T>(xs: (T | null | undefined | false)[]) => xs.filter(Boolean) as T[];

/** Collects resources, de-duplicated by id, in insertion order. */
class Entries {
  private map = new Map<string, Resource>();
  add<R extends Resource>(r: R): R {
    if (!this.map.has(r.id)) this.map.set(r.id, r);
    return r;
  }
  list(): BundleEntry[] {
    return [...this.map.values()].map((resource) => ({ fullUrl: urn(resource.id), resource }));
  }
}

// ── Shared resources ──
export function patientResource(p: PatientIn): Resource {
  return {
    resourceType: "Patient",
    id: stableUuid(`patient:${p.id}`),
    meta: profile("Patient"),
    identifier: nonEmpty([
      {
        type: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/v2-0203", code: "MR", display: "Medical record number" }] },
        system: SYSTEMS.uhid(p.clinicId),
        value: p.uhid,
      },
      p.abhaNumber && { system: SYSTEMS.abhaNumber, value: p.abhaNumber },
      p.abhaAddress && { system: SYSTEMS.abhaAddress, value: p.abhaAddress },
    ]),
    name: [{ text: p.name }],
    gender: p.sex === "MALE" ? "male" : p.sex === "FEMALE" ? "female" : "other",
    ...(p.dob ? { birthDate: p.dob } : {}),
    // Mobile and address are deliberately left out: the HIU only needs identity, not contact details.
  };
}

export function practitionerResource(d: PractitionerIn): Resource {
  return {
    resourceType: "Practitioner",
    id: stableUuid(`practitioner:${d.id}`),
    meta: profile("Practitioner"),
    identifier: nonEmpty([
      d.hprId && { system: SYSTEMS.hpr, value: d.hprId },
      d.registrationNo && { type: text("Medical council registration"), value: d.registrationNo },
    ]),
    name: [{ text: d.name }],
    ...(d.qualifications ? { qualification: [{ code: text(d.qualifications) }] } : {}),
  };
}

export function organizationResource(o: OrganizationIn): Resource {
  return {
    resourceType: "Organization",
    id: stableUuid(`organization:${o.id}`),
    meta: profile("Organization"),
    identifier: o.hfrId ? [{ system: SYSTEMS.hfr, value: o.hfrId }] : [],
    name: o.name,
    ...(o.phone ? { telecom: [{ system: "phone", value: o.phone, use: "work" }] } : {}),
    address: [{ text: o.address, country: "IN" }],
  };
}

function conditionResource(dx: DiagnosisIn, subject: Resource, recordedDate: string): Resource {
  const side = sideText(dx.side);
  return {
    resourceType: "Condition",
    id: stableUuid(`diagnosis:${dx.id}`),
    meta: profile("Condition"),
    clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active", display: "Active" }] },
    category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-category", code: "encounter-diagnosis", display: "Encounter Diagnosis" }] }],
    code: { coding: [{ system: ICD10, code: dx.icd10Code, display: dx.icd10Label }], text: dx.icd10Label },
    ...(side ? { bodySite: [text(side)] } : {}),
    subject: ref(subject),
    recordedDate,
    ...(dx.classification ? { note: [{ text: `Classification: ${dx.classification}` }] } : {}),
  };
}

function medicationRequest(item: RxItem, i: number, rxId: string, c: { subject: Resource; requester: Resource; authoredOn: string; reason: Resource | null }): Resource {
  const name = [item.drug, item.strength, item.form].filter(Boolean).join(" ");
  const instructions = [item.dose !== "1" ? item.dose : null, item.frequency, item.timing, `${item.durationDays} days`, item.instructions].filter(Boolean).join(" · ");
  return {
    resourceType: "MedicationRequest",
    id: stableUuid(`rx:${rxId}:${i}`),
    meta: profile("MedicationRequest"),
    status: "active",
    intent: "order",
    medicationCodeableConcept: text(name),
    subject: ref(c.subject),
    authoredOn: c.authoredOn,
    requester: ref(c.requester),
    ...(c.reason ? { reasonReference: [ref(c.reason)] } : {}),
    dosageInstruction: [{ text: instructions, ...(item.timing ? { additionalInstruction: [text(item.timing)] } : {}) }],
    dispenseRequest: { expectedSupplyDuration: { value: item.durationDays, unit: "days", system: "http://unitsofmeasure.org", code: "d" } },
  };
}

function serviceRequest(inv: { name: string; note?: string }, i: number, rxId: string, c: { subject: Resource; requester: Resource; authoredOn: string }): Resource {
  return {
    resourceType: "ServiceRequest",
    id: stableUuid(`inv:${rxId}:${i}`),
    meta: profile("ServiceRequest"),
    status: "active",
    intent: "order",
    code: text(inv.name),
    subject: ref(c.subject),
    authoredOn: c.authoredOn,
    requester: ref(c.requester),
    ...(inv.note ? { note: [{ text: inv.note }] } : {}),
  };
}

function followUpAppointment(on: string, key: string, subject: Resource, practitioner: Resource): Resource {
  return {
    resourceType: "Appointment",
    id: stableUuid(`followup:${key}`),
    meta: profile("Appointment"),
    status: "proposed",
    description: "Follow-up visit",
    start: `${on}T09:00:00+05:30`,
    end: `${on}T09:15:00+05:30`,
    participant: [
      { actor: ref(subject), status: "needs-action" },
      { actor: ref(practitioner), status: "accepted" },
    ],
  };
}

function observation(f: Finding, i: number, key: string, subject: Resource, effective: string): Resource {
  return {
    resourceType: "Observation",
    id: stableUuid(`obs:${key}:${i}`),
    meta: profile("Observation"),
    status: "final",
    category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "exam", display: "Exam" }] }],
    code: text(f.label),
    subject: ref(subject),
    effectiveDateTime: effective,
    valueString: f.value,
    ...(f.abnormal
      ? { interpretation: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation", code: "A", display: "Abnormal" }] }] }
      : {}),
  };
}

function composition(kind: DocKind, key: string, c: { subject: Resource; author: Resource; custodian: Resource; date: string; title: string; sections: Section[] }): Resource {
  const t = DOC_TYPES[kind];
  return {
    resourceType: "Composition",
    id: stableUuid(`composition:${kind}:${key}`),
    meta: t.profile ? profile(t.profile) : {},
    language: "en-IN",
    status: "final",
    type: { coding: [{ system: SNOMED, code: t.code, display: t.display }], text: t.display },
    subject: ref(c.subject),
    date: c.date,
    author: [ref(c.author)],
    title: c.title,
    attester: [{ mode: "legal", party: ref(c.author) }],
    custodian: ref(c.custodian),
    section: c.sections
      .filter((s) => s.entries.length)
      .map((s) => ({ title: s.title, code: { coding: [{ system: SNOMED, ...s.code }] }, entry: s.entries.map((e) => ref(e)) })),
  };
}

type Section = { title: string; code: { code: string; display: string }; entries: Resource[] };

function wrap(kind: DocKind, key: string, generatedAt: string, comp: Resource, entries: Entries): Bundle {
  const entry = [{ fullUrl: urn(comp.id), resource: comp }, ...entries.list()];
  return {
    resourceType: "Bundle",
    id: stableUuid(`bundle:${kind}:${key}`),
    meta: {
      lastUpdated: generatedAt,
      profile: [`${NRCES}/DocumentBundle`],
      security: [{ system: "http://terminology.hl7.org/CodeSystem/v3-Confidentiality", code: "V", display: "very restricted" }],
    },
    identifier: { system: SYSTEMS.bundle, value: stableUuid(`bundle-id:${kind}:${key}`) },
    type: "document",
    timestamp: generatedAt,
    entry,
  };
}

function base(c: Common, e: Entries) {
  return {
    subject: e.add(patientResource(c.patient)),
    author: e.add(practitionerResource(c.practitioner)),
    custodian: e.add(organizationResource(c.organization)),
  };
}

function prescriptionParts(rx: PrescriptionIn, conditions: Resource[], primary: Resource | null, who: ReturnType<typeof base>, authoredOn: string, e: Entries) {
  const meds = rx.items.map((it, i) => e.add(medicationRequest(it, i, rx.id, { subject: who.subject, requester: who.author, authoredOn, reason: primary ?? conditions[0] ?? null })));
  const invs = rx.investigations.map((inv, i) => e.add(serviceRequest(inv, i, rx.id, { subject: who.subject, requester: who.author, authoredOn })));
  const fu = rx.followUpOn ? e.add(followUpAppointment(rx.followUpOn, rx.id, who.subject, who.author)) : null;
  return { meds, invs, fu };
}

// ── Documents ──
export function buildOpConsultBundle(input: OpConsultIn): Bundle {
  const e = new Entries();
  const who = base(input, e);
  const key = `${input.encounterId}@${input.version}`;

  const site = [sideText(input.side), input.regionLabel?.toLowerCase()].filter(Boolean).join(" ");
  const complaint = input.chiefComplaint
    ? e.add({
        resourceType: "Condition",
        id: stableUuid(`complaint:${input.encounterId}`),
        meta: profile("Condition"),
        clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active", display: "Active" }] },
        category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-category", code: "problem-list-item", display: "Problem List Item" }] }],
        code: text(input.chiefComplaint),
        ...(site ? { bodySite: [text(site)] } : {}),
        subject: ref(who.subject),
        recordedDate: input.date,
      })
    : null;
  const obs = input.findings.map((f, i) => e.add(observation(f, i, input.encounterId, who.subject, input.date)));
  if (input.notes) obs.push(e.add(observation({ label: "Clinical notes", value: input.notes }, obs.length, input.encounterId, who.subject, input.date)));
  const conditions = input.diagnoses.map((d) => e.add(conditionResource(d, who.subject, input.date)));
  const primaryIdx = input.diagnoses.findIndex((d) => d.isPrimary);
  const primary = primaryIdx >= 0 ? conditions[primaryIdx] : null;
  const rx = input.prescription ? prescriptionParts(input.prescription, conditions, primary, who, input.date, e) : null;
  const advice = input.prescription?.advice
    ? e.add(observation({ label: "Advice", value: input.prescription.advice }, 0, `advice:${input.encounterId}`, who.subject, input.date))
    : null;

  const comp = composition("opConsult", key, {
    ...who,
    date: input.date,
    title: "OP consultation — orthopaedics",
    sections: [
      { title: "Chief complaints", code: SECTION.chiefComplaints, entries: nonEmpty([complaint]) },
      { title: "Physical examination", code: SECTION.examination, entries: obs },
      { title: "Diagnosis", code: SECTION.diagnosis, entries: conditions },
      { title: "Medications", code: SECTION.medications, entries: rx?.meds ?? [] },
      { title: "Investigation advice", code: SECTION.investigationAdvice, entries: rx?.invs ?? [] },
      { title: "Follow up", code: SECTION.followUp, entries: nonEmpty([rx?.fu, advice]) },
    ],
  });
  return wrap("opConsult", key, input.generatedAt, comp, e);
}

export function buildPrescriptionBundle(input: PrescriptionDocIn): Bundle {
  const e = new Entries();
  const who = base(input, e);
  const key = `${input.prescription.id}@${input.version}`;
  const conditions = input.diagnoses.map((d) => e.add(conditionResource(d, who.subject, input.date)));
  const primaryIdx = input.diagnoses.findIndex((d) => d.isPrimary);
  const rx = prescriptionParts(input.prescription, conditions, primaryIdx >= 0 ? conditions[primaryIdx] : null, who, input.date, e);
  // PrescriptionRecord: one section listing medication requests (plus the conditions they treat, so references resolve).
  const comp = composition("prescription", key, {
    ...who,
    date: input.date,
    title: "Prescription",
    sections: [{ title: "Prescription record", code: { code: DOC_TYPES.prescription.code, display: DOC_TYPES.prescription.display }, entries: [...rx.meds, ...conditions, ...rx.invs, ...nonEmpty([rx.fu])] }],
  });
  return wrap("prescription", key, input.generatedAt, comp, e);
}

export function buildOpNoteBundle(input: OpNoteIn): Bundle {
  const e = new Entries();
  const who = base(input, e);
  const key = `${input.opNoteId}@${input.version}`;
  const devices = input.implants.map((im) =>
    e.add({
      resourceType: "Device",
      id: stableUuid(`implant:${im.id}`),
      meta: profile("Device"),
      status: "active",
      manufacturer: im.brand,
      lotNumber: im.lotNumber,
      ...(im.serialNumber ? { serialNumber: im.serialNumber } : {}),
      deviceName: [{ name: im.model, type: "model-name" }],
      ...(im.component ? { type: text(im.component) } : {}),
      property: [{ type: text("Size"), valueCode: [text(im.size)] }],
      patient: ref(who.subject),
    }),
  );
  const side = sideText(input.side);
  const notes = nonEmpty([
    `Hospital: ${input.hospital}`,
    ...input.fields.map((f) => `${f.label}: ${f.value}`),
    input.findings && `Findings: ${input.findings}`,
    input.steps && `Procedure: ${input.steps}`,
  ]);
  const procedure = e.add({
    resourceType: "Procedure",
    id: stableUuid(`procedure:${input.caseId}`),
    meta: profile("Procedure"),
    status: "completed",
    code: text(input.procedureName),
    subject: ref(who.subject),
    performedDateTime: input.date,
    performer: [{ actor: ref(who.author) }],
    ...(side ? { bodySite: [text(side)] } : {}),
    ...(input.indication ? { reasonCode: [text(input.indication)] } : {}),
    ...(input.complications ? { complication: [text(input.complications)] } : {}),
    ...(input.postOpPlan ? { followUp: [text(input.postOpPlan)] } : {}),
    ...(devices.length ? { focalDevice: devices.map((d) => ({ action: text("Implanted"), manipulated: ref(d) })) } : {}),
    note: notes.map((t) => ({ text: t })),
  });
  const comp = composition("opNote", key, {
    ...who,
    date: input.date,
    title: `Operative note — ${input.procedureName}`,
    sections: [{ title: "Procedure", code: SECTION.procedure, entries: [procedure, ...devices] }],
  });
  return wrap("opNote", key, input.generatedAt, comp, e);
}
