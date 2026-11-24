import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { addDays, formatDayShort, istDay } from "@/lib/dates";
import { CONSENT_NOTICE_VERSION } from "@/clinical/consent-notice";
import type { PatientAlert } from "@/components/patient/patient-banner";
import type { PatientProfile } from "./queries";

const OPEN_CASE = new Set(["ADVISED", "PRE_OP", "SCHEDULED"]);

/**
 * Clinical alerts for the patient banner. Read-only and derived from the profile the page already loaded,
 * plus one cheap count (visits seen in the last 30 days with no valid receipt). Most urgent first.
 */
export async function getPatientAlerts(ctx: Ctx, profile: PatientProfile): Promise<PatientAlert[]> {
  const today = istDay();
  const t = today.getTime();
  const { patient, surgeries, events, clinical } = profile;
  const danger: PatientAlert[] = [];
  const warning: PatientAlert[] = [];
  const info: PatientAlert[] = [];

  // Consent (DPDP): required consents missing, never recorded, or given against an older notice.
  if (!patient.consent.treatment || !patient.consent.dataProcessing) danger.push({ tone: "danger", label: "Consent missing" });
  else if (!patient.consent.capturedAt) warning.push({ tone: "warning", label: "Consent not recorded" });
  else if (patient.consent.version && patient.consent.version !== CONSENT_NOTICE_VERSION) info.push({ tone: "neutral", label: "Consent notice updated" });

  // Follow-ups: past due and still open, or marked missed.
  const followUps = events.filter((e) => e.type === "followup");
  const overdue = followUps.filter((e) => e.status === "DUE" && new Date(e.at).getTime() < t).length;
  const missed = followUps.filter((e) => e.status === "MISSED").length;
  if (overdue) danger.push({ tone: "danger", label: overdue === 1 ? "Follow-up overdue" : `${overdue} follow-ups overdue` });
  if (missed) warning.push({ tone: "warning", label: missed === 1 ? "Missed follow-up" : `${missed} missed follow-ups` });

  // Open surgical cases: upcoming date, pre-op checklist still pending.
  for (const s of surgeries.filter((c) => OPEN_CASE.has(c.status))) {
    const planned = s.plannedDate ? new Date(s.plannedDate) : null;
    const days = planned ? Math.round((planned.getTime() - t) / 86_400_000) : null;
    if (planned && days !== null && days < 0) {
      warning.push({ tone: "warning", label: `Surgery date passed · ${formatDayShort(planned)}` });
    } else if (planned) {
      const when = days === 0 ? "today" : days === 1 ? "tomorrow" : days !== null && days < 7 ? `in ${days} days` : formatDayShort(planned);
      info.push({ tone: "brand", label: `Surgery ${when} · ${s.procedureName}` });
    } else {
      info.push({ tone: "brand", label: `Surgery ${s.status === "ADVISED" ? "advised" : "planned"} · ${s.procedureName}` });
    }
    if (s.status !== "ADVISED" && s.checklistPct < 100) {
      const soon = days !== null && days <= 1;
      (soon ? danger : warning).push({ tone: soon ? "danger" : "warning", label: `Pre-op checklist ${s.checklistPct}%` });
    }
  }

  // Consults left unsigned from an earlier day (today's draft is normal mid-consult).
  if (clinical) {
    const drafts = events.filter((e) => e.type === "visit" && e.status === "DRAFT" && new Date(e.at).getTime() < t).length;
    if (drafts) warning.push({ tone: "warning", label: drafts === 1 ? "Unsigned consult" : `${drafts} unsigned consults` });
  }

  // Fees: visits marked seen in the last 30 days without a (non-void) receipt — same rule as Today's "Receipt" button.
  const unpaid = await db(ctx).appointment.count({
    where: {
      patientId: patient.id,
      status: "DONE",
      date: { gte: addDays(today, -30), lte: today },
      receipts: { none: { voidedAt: null } },
    },
  });
  if (unpaid) warning.push({ tone: "warning", label: unpaid === 1 ? "Fee pending" : `Fees pending · ${unpaid} visits` });

  if (!patient.consent.whatsApp) info.push({ tone: "neutral", label: "No WhatsApp" });

  // Labels key the rendered list, so keep them unique.
  const seen = new Set<string>();
  return [...danger, ...warning, ...info].filter((a) => !seen.has(a.label) && seen.add(a.label));
}
