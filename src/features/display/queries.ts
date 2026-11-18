import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { addDays, istDay } from "@/lib/dates";
import { checklistProgress, type ChecklistItem } from "@/clinical/procedures";

/**
 * Public-screen privacy (DPDP data minimisation): first name + surname initial only, never full names,
 * mobile numbers, ages or reasons for visit.
 */
export function displayName(full: string) {
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)![0]}.` : parts[0];
}

export type QueueFeed = {
  clinicName: string;
  generatedAt: string;
  doctors: {
    id: string;
    name: string;
    nowServing: { token: number; name: string; since: string | null } | null;
    next: { token: number; name: string }[];
    waiting: number;
    seen: number;
  }[];
};

export async function getQueueFeed(ctx: Ctx): Promise<QueueFeed> {
  const d = db(ctx);
  const today = istDay();
  const [clinic, doctors, appts] = await Promise.all([
    d.clinic.findFirstOrThrow({ select: { name: true } }),
    d.user.findMany({ where: { role: "DOCTOR", active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    d.appointment.findMany({
      where: { date: today, status: { in: ["WAITING", "IN_CONSULT", "DONE"] } },
      orderBy: { tokenNo: "asc" },
      select: { doctorId: true, tokenNo: true, status: true, calledAt: true, patient: { select: { name: true } } },
    }),
  ]);
  return {
    clinicName: clinic.name,
    generatedAt: new Date().toISOString(),
    doctors: doctors
      .map((doc) => {
        const mine = appts.filter((a) => a.doctorId === doc.id);
        // If two are "in consult", the most recently called is the one on screen.
        const inConsult = mine.filter((a) => a.status === "IN_CONSULT").sort((a, b) => (b.calledAt?.getTime() ?? 0) - (a.calledAt?.getTime() ?? 0))[0];
        const waiting = mine.filter((a) => a.status === "WAITING");
        return {
          id: doc.id,
          name: doc.name,
          nowServing: inConsult ? { token: inConsult.tokenNo, name: displayName(inConsult.patient.name), since: inConsult.calledAt?.toISOString() ?? null } : null,
          next: waiting.slice(0, 4).map((a) => ({ token: a.tokenNo, name: displayName(a.patient.name) })),
          waiting: waiting.length,
          seen: mine.filter((a) => a.status === "DONE").length,
        };
      })
      .filter((d) => d.nowServing || d.waiting || d.seen),
  };
}

export type OtFeed = {
  clinicName: string;
  generatedAt: string;
  today: OtCase[];
  upcoming: OtCase[];
  followUpsDueToday: number;
  overdueFollowUps: number;
};

export type OtCase = {
  id: string;
  date: string;
  patient: string;
  ageSex: string;
  procedure: string;
  side: string;
  hospital: string;
  surgeon: string;
  status: string;
  checklistPct: number;
  pending: string[];
  consentSigned: boolean;
  implants: number;
};

const SEX: Record<string, string> = { MALE: "M", FEMALE: "F", OTHER: "O" };
const SIDE: Record<string, string> = { LEFT: "Left", RIGHT: "Right", BILATERAL: "Bilateral", NOT_APPLICABLE: "" };

export async function getOtFeed(ctx: Ctx): Promise<OtFeed> {
  const d = db(ctx);
  const today = istDay();
  const [clinic, surgeons, cases, dueToday, overdue] = await Promise.all([
    d.clinic.findFirstOrThrow({ select: { name: true } }),
    d.user.findMany({ where: { role: "DOCTOR" }, select: { id: true, name: true } }),
    d.surgeryCase.findMany({
      where: {
        OR: [
          { plannedDate: { gte: today, lte: addDays(today, 7) }, status: { in: ["PRE_OP", "SCHEDULED", "ADVISED"] } },
          { actualDate: today },
        ],
      },
      orderBy: [{ plannedDate: "asc" }],
      include: {
        patient: { select: { name: true, dob: true, sex: true } },
        _count: { select: { implants: { where: { deletedAt: null } } } },
      },
    }),
    d.followUp.count({ where: { dueOn: today, status: { in: ["DUE", "REMINDED"] } } }),
    d.followUp.count({ where: { dueOn: { lt: today, gte: addDays(today, -30) }, status: { in: ["DUE", "REMINDED"] } } }),
  ]);
  const surgeonName = Object.fromEntries(surgeons.map((s) => [s.id, s.name]));
  const toCase = (c: (typeof cases)[number]): OtCase => {
    const items = (c.checklist as ChecklistItem[]) ?? [];
    const age = c.patient.dob ? new Date().getUTCFullYear() - c.patient.dob.getUTCFullYear() : null;
    return {
      id: c.id,
      date: (c.actualDate ?? c.plannedDate ?? today).toISOString(),
      patient: displayName(c.patient.name),
      ageSex: `${age ?? "—"}${SEX[c.patient.sex]}`,
      procedure: c.procedureName,
      side: SIDE[c.side],
      hospital: c.hospital,
      surgeon: surgeonName[c.surgeonId] ?? "—",
      status: c.status,
      checklistPct: checklistProgress(items).pct,
      pending: items.filter((i) => i.status === "PENDING").map((i) => i.label).slice(0, 3),
      consentSigned: !!c.consentSignedAt,
      implants: c._count.implants,
    };
  };
  const isToday = (c: (typeof cases)[number]) => (c.actualDate ?? c.plannedDate)?.getTime() === today.getTime();
  return {
    clinicName: clinic.name,
    generatedAt: new Date().toISOString(),
    today: cases.filter(isToday).map(toCase),
    upcoming: cases.filter((c) => !isToday(c)).map(toCase),
    followUpsDueToday: dueToday,
    overdueFollowUps: overdue,
  };
}
