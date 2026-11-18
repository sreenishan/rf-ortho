import "server-only";
import { integrations } from "@/lib/integrations";
import { basePrisma } from "@/lib/db";
import { db, type Ctx } from "@/lib/scoped-db";
import { addDays, formatDay, istDay } from "@/lib/dates";
import { FOLLOW_UP_LABEL } from "@/clinical/procedures";
import { maskMobile, whatsapp, WA_BODY } from "@/adapters/whatsapp";
import type { FollowUpKind } from "@/generated/prisma/enums";
import { OUTCOME_FOLLOW_UPS, defaultInstrument } from "@/clinical/outcomes";
import { availableInstruments } from "@/features/outcomes/content";
import { sendOutcomeRequest } from "@/features/outcomes/service";

/** Actor recorded on audit rows and messages written by the scheduler (not a user id). */
export const SYSTEM_ACTOR = "system:reminders";

type ReminderTarget = {
  id: string;
  kind: FollowUpKind;
  dueOn: Date;
  patientId: string;
  patient: { name: string; mobile: string; preferredLanguage: string };
};

/** Send one follow-up reminder over WhatsApp and record it in the outbox. Caller checks consent and claims the row. */
export async function deliverFollowUpReminder(ctx: Ctx, f: ReminderTarget, clinicName: string) {
  const lang = f.patient.preferredLanguage === "hi" ? "hi" : "en";
  const params = [f.patient.name.split(" ")[0], formatDay(f.dueOn), clinicName];
  const res = await whatsapp.sendDocument({ to: `91${f.patient.mobile}`, template: "follow_up_reminder", language: lang, params });
  await db(ctx).outboundMessage.create({
    data: {
      clinicId: ctx.clinicId, createdById: ctx.userId, patientId: f.patientId, template: "follow_up_reminder", toMasked: maskMobile(f.patient.mobile),
      body: `${WA_BODY.follow_up_reminder(lang, params)} (${FOLLOW_UP_LABEL[f.kind]})`, entity: "FollowUp", entityId: f.id,
      status: res.status, providerId: res.providerId, error: res.error,
    },
  });
  return res;
}

export type ReminderRun = { clinics: number; due: number; sent: number; failed: number; skippedNoConsent: number; questionnaires: number };

/**
 * Daily job: remind patients whose post-op follow-up falls in the next `windowDays` days (IST), once per follow-up.
 * Safe to run more than once or on several servers: each follow-up is claimed with a conditional update first.
 * Patients without WhatsApp consent are left for the front desk to call (they stay in Today → follow-ups due).
 */
export async function sendDueReminders({ now = new Date(), windowDays = 2 } = {}): Promise<ReminderRun> {
  const today = istDay(now);
  const until = addDays(today, windowDays);
  const run: ReminderRun = { clinics: 0, due: 0, sent: 0, failed: 0, skippedNoConsent: 0, questionnaires: 0 };
  if (!integrations().whatsapp) return run; // WhatsApp not connected: nothing to send, nothing claimed
  const clinics = await basePrisma.clinic.findMany({ select: { id: true, name: true } });
  for (const clinic of clinics) {
    run.clinics++;
    const ctx: Ctx = { clinicId: clinic.id, userId: SYSTEM_ACTOR, role: "ASSISTANT" };
    const due = await db(ctx).followUp.findMany({
      where: {
        status: "DUE",
        reminderSentAt: null,
        dueOn: { gte: today, lte: until },
        surgeryCase: { deletedAt: null },
        patient: { deletedAt: null },
      },
      include: {
        patient: { select: { name: true, mobile: true, preferredLanguage: true, consentWhatsApp: true } },
        surgeryCase: { select: { procedureCode: true } },
      },
      orderBy: { dueOn: "asc" },
    });
    for (const f of due) {
      run.due++;
      if (!f.patient.consentWhatsApp) {
        run.skippedNoConsent++;
        continue;
      }
      // Claim: only one runner wins the row.
      const claimed = await basePrisma.followUp.updateMany({
        where: { id: f.id, clinicId: clinic.id, status: "DUE", reminderSentAt: null },
        data: { reminderSentAt: new Date() },
      });
      if (claimed.count !== 1) continue;
      try {
        const res = await deliverFollowUpReminder(ctx, f, clinic.name);
        if (res.status === "SENT") {
          await db(ctx).followUp.update({ where: { id: f.id }, data: { status: "REMINDED" } });
          run.sent++;
          // P1: from 6 weeks on, the reminder comes with the outcome questionnaire (once per follow-up).
          if ((OUTCOME_FOLLOW_UPS as readonly string[]).includes(f.kind)) {
            const already = await db(ctx).outcomeRequest.count({ where: { followUpId: f.id } });
            if (!already) {
              try {
                await sendOutcomeRequest(ctx, {
                  patientId: f.patientId, surgeryCaseId: f.surgeryCaseId, followUpId: f.id,
                  instrument: defaultInstrument(f.surgeryCase.procedureCode, availableInstruments()),
                });
                run.questionnaires++;
              } catch (e) {
                console.error("[reminders] questionnaire not sent", e instanceof Error ? e.message : "unknown error");
              }
            }
          }
        } else {
          await basePrisma.followUp.update({ where: { id: f.id }, data: { reminderSentAt: null } });
          run.failed++;
        }
      } catch (e) {
        // Release the claim so tomorrow's run (or a person) can retry.
        await basePrisma.followUp.update({ where: { id: f.id }, data: { reminderSentAt: null } });
        run.failed++;
        console.error("[reminders] send failed", e instanceof Error ? e.message : "unknown error");
      }
    }
  }
  return run;
}

