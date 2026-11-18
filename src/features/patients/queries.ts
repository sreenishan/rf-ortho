import "server-only";
import { notFound } from "next/navigation";
import { audit, db, type Ctx } from "@/lib/scoped-db";
import { ageFromDob, istDay } from "@/lib/dates";
import { storage } from "@/adapters/storage";
import { TEMPLATES } from "@/clinical/templates";
import { summarizeAnswers, type Finding } from "@/clinical/summary";
import { formatClassification } from "@/clinical/fractures";
import { checklistProgress, type ChecklistItem } from "@/clinical/procedures";
import { can } from "@/lib/rbac";
import type {
  FollowUpKind, FollowUpStatus, ImagingPhase, Modality, Region, Side, SurgeryStatus,
} from "@/generated/prisma/enums";

// ── List ─────────────────────────────────────────────────────

export type PatientListRow = {
  id: string;
  name: string;
  uhid: string;
  age: number | null;
  sex: string;
  mobile: string;
  abha: boolean;
  lastVisit: string | null;
  lastRegion: Region | null;
  activeSurgery: boolean;
};

export async function listPatients(ctx: Ctx, opts: { query?: string; cursor?: string; take?: number } = {}) {
  const take = opts.take ?? 30;
  const q = opts.query?.trim() ?? "";
  const digits = q.replace(/\D/g, "");
  const rows = await db(ctx).patient.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { uhid: { contains: q, mode: "insensitive" } },
            ...(digits.length >= 3 ? [{ mobile: { contains: digits } }, { abhaNumber: { contains: digits } }] : []),
          ],
        }
      : undefined,
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    select: {
      id: true, name: true, uhid: true, dob: true, sex: true, mobile: true, abhaNumber: true,
      encounters: { where: { deletedAt: null }, orderBy: { date: "desc" }, take: 1, select: { date: true, region: true } },
      surgeryCases: { where: { deletedAt: null, status: { notIn: ["CLOSED", "CANCELLED"] } }, take: 1, select: { id: true } },
    },
  });
  const page = rows.slice(0, take);
  return {
    rows: page.map<PatientListRow>((p) => ({
      id: p.id,
      name: p.name,
      uhid: p.uhid,
      age: ageFromDob(p.dob),
      sex: p.sex,
      mobile: p.mobile,
      abha: !!p.abhaNumber,
      lastVisit: p.encounters[0]?.date.toISOString() ?? null,
      lastRegion: p.encounters[0]?.region ?? null,
      activeSurgery: p.surgeryCases.length > 0,
    })),
    nextCursor: rows.length > take ? page[page.length - 1].id : null,
  };
}

// ── Profile ──────────────────────────────────────────────────

export type TimelineEvent =
  | {
      type: "visit";
      id: string;
      at: string;
      region: Region | null;
      side: Side | null;
      complaint: string | null;
      doctorName: string;
      status: "DRAFT" | "SIGNED";
      diagnoses: { code: string; label: string; classification: string | null }[];
      findings: Finding[];
      rxCount: number;
      advice: string | null;
    }
  | {
      type: "imaging";
      id: string;
      at: string;
      region: Region;
      side: Side;
      modality: Modality;
      phase: ImagingPhase;
      view: string | null;
      thumbs: { url: string; mime: string }[];
    }
  | { type: "surgery"; id: string; at: string; event: "advised" | "done"; procedureName: string; side: Side; hospital: string; status: SurgeryStatus }
  | { type: "followup"; id: string; at: string; kind: FollowUpKind; status: FollowUpStatus; caseId: string; procedureName: string }
  | { type: "score"; id: string; at: string; instrument: string; score: number };

