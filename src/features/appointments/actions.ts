"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { run } from "@/lib/action";
import { requireActionUser } from "@/lib/auth/session";
import { db, stamp } from "@/lib/scoped-db";
import { can } from "@/lib/rbac";
import { TEMPLATE_BY_REGION } from "@/clinical/templates";
import { book, enqueue } from "./service";
import type { AppointmentStatus, Region } from "@/generated/prisma/enums";

const id = z.string().cuid();

const STATUS_TIMESTAMP: Partial<Record<AppointmentStatus, "checkedInAt" | "calledAt" | "completedAt">> = {
  WAITING: "checkedInAt",
  IN_CONSULT: "calledAt",
  DONE: "completedAt",
};

/** Move a token through the queue. Returns the previous status so the UI can offer undo. */
export async function setAppointmentStatus(appointmentId: string, status: AppointmentStatus) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const apptId = id.parse(appointmentId);
    const s = z.enum(["BOOKED", "WAITING", "IN_CONSULT", "DONE", "NO_SHOW", "CANCELLED"]).parse(status);
    const d = db(ctx);
    const prev = await d.appointment.findFirstOrThrow({ where: { id: apptId }, select: { status: true } });
    const ts = STATUS_TIMESTAMP[s];
    await d.appointment.update({
      where: { id: apptId },
      data: { status: s, ...(ts ? { [ts]: new Date() } : {}) },
    });
    revalidatePath("/today");
    return { previous: prev.status };
  });
}

/** Call the patient in and open (or resume) their consult. Returns the encounter id. */
export async function startConsult(appointmentId: string) {
  return run(async () => {
    const { ctx, user } = await requireActionUser();
    if (!can.editEncounterDraft(user.role)) throw new Error("Only doctors and assistants can start a consult");
    const apptId = id.parse(appointmentId);
    const d = db(ctx);
    const appt = await d.appointment.findFirstOrThrow({
      where: { id: apptId },
      include: { encounter: { select: { id: true } } },
    });
    if (appt.status !== "IN_CONSULT") {
      await d.appointment.update({ where: { id: apptId }, data: { status: "IN_CONSULT", calledAt: new Date() } });
    }
    if (appt.encounter) return { encounterId: appt.encounter.id };

    // Default the template to the doctor's last region for this patient, else the doctor's favourite region.
    const last = await d.encounter.findFirst({
      where: { patientId: appt.patientId },
      orderBy: { date: "desc" },
      select: { region: true },
    });
    const prefs = (user.preferences ?? {}) as { defaultRegion?: Region };
    const region: Region = last?.region ?? prefs.defaultRegion ?? "KNEE";
    const tmpl = TEMPLATE_BY_REGION[region];
    const enc = await d.encounter.create({
      data: {
        ...stamp(ctx),
        patientId: appt.patientId,
        doctorId: appt.doctorId,
        appointmentId: appt.id,
        chiefComplaint: appt.reason,
        region,
        templateId: tmpl.id,
        templateVersion: tmpl.version,
      },
    });
    revalidatePath("/today");
    return { encounterId: enc.id };
  });
}

const walkIn = z.object({
  patientId: id,
  doctorId: id,
  kind: z.enum(["WALK_IN", "SCHEDULED", "FOLLOW_UP"]).default("WALK_IN"),
  reason: z.string().trim().max(120).optional(),
});

/** Add a patient to today’s queue with the next token for that doctor. */
export async function addToQueue(input: z.input<typeof walkIn>) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const v = walkIn.parse(input);
    const appt = await enqueue(ctx, v);
    revalidatePath("/today");
    return { tokenNo: appt.tokenNo };
  });
}

const bookSchema = z.object({
  patientId: id,
  doctorId: id,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 10:30").nullable().optional(),
  kind: z.enum(["SCHEDULED", "FOLLOW_UP"]).default("SCHEDULED"),
  reason: z.string().trim().max(120).optional(),
});
export type BookInput = z.input<typeof bookSchema>;

/** Book a future appointment (front desk, assistant or doctor). */
export async function bookAppointment(input: BookInput) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const v = bookSchema.parse(input);
    const appt = await book(ctx, { ...v, date: new Date(`${v.date}T00:00:00Z`), time: v.time ?? null, reason: v.reason || undefined });
    revalidatePath(`/patients/${v.patientId}`);
    return { id: appt.id, tokenNo: appt.tokenNo };
  });
}

/** Cancel a booked appointment. Returns enough for an undo toast (rebooking restores status BOOKED). */
export async function cancelAppointment(appointmentId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const d = db(ctx);
    const a = await d.appointment.findFirstOrThrow({ where: { id: id.parse(appointmentId) }, select: { id: true, status: true, patientId: true } });
    if (a.status !== "BOOKED") throw new Error("Only booked appointments can be cancelled here");
    await d.appointment.update({ where: { id: a.id }, data: { status: "CANCELLED" } });
    revalidatePath(`/patients/${a.patientId}`);
    return { previous: a.status };
  });
}
