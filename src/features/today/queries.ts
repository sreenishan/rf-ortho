import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { addDays, ageFromDob, istDay } from "@/lib/dates";
import { checklistProgress, type ChecklistItem } from "@/clinical/procedures";
import type { AppointmentKind, AppointmentStatus, FollowUpKind, FollowUpStatus, Side, SurgeryStatus } from "@/generated/prisma/enums";

export type QueueRow = {
  id: string;
  tokenNo: number;
  status: AppointmentStatus;
  kind: AppointmentKind;
  reason: string | null;
  doctorId: string;
  doctorName: string;
  patient: { id: string; name: string; age: number | null; sex: string; uhid: string; whatsApp: boolean };
  checkedInAt: string | null;
  slotAt: string | null;
  encounterId: string | null;
};

export type SurgeryRow = {
  id: string;
  procedureName: string;
  side: Side;
  hospital: string;
  plannedDate: string | null;
  status: SurgeryStatus;
  patient: { id: string; name: string; age: number | null; sex: string };
  checklist: { done: number; total: number; pct: number; pending: string[] };
};

export type FollowUpRow = {
  id: string;
  kind: FollowUpKind;
  status: FollowUpStatus;
  dueOn: string;
  caseId: string;
  procedureName: string;
  patient: { id: string; name: string };
};

export async function getTodayData(ctx: Ctx) {
  const d = db(ctx);
  const today = istDay();
  const weekAhead = addDays(today, 7);

  const [appointments, doctors, upcomingSurgeries, followUps, preOp] = await Promise.all([
    d.appointment.findMany({
      where: { date: today, status: { not: "CANCELLED" } },
      orderBy: [{ tokenNo: "asc" }],
      include: {
        patient: { select: { id: true, name: true, dob: true, sex: true, uhid: true, consentWhatsApp: true } },
        encounter: { select: { id: true } },
      },
    }),
    d.user.findMany({ where: { role: "DOCTOR", active: true }, select: { id: true, name: true } }),
    d.surgeryCase.findMany({
      where: { status: { in: ["SCHEDULED", "PRE_OP"] }, plannedDate: { gte: today, lte: weekAhead } },
      orderBy: { plannedDate: "asc" },
      include: { patient: { select: { id: true, name: true, dob: true, sex: true } } },
    }),
    d.followUp.findMany({
      // Overdue items older than 30 days belong in the case, not the daily list.
      where: { status: { in: ["DUE", "REMINDED", "MISSED"] }, dueOn: { gte: addDays(today, -30), lte: weekAhead } },
      orderBy: { dueOn: "asc" },
      include: {
        patient: { select: { id: true, name: true } },
        surgeryCase: { select: { id: true, procedureName: true } },
      },
      take: 20,
    }),
    d.surgeryCase.findMany({
      where: { status: { in: ["ADVISED", "PRE_OP"] } },
      orderBy: [{ plannedDate: "asc" }],
      include: { patient: { select: { id: true, name: true, dob: true, sex: true } } },
    }),
  ]);

  const doctorName = Object.fromEntries(doctors.map((u) => [u.id, u.name]));

  const queue: QueueRow[] = appointments.map((a) => ({
    id: a.id,
    tokenNo: a.tokenNo,
    status: a.status,
    kind: a.kind,
    reason: a.reason,
    doctorId: a.doctorId,
    doctorName: doctorName[a.doctorId] ?? "—",
    patient: { id: a.patient.id, name: a.patient.name, age: ageFromDob(a.patient.dob), sex: a.patient.sex, uhid: a.patient.uhid, whatsApp: a.patient.consentWhatsApp },
    checkedInAt: a.checkedInAt?.toISOString() ?? null,
    slotAt: a.slotAt?.toISOString() ?? null,
    encounterId: a.encounter?.id ?? null,
  }));

  const toSurgeryRow = (s: (typeof upcomingSurgeries)[number]): SurgeryRow => {
    const items = (s.checklist as ChecklistItem[]) ?? [];
    return {
      id: s.id,
      procedureName: s.procedureName,
      side: s.side,
      hospital: s.hospital,
      plannedDate: s.plannedDate?.toISOString() ?? null,
      status: s.status,
      patient: { id: s.patient.id, name: s.patient.name, age: ageFromDob(s.patient.dob), sex: s.patient.sex },
      checklist: { ...checklistProgress(items), pending: items.filter((i) => i.status === "PENDING").map((i) => i.label) },
    };
  };

  return {
    renderedAt: Date.now(),
    today: today.toISOString(),
    doctors,
    queue,
    surgeries: upcomingSurgeries.map(toSurgeryRow),
    followUps: followUps.map<FollowUpRow>((f) => ({
      id: f.id,
      kind: f.kind,
      status: f.status,
      dueOn: f.dueOn.toISOString(),
      caseId: f.surgeryCase.id,
      procedureName: f.surgeryCase.procedureName,
      patient: f.patient,
    })),
    preOp: preOp.map(toSurgeryRow).filter((s) => s.checklist.pct < 100),
  };
}

export type TodayData = Awaited<ReturnType<typeof getTodayData>>;
