import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { INSTRUMENTS, defaultInstrument, instrumentName, type InstrumentId } from "@/clinical/outcomes";
import { availableInstruments } from "./content";

export type CaseOutcomes = Awaited<ReturnType<typeof getCaseOutcomes>>;

/** Scores over time for a case, plus questionnaires sent and still waiting. */
export async function getCaseOutcomes(ctx: Ctx, caseId: string, procedureCode: string) {
  const d = db(ctx);
  const [scores, pending] = await Promise.all([
    d.outcomeScore.findMany({ where: { surgeryCaseId: caseId }, orderBy: { recordedOn: "asc" } }),
    d.outcomeRequest.findMany({
      where: { surgeryCaseId: caseId, completedAt: null, expiresAt: { gt: new Date() }, channel: "WHATSAPP" },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, instrument: true, createdAt: true },
    }),
  ]);
  const available = availableInstruments();
  return {
    scores: scores.map((s) => ({
      id: s.id,
      instrument: s.instrument,
      name: instrumentName(s.instrument),
      score: s.score,
      recordedOn: s.recordedOn.toISOString().slice(0, 10),
      range: (INSTRUMENTS[s.instrument as InstrumentId]?.range ?? [0, 10]) as [number, number],
      higherIsBetter: INSTRUMENTS[s.instrument as InstrumentId]?.higherIsBetter ?? false,
      viaPatient: s.createdById.startsWith("patient-link:"),
    })),
    pending: pending.map((p) => ({ id: p.id, name: instrumentName(p.instrument), sentAt: p.createdAt.toISOString() })),
    available: available.map((i) => ({ id: i, name: INSTRUMENTS[i].name })),
    defaultInstrument: defaultInstrument(procedureCode, available),
  };
}
