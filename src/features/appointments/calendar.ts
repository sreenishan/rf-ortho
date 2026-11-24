import "server-only";
import type { AppointmentKind, AppointmentStatus, Sex } from "@/generated/prisma/enums";
import { db, type Ctx } from "@/lib/scoped-db";
import { addDays, ageFromDob, istDay } from "@/lib/dates";

export type CalendarAppt = {
  id: string;
  /** YYYY-MM-DD (IST calendar day) */
  day: string;
  slotAt: string | null;
  tokenNo: number;
  kind: AppointmentKind;
  status: AppointmentStatus;
  reason: string | null;
  doctorId: string;
  doctorName: string;
  patient: { id: string; name: string; uhid: string; age: number | null; sex: Sex };
};

export type CalendarWeek = {
  /** Monday of the week, YYYY-MM-DD */
  start: string;
  today: string;
  days: { day: string; appts: CalendarAppt[] }[];
};

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Monday on or before `d` (UTC-midnight IST day). */
export function mondayOf(d: Date): Date {
  const dow = (d.getUTCDay() + 6) % 7; // Mon = 0
  return addDays(d, -dow);
}

/** Parse ?week=YYYY-MM-DD (any day in the week); falls back to this week. */
export function weekStartFrom(param: string | undefined): Date {
  const m = param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? new Date(`${param}T00:00:00Z`) : null;
  return mondayOf(m && !Number.isNaN(m.getTime()) ? m : istDay());
}

/** All appointments in the 7 days from `start`, optionally for one doctor. Cancelled ones are left out. */
export async function getWeek(ctx: Ctx, start: Date, doctorId?: string): Promise<CalendarWeek> {
  const end = addDays(start, 7);
  const rows = await db(ctx).appointment.findMany({
    where: {
      date: { gte: start, lt: end },
      status: { not: "CANCELLED" },
      ...(doctorId ? { doctorId } : {}),
    },
    orderBy: [{ date: "asc" }, { slotAt: { sort: "asc", nulls: "last" } }, { tokenNo: "asc" }],
    select: {
      id: true, date: true, slotAt: true, tokenNo: true, kind: true, status: true, reason: true, doctorId: true,
      patient: { select: { id: true, name: true, uhid: true, dob: true, sex: true } },
    },
  });
  const doctorIds = [...new Set(rows.map((r) => r.doctorId))];
  const doctors = doctorIds.length
    ? await db(ctx).user.findMany({ where: { id: { in: doctorIds } }, select: { id: true, name: true } })
    : [];
  const doctorName = new Map(doctors.map((d) => [d.id, d.name]));

  const days = Array.from({ length: 7 }, (_, i) => ({ day: ymd(addDays(start, i)), appts: [] as CalendarAppt[] }));
  for (const r of rows) {
    const day = ymd(r.date);
    days.find((d) => d.day === day)?.appts.push({
      id: r.id,
      day,
      slotAt: r.slotAt?.toISOString() ?? null,
      tokenNo: r.tokenNo,
      kind: r.kind,
      status: r.status,
      reason: r.reason,
      doctorId: r.doctorId,
      doctorName: doctorName.get(r.doctorId) ?? "",
      patient: { id: r.patient.id, name: r.patient.name, uhid: r.patient.uhid, age: ageFromDob(r.patient.dob), sex: r.patient.sex },
    });
  }
  return { start: ymd(start), today: ymd(istDay()), days };
}
