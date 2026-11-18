import "server-only";
import { activeComplications } from "@/clinical/complications";
import { notFound } from "next/navigation";
import { audit, db, type Ctx } from "@/lib/scoped-db";
import { ageFromDob, istDay } from "@/lib/dates";
import { storage } from "@/adapters/storage";
import { checklistProgress, type ChecklistItem } from "@/clinical/procedures";
import type { FollowUpKind, FollowUpStatus, MessageStatus, Side, SurgeryStatus } from "@/generated/prisma/enums";
import type { StoredFile } from "@/features/imaging/processing";

export type BoardCard = {
  id: string;
  status: SurgeryStatus;
  procedureName: string;
  procedureCode: string;
  side: Side;
  hospital: string;
  plannedDate: string | null;
  actualDate: string | null;
  surgeonId: string;
  surgeonName: string;
  patient: { id: string; name: string; age: number | null; sex: string };
  checklist: { done: number; total: number; pct: number };
  consentSigned: boolean;
  implants: number;
  opNoteSigned: boolean;
  nextFollowUp: { kind: FollowUpKind; dueOn: string; overdue: boolean } | null;
};

export async function getBoard(ctx: Ctx, opts: { includeClosed?: boolean } = {}) {
  const d = db(ctx);
  const today = istDay();
  const [cases, users] = await Promise.all([
    d.surgeryCase.findMany({
      where: { status: { notIn: opts.includeClosed ? ["CANCELLED"] : ["CLOSED", "CANCELLED"] } },
      orderBy: [{ boardOrder: "asc" }, { plannedDate: "asc" }],
      include: {
        patient: { select: { id: true, name: true, dob: true, sex: true } },
        opNote: { select: { signedAt: true } },
        followUps: { where: { status: { not: "DONE" } }, orderBy: { dueOn: "asc" }, take: 1 },
        _count: { select: { implants: { where: { deletedAt: null } } } },
      },
    }),
    d.user.findMany({ where: { role: "DOCTOR" }, select: { id: true, name: true } }),
  ]);
  const name = Object.fromEntries(users.map((u) => [u.id, u.name]));
  return {
    surgeons: users,
    cards: cases.map<BoardCard>((c) => {
      const f = c.followUps[0];
      return {
        id: c.id,
        status: c.status,
        procedureName: c.procedureName,
        procedureCode: c.procedureCode,
        side: c.side,
        hospital: c.hospital,
        plannedDate: c.plannedDate?.toISOString() ?? null,
        actualDate: c.actualDate?.toISOString() ?? null,
        surgeonId: c.surgeonId,
        surgeonName: name[c.surgeonId] ?? "—",
        patient: { id: c.patient.id, name: c.patient.name, age: ageFromDob(c.patient.dob), sex: c.patient.sex },
        checklist: checklistProgress((c.checklist as ChecklistItem[]) ?? []),
        consentSigned: !!c.consentSignedAt,
        implants: c._count.implants,
        opNoteSigned: !!c.opNote?.signedAt,
        nextFollowUp: f ? { kind: f.kind, dueOn: f.dueOn.toISOString(), overdue: f.dueOn < today } : null,
      };
    }),
  };
}

export type FollowUpView = {
  id: string; kind: FollowUpKind; dueOn: string; status: FollowUpStatus; reminderSentAt: string | null; overdue: boolean;
  /** Due within the next 7 days (actions are offered from then on). */
  dueSoon: boolean;
};

export async function getCase(ctx: Ctx, caseId: string) {
  const d = db(ctx);
  const c = await d.surgeryCase.findFirst({
    where: { id: caseId },
    include: {
      patient: { select: { id: true, name: true, dob: true, sex: true, uhid: true, preferredLanguage: true, consentWhatsApp: true, mobile: true } },
      opNote: true,
      implants: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } },
      followUps: { orderBy: { dueOn: "asc" } },
      imaging: { where: { deletedAt: null }, orderBy: { takenOn: "asc" } },
    },
  });
  if (!c) notFound();
  await audit.view(ctx, "SurgeryCase", c.id, c.patientId);
  const today = istDay();
  const [surgeon, messages, recentBrands] = await Promise.all([
    d.user.findFirst({ where: { id: c.surgeonId, deletedAt: undefined }, select: { name: true } }),
    d.outboundMessage.findMany({
      where: { entity: { in: ["SurgeryCase", "FollowUp"] }, entityId: { in: [c.id, ...c.followUps.map((f) => f.id)] } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { template: true, status: true, createdAt: true, entityId: true },
    }),
    // Brands this clinic actually uses float to the top of the implant form.
    d.implant.groupBy({ by: ["brand"], _count: { brand: true }, orderBy: { _count: { brand: "desc" } }, take: 6 }),
  ]);

  return {
    id: c.id,
    status: c.status,
    procedureCode: c.procedureCode,
    procedureName: c.procedureName,
    side: c.side,
    hospital: c.hospital,
    plannedDate: c.plannedDate?.toISOString().slice(0, 10) ?? null,
    actualDate: c.actualDate?.toISOString().slice(0, 10) ?? null,
    estimateInr: c.estimateInr,
    indication: c.indication,
    notes: c.notes,
    advisedEncounterId: c.advisedEncounterId,
    surgeonName: surgeon?.name ?? "—",
    checklist: (c.checklist as ChecklistItem[]) ?? [],
    consent: { language: (c.consentLanguage ?? c.patient.preferredLanguage) as "en" | "hi", signedAt: c.consentSignedAt?.toISOString() ?? null },
    patient: {
      id: c.patient.id, name: c.patient.name, age: ageFromDob(c.patient.dob), sex: c.patient.sex, uhid: c.patient.uhid,
      language: c.patient.preferredLanguage as "en" | "hi", consentWhatsApp: c.patient.consentWhatsApp,
    },
    opNote: c.opNote
      ? {
          templateId: c.opNote.templateId,
          answers: (c.opNote.answers ?? {}) as Record<string, unknown>,
          steps: c.opNote.steps ?? "",
          findings: c.opNote.findings ?? "",
          complications: c.opNote.complications ?? "",
          postOpPlan: c.opNote.postOpPlan ?? "",
          signedAt: c.opNote.signedAt?.toISOString() ?? null,
        }
      : null,
    implants: c.implants.map((i) => ({
      id: i.id, component: i.component, brand: i.brand, model: i.model, size: i.size, lotNumber: i.lotNumber,
      serialNumber: i.serialNumber, stickerUrl: i.stickerPhotoKey ? storage.signedUrl(i.stickerPhotoKey, 7200) : null,
    })),
    followUps: c.followUps.map<FollowUpView>((f) => ({
      id: f.id, kind: f.kind, dueOn: f.dueOn.toISOString(), status: f.status,
      reminderSentAt: f.reminderSentAt?.toISOString() ?? null, overdue: f.status !== "DONE" && f.dueOn < today,
      dueSoon: f.dueOn.getTime() - today.getTime() <= 7 * 86_400_000,
    })),
    imaging: c.imaging.flatMap((s) =>
      ((s.files as StoredFile[]) ?? []).filter((f) => f.mime.startsWith("image/")).slice(0, 1).map((f) => ({
        id: s.id, phase: s.phase, takenOn: s.takenOn.toISOString(), thumbUrl: storage.signedUrl(f.thumbKey ?? f.key, 7200),
      })),
    ),
    messages: messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString(), status: m.status as MessageStatus })),
    recentBrands: recentBrands.map((b) => b.brand),
    complications: activeComplications(c.complications).sort((x, y) => x.on.localeCompare(y.on)),
  };
}

export type CaseData = Awaited<ReturnType<typeof getCase>>;