const apptWhen = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const apptDay = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

export type AppointmentReminderRun = { due: number; sent: number; failed: number; skippedNoConsent: number };

/**
 * Daily job, part two: remind patients booked for tomorrow (IST), once per appointment.
 * Same rules as follow-ups: consent checked, row claimed before sending, claim released if the send fails.
 */
export async function sendAppointmentReminders({ now = new Date() } = {}): Promise<AppointmentReminderRun> {
  const tomorrow = addDays(istDay(now), 1);
  const run: AppointmentReminderRun = { due: 0, sent: 0, failed: 0, skippedNoConsent: 0 };
  if (!integrations().whatsapp) return run;
  const clinics = await basePrisma.clinic.findMany({ select: { id: true, name: true } });
  for (const clinic of clinics) {
    const ctx: Ctx = { clinicId: clinic.id, userId: SYSTEM_ACTOR, role: "ASSISTANT" };
    const d = db(ctx);
    const due = await d.appointment.findMany({
      where: { date: tomorrow, status: "BOOKED", reminderSentAt: null, patient: { deletedAt: null } },
      include: { patient: { select: { name: true, mobile: true, preferredLanguage: true, consentWhatsApp: true } } },
    });
    const doctors = await d.user.findMany({ where: { id: { in: due.map((a) => a.doctorId) }, deletedAt: undefined }, select: { id: true, name: true } });
    const doctorName = new Map(doctors.map((u) => [u.id, u.name]));
    for (const a of due) {
      run.due++;
      if (!a.patient.consentWhatsApp) {
        run.skippedNoConsent++;
        continue;
      }
      const claimed = await basePrisma.appointment.updateMany({
        where: { id: a.id, clinicId: clinic.id, status: "BOOKED", reminderSentAt: null },
        data: { reminderSentAt: new Date() },
      });
      if (claimed.count !== 1) continue;
      const lang = a.patient.preferredLanguage === "hi" ? "hi" : "en";
      const when = a.slotAt ? apptWhen.format(a.slotAt) : `${apptDay.format(a.date)}, token ${a.tokenNo}`;
      const params = [a.patient.name.split(" ")[0], when, doctorName.get(a.doctorId) ?? "the doctor", clinic.name];
      try {
        const res = await whatsapp.sendDocument({ to: `91${a.patient.mobile}`, template: "appointment_reminder", language: lang, params });
        await d.outboundMessage.create({
          data: {
            clinicId: clinic.id, createdById: SYSTEM_ACTOR, patientId: a.patientId, template: "appointment_reminder",
            toMasked: maskMobile(a.patient.mobile), body: WA_BODY.appointment_reminder(lang, params), entity: "Appointment", entityId: a.id,
            status: res.status, providerId: res.providerId, error: res.error,
          },
        });
        if (res.status !== "SENT") throw new Error(res.error ?? "not sent");
        run.sent++;
      } catch (e) {
        await basePrisma.appointment.update({ where: { id: a.id }, data: { reminderSentAt: null } });
        run.failed++;
        console.error("[reminders] appointment send failed", e instanceof Error ? e.message : "unknown error");
      }
    }
  }
  return run;
}
