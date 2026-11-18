import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { basePrisma } from "@/lib/db";
import { db, stamp, writeAudit, type Ctx } from "@/lib/scoped-db";
import { istDay } from "@/lib/dates";
import { maskMobile, whatsapp, WA_BODY } from "@/adapters/whatsapp";
import { INSTRUMENTS, scoreOutcome, type Answers, type InstrumentId } from "@/clinical/outcomes";
import { loadInstrument } from "./content";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const DAY = 86_400_000;

/** Public path for a token. The token is random and single-use; it carries no patient data. */
export const outcomePath = (token: string) => `/s/${token}`;
const appUrl = () =>
  (process.env.APP_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).replace(/\/$/, "");

export async function createOutcomeRequest(
  ctx: Ctx,
  input: { patientId: string; surgeryCaseId?: string | null; followUpId?: string | null; instrument: InstrumentId; channel: "WHATSAPP" | "IN_CLINIC"; language: "en" | "hi" },
) {
  if (!loadInstrument(input.instrument)) throw new Error(`${INSTRUMENTS[input.instrument].name} is not installed`);
  const token = randomBytes(24).toString("base64url");
  const req = await db(ctx).outcomeRequest.create({
    data: {
      ...stamp(ctx),
      patientId: input.patientId,
      surgeryCaseId: input.surgeryCaseId ?? null,
      followUpId: input.followUpId ?? null,
      instrument: input.instrument,
      language: input.language,
      channel: input.channel,
      tokenHash: hash(token),
      // A link on the patient's phone stays open two weeks; a tablet hand-over in clinic only for the day.
      expiresAt: new Date(Date.now() + (input.channel === "IN_CLINIC" ? 1 : 14) * DAY),
    },
  });
  return { token, request: req };
}

/** Send a questionnaire link on WhatsApp. The Outbox keeps the message with the link masked (staff can't reuse it). */
export async function sendOutcomeRequest(
  ctx: Ctx,
  input: { patientId: string; surgeryCaseId?: string | null; followUpId?: string | null; instrument: InstrumentId },
) {
  const d = db(ctx);
  const p = await d.patient.findFirstOrThrow({ where: { id: input.patientId }, select: { name: true, mobile: true, preferredLanguage: true, consentWhatsApp: true } });
  if (!p.consentWhatsApp) throw new Error("Patient has not consented to WhatsApp messages");
  const lang = p.preferredLanguage === "hi" ? "hi" : "en";
  const { token, request } = await createOutcomeRequest(ctx, { ...input, channel: "WHATSAPP", language: lang });
  const clinic = await d.clinic.findFirstOrThrow({ select: { name: true } });
  const first = p.name.split(" ")[0];
  const res = await whatsapp.sendDocument({
    to: `91${p.mobile}`, template: "outcome_request", language: lang, params: [first, clinic.name, `${appUrl()}${outcomePath(token)}`],
  });
  await d.outboundMessage.create({
    data: {
      ...stamp(ctx), patientId: input.patientId, template: "outcome_request", toMasked: maskMobile(p.mobile),
      body: WA_BODY.outcome_request(lang, [first, clinic.name, "[private link]"]), entity: "OutcomeRequest", entityId: request.id,
      status: res.status, providerId: res.providerId, error: res.error,
    },
  });
  if (res.status !== "SENT") throw new Error("WhatsApp did not accept the message");
  return { requestId: request.id, sentTo: maskMobile(p.mobile) };
}

export type OpenRequest =
  | { state: "open"; id: string; instrument: InstrumentId; language: "en" | "hi"; firstName: string; clinicName: string }
  | { state: "done" | "expired" | "invalid" };

/** Resolve a public token (no session). Never returns more than a first name and the clinic's name. */
export async function findRequest(token: string): Promise<OpenRequest> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return { state: "invalid" };
  const r = await basePrisma.outcomeRequest.findUnique({
    where: { tokenHash: hash(token) },
    include: { patient: { select: { name: true, deletedAt: true } }, clinic: { select: { name: true } } },
  });
  if (!r || r.patient.deletedAt) return { state: "invalid" };
  if (r.completedAt) return { state: "done" };
  if (r.expiresAt < new Date()) return { state: "expired" };
  return { state: "open", id: r.id, instrument: r.instrument as InstrumentId, language: r.language === "hi" ? "hi" : "en", firstName: r.patient.name.split(" ")[0], clinicName: r.clinic.name };
}

/**
 * Record the patient's answers. Single use: the request is claimed with a conditional update inside the
 * transaction, so a double tap or a replayed link can't create a second score.
 */
export async function submitOutcomeAnswers(token: string, answers: Answers) {
  const open = await findRequest(token);
  if (open.state !== "open") throw new Error(open.state === "done" ? "Already submitted. Thank you!" : "This link has expired. Please ask the clinic for a new one.");
  const content = loadInstrument(open.instrument);
  if (!content) throw new Error("This questionnaire is no longer available");
  // Only known items, only allowed values.
  const clean: Answers = {};
  for (const item of content.items) {
    const v = answers[item.id];
    if (v === undefined || v === null) continue;
    const ok = item.kind === "scale" ? Number.isInteger(v) && v >= item.min && v <= item.max : item.choices.some((c) => c.value === v);
    if (!ok) throw new Error("Please check your answers");
    clean[item.id] = v;
  }
  const score = scoreOutcome(open.instrument, clean, content.items.map((i) => i.id));
  if (score === null) throw new Error("Please answer all the questions");

  const r = await basePrisma.outcomeRequest.findUniqueOrThrow({ where: { tokenHash: hash(token) } });
  const actor = `patient-link:${r.id}`;
  const scoreRow = await basePrisma.$transaction(async (tx) => {
    const claimed = await tx.outcomeRequest.updateMany({ where: { id: r.id, completedAt: null }, data: { completedAt: new Date() } });
    if (claimed.count !== 1) throw new Error("Already submitted. Thank you!");
    const s = await tx.outcomeScore.create({
      data: {
        clinicId: r.clinicId, patientId: r.patientId, surgeryCaseId: r.surgeryCaseId, instrument: r.instrument,
        score, answers: clean, recordedOn: istDay(), createdById: actor,
      },
    });
    await tx.outcomeRequest.update({ where: { id: r.id }, data: { outcomeScoreId: s.id } });
    return s;
  });
  await writeAudit({ clinicId: r.clinicId, userId: actor, role: "ASSISTANT" }, "CREATE", "OutcomeScore", scoreRow.id, r.patientId, { via: r.channel.toLowerCase() });
  return { score };
}
