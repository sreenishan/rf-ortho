import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { addDays, istDay } from "@/lib/dates";
import { activeComplications } from "@/clinical/complications";
import { computeDashboard, type CaseRow } from "./stats";

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Dashboard for the clinic or one surgeon, over the last 12 months or all time. No patient identities leave here. */
export async function getDashboard(ctx: Ctx, opts: { period: "12m" | "all"; surgeonId: string | null }) {
  const d = db(ctx);
  const today = istDay();
  const from = opts.period === "12m" ? ymd(addDays(today, -365)) : null;
  const [cases, requests, surgeons] = await Promise.all([
    d.surgeryCase.findMany({
      where: { actualDate: { not: null }, ...(opts.surgeonId ? { surgeonId: opts.surgeonId } : {}) },
      select: {
        id: true, procedureCode: true, procedureName: true, createdAt: true, actualDate: true, complications: true,
        implants: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, select: { brand: true, model: true, component: true } },
        followUps: { select: { dueOn: true, status: true } },
        outcomes: { where: { deletedAt: null }, select: { instrument: true, score: true, recordedOn: true } },
      },
    }),
    d.outcomeRequest.findMany({
      where: opts.surgeonId ? { surgeryCase: { surgeonId: opts.surgeonId } } : {},
      select: { createdAt: true, completedAt: true, channel: true },
    }),
    d.user.findMany({ where: { role: "DOCTOR", deletedAt: undefined }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const rows: CaseRow[] = cases.map((c) => ({
    id: c.id,
    procedureCode: c.procedureCode,
    procedureName: c.procedureName,
    advisedOn: ymd(c.createdAt),
    surgeryOn: c.actualDate ? ymd(c.actualDate) : null,
    complications: activeComplications(c.complications),
    implants: c.implants,
    followUps: c.followUps.map((f) => ({ dueOn: ymd(f.dueOn), status: f.status })),
    outcomes: c.outcomes.map((o) => ({ instrument: o.instrument, score: o.score, recordedOn: ymd(o.recordedOn) })),
  }));
  return {
    ...computeDashboard(rows, requests.map((r) => ({ createdOn: ymd(r.createdAt), completed: !!r.completedAt, channel: r.channel })), { today: ymd(today), from }),
    surgeons,
  };
}
