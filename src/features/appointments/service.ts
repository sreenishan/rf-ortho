import "server-only";
import { db, stamp, type Ctx } from "@/lib/scoped-db";
import { addDays, istDay } from "@/lib/dates";
import type { AppointmentKind } from "@/generated/prisma/enums";

/** Give the patient the next token for that doctor today. Used by the queue sheet and by registration. */
export async function enqueue(ctx: Ctx, input: { patientId: string; doctorId: string; kind: AppointmentKind; reason?: string }) {
  const d = db(ctx);
  const today = istDay();
  const existing = await d.appointment.findFirst({
    where: { patientId: input.patientId, date: today, status: { notIn: ["DONE", "NO_SHOW", "CANCELLED"] } },
    select: { tokenNo: true },
  });
  if (existing) throw new Error(`Already in today’s queue (token ${existing.tokenNo})`);
  const doctor = await d.user.findFirst({ where: { id: input.doctorId, role: "DOCTOR" }, select: { id: true } });
  if (!doctor) throw new Error("Choose a doctor");
  return createWithNextToken(ctx, {
    patientId: input.patientId, doctorId: input.doctorId, date: today, kind: input.kind,
    status: "WAITING", reason: input.reason, checkedInAt: new Date(),
  });
}

type NewAppointment = {
  patientId: string; doctorId: string; date: Date; kind: AppointmentKind; status: "WAITING" | "BOOKED";
  reason?: string; checkedInAt?: Date; slotAt?: Date | null;
};

/** Insert with the doctor's next token number for that day; retries if two desks race for the same number. */
async function createWithNextToken(ctx: Ctx, data: NewAppointment) {
  const d = db(ctx);
  for (let attempt = 0; ; attempt++) {
    // Include soft-deleted rows: the unique (doctor, date, token) index still covers them.
    const max = await d.appointment.aggregate({
      where: { doctorId: data.doctorId, date: data.date, deletedAt: undefined },
      _max: { tokenNo: true },
    });
    try {
      return await d.appointment.create({ data: { ...stamp(ctx), ...data, tokenNo: (max._max.tokenNo ?? 0) + 1 } });
    } catch (e) {
      if (attempt >= 2) throw e;
    }
  }
}

/**
 * Book a future visit. The token for that day is reserved now (walk-ins on the day continue the numbering), the
 * row stays BOOKED until the front desk checks the patient in, and the reminder job messages the patient the day before.
 */
export async function book(
  ctx: Ctx,
  input: { patientId: string; doctorId: string; date: Date; time: string | null; kind: AppointmentKind; reason?: string },
) {
  const d = db(ctx);
  const today = istDay();
  if (input.date <= today) throw new Error("Pick a date after today. For today, give a token instead.");
  if (input.date > addDays(today, 366)) throw new Error("Bookings can be up to a year ahead");
  const clash = await d.appointment.findFirst({
    where: { patientId: input.patientId, date: input.date, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
    select: { tokenNo: true },
  });
  if (clash) throw new Error(`Already booked that day (token ${clash.tokenNo})`);
  const doctor = await d.user.findFirst({ where: { id: input.doctorId, role: "DOCTOR", active: true }, select: { id: true } });
  if (!doctor) throw new Error("Choose a doctor");
  // "HH:MM" in IST → UTC instant.
  const slotAt = input.time ? new Date(`${input.date.toISOString().slice(0, 10)}T${input.time}:00+05:30`) : null;
  return createWithNextToken(ctx, {
    patientId: input.patientId, doctorId: input.doctorId, date: input.date, kind: input.kind, status: "BOOKED", reason: input.reason, slotAt,
  });
}
