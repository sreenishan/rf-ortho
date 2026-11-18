import "server-only";
import { notFound } from "next/navigation";
import { audit, db, type Ctx } from "@/lib/scoped-db";
import { ageFromDob } from "@/lib/dates";
import { storage } from "@/adapters/storage";
import { TEMPLATES } from "@/clinical/templates";
import { summarizeAnswers, type Finding } from "@/clinical/summary";
import { formatClassification } from "@/clinical/fractures";
import type { RxItem } from "@/clinical/types";
import { bodyMarkSchema, type ConsultDraft, type DiagnosisDraft } from "./schema";
import type { Region } from "@/generated/prisma/enums";

export type PastVisit = {
  id: string;
  at: string;
  region: Region | null;
  side: string | null;
  complaint: string | null;
  diagnoses: string[];
  findings: Finding[];
  rx: string[];
};

export async function getConsult(ctx: Ctx, encounterId: string) {
  const d = db(ctx);
  const enc = await d.encounter.findFirst({
    where: { id: encounterId },
    include: {
      diagnoses: { where: { deletedAt: null }, orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      prescription: true,
      appointment: { select: { tokenNo: true, status: true } },
    },
  });
  if (!enc) notFound();
  await audit.view(ctx, "Encounter", enc.id, enc.patientId);

  const [patient, doctor, drugSets, myDx, past, imaging, cases, lastMessage, clinic] = await Promise.all([
    d.patient.findFirstOrThrow({ where: { id: enc.patientId } }),
    d.user.findFirst({ where: { id: enc.doctorId, deletedAt: undefined }, select: { name: true, preferences: true } }),
    d.drugSet.findMany({ where: { OR: [{ ownerId: null }, { ownerId: enc.doctorId }] }, orderBy: { usageCount: "desc" } }),
    // This doctor's most-used diagnoses → smart defaults per region
    d.diagnosis.groupBy({
      by: ["icd10Code"],
      where: { createdById: enc.doctorId },
      _count: { icd10Code: true },
      orderBy: { _count: { icd10Code: "desc" } },
      take: 30,
    }),
    d.encounter.findMany({
      where: { patientId: enc.patientId, id: { not: enc.id }, status: "SIGNED" },
      orderBy: { date: "desc" },
      take: 8,
      include: { diagnoses: { where: { deletedAt: null } }, prescription: { select: { items: true } } },
    }),
    d.imagingStudy.findMany({ where: { patientId: enc.patientId }, orderBy: { takenOn: "desc" }, take: 6 }),
    d.surgeryCase.findMany({
      where: { patientId: enc.patientId, status: { notIn: ["CLOSED", "CANCELLED"] } },
      select: { id: true, procedureName: true, procedureCode: true, side: true, status: true },
    }),
    d.outboundMessage.findFirst({
      where: { entity: "Encounter", entityId: enc.id },
      orderBy: { createdAt: "desc" },
      select: { status: true, createdAt: true },
    }),
    d.clinic.findFirst({ select: { settings: true } }),
  ]);
  const pinnedDx = ((doctor?.preferences ?? {}) as { pinnedDx?: string[] }).pinnedDx ?? [];
  const overrides = ((clinic?.settings ?? {}) as { templateOverrides?: Record<string, { hiddenFields: string[] }> }).templateOverrides ?? {};

  const rx = enc.prescription;
  const followUpDays =
    rx?.followUpOn ? Math.max(1, Math.round((rx.followUpOn.getTime() - new Date(enc.date.toISOString().slice(0, 10)).getTime()) / 86_400_000)) : null;

  const draft: ConsultDraft = {
    region: (enc.region ?? "KNEE") as ConsultDraft["region"],
    side: enc.side,
    chiefComplaint: enc.chiefComplaint ?? "",
    answers: (enc.answers ?? {}) as Record<string, unknown>,
    // Drop malformed marks (e.g. older data without coordinates) so autosave validation never fails on load.
    bodyMarks: (Array.isArray(enc.bodyMarks) ? enc.bodyMarks : []).filter((m): m is ConsultDraft["bodyMarks"][number] => bodyMarkSchema.safeParse(m).success),
    notes: enc.notes ?? "",
    diagnoses: enc.diagnoses.map<DiagnosisDraft>((x) => ({
      icd10Code: x.icd10Code,
      icd10Label: x.icd10Label,
      side: x.side,
      classificationSystem: x.classificationSystem as DiagnosisDraft["classificationSystem"],
      classificationCode: x.classificationCode,
      isPrimary: x.isPrimary,
    })),
    rx: {
      items: (rx?.items as RxItem[]) ?? [],
      investigations: ((rx?.investigations as { name: string; note?: string }[]) ?? []).filter((i) => i?.name),
      advice: rx?.advice ?? "",
      followUpDays,
      drugSetIds: rx?.drugSetIds ?? [],
      handouts: ((rx?.handouts as { protocolId: string; exercises: string[] }[]) ?? []).map(({ protocolId, exercises }) => ({ protocolId, exercises })),
    },
  };

  return {
    encounter: {
      id: enc.id,
      status: enc.status,
      signedAt: enc.signedAt?.toISOString() ?? null,
      startedAt: enc.createdAt.toISOString(),
      date: enc.date.toISOString(),
      tokenNo: enc.appointment?.tokenNo ?? null,
      doctorName: doctor?.name ?? "—",
      printedAt: rx?.printedAt?.toISOString() ?? null,
      sharedAt: rx?.sharedAt?.toISOString() ?? null,
      lastMessageStatus: lastMessage?.status ?? null,
    },
    draft,
    patient: {
      id: patient.id,
      name: patient.name,
      age: ageFromDob(patient.dob),
      sex: patient.sex,
      uhid: patient.uhid,
      mobileLast4: patient.mobile.slice(-4),
      language: patient.preferredLanguage as "en" | "hi",
      consentWhatsApp: patient.consentWhatsApp,
      abha: !!patient.abhaNumber,
    },
    drugSets: drugSets.map((s) => ({
      id: s.id,
      name: s.name,
      region: s.region,
      items: s.items as RxItem[],
      investigations: (s.investigations as string[]) ?? [],
      advice: s.advice ?? "",
      usageCount: s.usageCount,
    })),
    // Pinned (Settings) first, then the doctor’s most-used codes.
    favouriteDx: Array.from(new Set([...pinnedDx, ...myDx.map((x) => x.icd10Code)])),
    pinnedCount: pinnedDx.length,
    hiddenFields: Object.fromEntries(Object.entries(overrides).map(([k, v]) => [k, v.hiddenFields])) as Record<string, string[]>,
    pastVisits: past.map<PastVisit>((e) => {
      const tmpl = TEMPLATES[e.templateId];
      return {
        id: e.id,
        at: e.date.toISOString(),
        region: e.region,
        side: e.side,
        complaint: e.chiefComplaint,
        diagnoses: e.diagnoses.map((x) => [x.icd10Code, x.icd10Label, formatClassification(x.classificationSystem, x.classificationCode)].filter(Boolean).join(" · ")),
        findings: tmpl ? summarizeAnswers(tmpl, (e.answers ?? {}) as Record<string, unknown>).filter((f) => f.abnormal).slice(0, 5) : [],
        rx: ((e.prescription?.items as RxItem[]) ?? []).map((i) => `${i.drug}${i.strength ? ` ${i.strength}` : ""}`),
      };
    }),
    imaging: imaging.flatMap((i) =>
      ((i.files as { key: string; mime: string }[]) ?? [])
        .filter((f) => f.mime.startsWith("image/"))
        .slice(0, 1)
        .map((f) => ({ id: i.id, url: storage.signedUrl(f.key), takenOn: i.takenOn.toISOString(), region: i.region, phase: i.phase })),
    ),
    activeCases: cases,
  };
}

export type ConsultData = Awaited<ReturnType<typeof getConsult>>;
