"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db } from "@/lib/scoped-db";
import { defaultInstrument, type InstrumentId } from "@/clinical/outcomes";
import { availableInstruments } from "./content";
import { createOutcomeRequest, outcomePath, sendOutcomeRequest, submitOutcomeAnswers } from "./service";

const id = z.string().cuid();
const ROLES: ("DOCTOR" | "ASSISTANT")[] = ["DOCTOR", "ASSISTANT"];
const instrumentSchema = z.enum(["QUICK", "OKS", "OHS", "QDASH"]).optional();

async function caseFor(ctx: Parameters<typeof db>[0], caseId: string) {
  return db(ctx).surgeryCase.findFirstOrThrow({
    where: { id: id.parse(caseId) },
    select: { id: true, patientId: true, procedureCode: true, patient: { select: { preferredLanguage: true } } },
  });
}

function pick(instrument: InstrumentId | undefined, procedureCode: string) {
  const available = availableInstruments();
  if (instrument && !available.includes(instrument)) throw new Error("That questionnaire is not installed");
  return instrument ?? defaultInstrument(procedureCode, available);
}

/** Send the questionnaire link on WhatsApp (staff). */
export async function sendOutcomeQuestionnaire(caseId: string, instrument?: InstrumentId) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const c = await caseFor(ctx, caseId);
    const res = await sendOutcomeRequest(ctx, { patientId: c.patientId, surgeryCaseId: c.id, instrument: pick(instrumentSchema.parse(instrument), c.procedureCode) });
    revalidatePath(`/surgeries/${c.id}`);
    return { sentTo: res.sentTo };
  });
}

/** Open the questionnaire on this device for the patient to fill in at the clinic (tablet hand-over). */
export async function openOutcomeInClinic(caseId: string, instrument?: InstrumentId) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const c = await caseFor(ctx, caseId);
    const { token } = await createOutcomeRequest(ctx, {
      patientId: c.patientId, surgeryCaseId: c.id, instrument: pick(instrumentSchema.parse(instrument), c.procedureCode),
      channel: "IN_CLINIC", language: c.patient.preferredLanguage === "hi" ? "hi" : "en",
    });
    revalidatePath(`/surgeries/${c.id}`);
    return { path: outcomePath(token) };
  });
}

const answersSchema = z.record(z.string().max(40), z.number().int().min(-10).max(100).nullable()).refine((a) => Object.keys(a).length <= 40);

/** Public: the patient submits answers with their link token. No session; the token is the only credential. */
export async function submitOutcome(token: string, answers: Record<string, number | null>) {
  return run(async () => {
    const t = z.string().min(20).max(64).parse(token);
    await submitOutcomeAnswers(t, answersSchema.parse(answers));
    return null;
  });
}