export async function getPatientProfile(ctx: Ctx, patientId: string) {
  const d = db(ctx);
  const patient = await d.patient.findFirst({ where: { id: patientId } });
  if (!patient) notFound();
  await audit.view(ctx, "Patient", patient.id, patient.id);

  const clinical = can.viewClinical(ctx.role);
  const today = istDay();

  const [encounters, imaging, cases, followUps, outcomes, doctors, todayAppt, capturedBy] = await Promise.all([
    d.encounter.findMany({
      where: { patientId },
      orderBy: { date: "desc" },
      include: {
        diagnoses: { where: { deletedAt: null }, orderBy: { isPrimary: "desc" } },
        prescription: { select: { items: true, advice: true, followUpOn: true } },
      },
    }),
    clinical ? d.imagingStudy.findMany({ where: { patientId }, orderBy: { takenOn: "desc" } }) : Promise.resolve([]),
    d.surgeryCase.findMany({
      where: { patientId },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { implants: { where: { deletedAt: null } } } } },
    }),
    d.followUp.findMany({ where: { patientId }, include: { surgeryCase: { select: { procedureName: true } } } }),
    clinical ? d.outcomeScore.findMany({ where: { patientId } }) : Promise.resolve([]),
    d.user.findMany({ where: { deletedAt: undefined }, select: { id: true, name: true, role: true, active: true } }),
    d.appointment.findFirst({
      where: { patientId, date: today, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
      select: { id: true, tokenNo: true, status: true, kind: true },
    }),
    patient.consentCapturedById
      ? d.user.findFirst({ where: { id: patient.consentCapturedById }, select: { name: true } })
      : Promise.resolve(null),
  ]);
  const userName = Object.fromEntries(doctors.map((u) => [u.id, u.name]));

  const events: TimelineEvent[] = [];

  if (clinical) {
    for (const e of encounters) {
      const tmpl = TEMPLATES[e.templateId];
      events.push({
        type: "visit",
        id: e.id,
        at: e.date.toISOString(),
        region: e.region,
        side: e.side,
        complaint: e.chiefComplaint,
        doctorName: userName[e.doctorId] ?? "—",
        status: e.status,
        diagnoses: e.diagnoses.map((x) => ({
          code: x.icd10Code,
          label: x.icd10Label,
          classification: formatClassification(x.classificationSystem, x.classificationCode),
        })),
        findings: tmpl ? summarizeAnswers(tmpl, (e.answers ?? {}) as Record<string, unknown>) : [],
        rxCount: Array.isArray(e.prescription?.items) ? (e.prescription!.items as unknown[]).length : 0,
        advice: e.prescription?.advice ?? null,
      });
    }
    for (const i of imaging) {
      const files = (i.files as { key: string; mime: string }[]) ?? [];
      events.push({
        type: "imaging",
        id: i.id,
        at: i.takenOn.toISOString(),
        region: i.region,
        side: i.side,
        modality: i.modality,
        phase: i.phase,
        view: i.view,
        thumbs: files.slice(0, 4).map((f) => ({ url: storage.signedUrl(f.key), mime: f.mime })),
      });
    }
    for (const o of outcomes) {
      events.push({ type: "score", id: o.id, at: o.recordedOn.toISOString(), instrument: o.instrument, score: o.score });
    }
  } else {
    // Front desk sees that visits happened, not what was found.
    for (const e of encounters) {
      events.push({
        type: "visit", id: e.id, at: e.date.toISOString(), region: e.region, side: null, complaint: null,
        doctorName: userName[e.doctorId] ?? "—", status: "SIGNED", diagnoses: [], findings: [], rxCount: 0, advice: null,
      });
    }
  }

  for (const c of cases) {
    events.push({ type: "surgery", id: `${c.id}-adv`, at: c.createdAt.toISOString(), event: "advised", procedureName: c.procedureName, side: c.side, hospital: c.hospital, status: c.status });
    if (c.actualDate) {
      events.push({ type: "surgery", id: `${c.id}-done`, at: c.actualDate.toISOString(), event: "done", procedureName: c.procedureName, side: c.side, hospital: c.hospital, status: c.status });
    }
  }
  for (const f of followUps) {
    if (f.dueOn > today && f.status === "DUE") continue; // future ones live in the surgery card
    events.push({ type: "followup", id: f.id, at: f.dueOn.toISOString(), kind: f.kind, status: f.status, caseId: f.surgeryCaseId, procedureName: f.surgeryCase.procedureName });
  }

  events.sort((a, b) => b.at.localeCompare(a.at));

  const lastSigned = clinical ? encounters.find((e) => e.status === "SIGNED") : undefined;

  return {
    patient: {
      id: patient.id,
      name: patient.name,
      uhid: patient.uhid,
      age: ageFromDob(patient.dob),
      dob: patient.dob?.toISOString().slice(0, 10) ?? null,
      dobIsEstimated: patient.dobIsEstimated,
      sex: patient.sex,
      mobile: patient.mobile,
      altMobile: patient.altMobile,
      address: patient.address,
      city: patient.city,
      pincode: patient.pincode,
      preferredLanguage: patient.preferredLanguage as "en" | "hi",
      abhaNumber: patient.abhaNumber,
      abhaAddress: patient.abhaAddress,
      consent: {
        version: patient.consentNoticeVersion,
        treatment: patient.consentTreatment,
        dataProcessing: patient.consentDataProcessing,
        whatsApp: patient.consentWhatsApp,
        abdmSharing: patient.consentAbdmSharing,
        capturedAt: patient.consentCapturedAt?.toISOString() ?? null,
        capturedBy: capturedBy?.name ?? null,
      },
      createdAt: patient.createdAt.toISOString(),
    },
    clinical,
    todayAppt,
    // The last prescription's advised follow-up, if it's still ahead: pre-fills "Book appointment".
    suggestedFollowUp: (() => {
      const on = encounters.find((e) => e.prescription?.followUpOn)?.prescription?.followUpOn;
      return on && on > today ? on.toISOString().slice(0, 10) : null;
    })(),
    activeProblems: lastSigned?.diagnoses.map((x) => ({ code: x.icd10Code, label: x.icd10Label })) ?? [],
    surgeries: cases.map((c) => {
      const prog = checklistProgress((c.checklist as ChecklistItem[]) ?? []);
      const next = followUps
        .filter((f) => f.surgeryCaseId === c.id && f.status !== "DONE" && f.dueOn >= today)
        .sort((a, b) => a.dueOn.getTime() - b.dueOn.getTime())[0];
      return {
        id: c.id,
        procedureName: c.procedureName,
        side: c.side,
        status: c.status,
        hospital: c.hospital,
        plannedDate: c.plannedDate?.toISOString() ?? null,
        actualDate: c.actualDate?.toISOString() ?? null,
        checklistPct: prog.pct,
        implants: c._count.implants,
        nextFollowUp: next ? { kind: next.kind, dueOn: next.dueOn.toISOString() } : null,
      };
    }),
    imagingCount: imaging.length,
    visitCount: encounters.length,
    events,
    doctors: doctors.filter((u) => u.role === "DOCTOR" && u.active).map((u) => ({ id: u.id, name: u.name })),
  };
}

export type PatientProfile = Awaited<ReturnType<typeof getPatientProfile>>;
