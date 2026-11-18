import { COMPLICATION_LABEL, type Complication, type ComplicationType } from "@/clinical/complications";
import { INSTRUMENTS, instrumentName, type InstrumentId } from "@/clinical/outcomes";

/**
 * Surgeon dashboard numbers (P1), computed from plain rows so the logic is unit-testable and independent of the DB.
 * A clinic does a few hundred cases a year, so aggregating in memory is simpler and fast enough.
 */
export type CaseRow = {
  id: string;
  procedureCode: string;
  procedureName: string;
  advisedOn: string; // YYYY-MM-DD (case created)
  surgeryOn: string | null; // YYYY-MM-DD
  complications: Complication[];
  implants: { brand: string; model: string; component: string | null }[];
  followUps: { dueOn: string; status: string }[];
  outcomes: { instrument: string; score: number; recordedOn: string }[];
};
export type RequestRow = { createdOn: string; completed: boolean; channel: string };

export const BUCKETS = ["Pre-op", "6 wk", "3 mo", "6 mo", "1 yr"] as const;
export type Bucket = (typeof BUCKETS)[number];

/** Which follow-up window a score belongs to, by days after surgery. */
export function bucketFor(daysAfter: number): Bucket {
  if (daysAfter <= 0) return "Pre-op";
  if (daysAfter <= 75) return "6 wk";
  if (daysAfter <= 135) return "3 mo";
  if (daysAfter <= 270) return "6 mo";
  return "1 yr";
}

const MAIN_COMPONENT = /femoral comp|acetabular|cup|stem|plate|nail|button|fixation|cage|rod/i;
const MINOR_COMPONENT = /insert|liner|head|screw|bolt|cement|washer/i;

const days = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

export function computeDashboard(cases: CaseRow[], requests: RequestRow[], opts: { today: string; from: string | null }) {
  const inPeriod = (d: string | null) => !!d && (!opts.from || d >= opts.from) && d <= opts.today;
  const operated = cases.filter((c) => inPeriod(c.surgeryOn));

  // Headline numbers
  const withCx = operated.filter((c) => c.complications.length > 0);
  const major = operated.filter((c) => c.complications.some((x) => x.severity === "major"));
  const dueFollowUps = operated.flatMap((c) => c.followUps).filter((f) => f.dueOn < opts.today && f.status !== "CANCELLED");
  const attended = dueFollowUps.filter((f) => f.status === "DONE");
  const sent = requests.filter((r) => r.channel === "WHATSAPP" && inPeriod(r.createdOn));
  const waits = operated.map((c) => days(c.advisedOn, c.surgeryOn!)).filter((d) => d >= 0);

  const kpis = {
    operations: operated.length,
    complicationRate: operated.length ? withCx.length / operated.length : null,
    casesWithComplication: withCx.length,
    majorCases: major.length,
    followUpAttendance: dueFollowUps.length ? attended.length / dueFollowUps.length : null,
    followUpsDue: dueFollowUps.length,
    responseRate: sent.length ? sent.filter((r) => r.completed).length / sent.length : null,
    questionnairesSent: sent.length,
    medianWaitDays: median(waits),
  };

  // By procedure
  const byProc = new Map<string, { code: string; name: string; n: number; complications: number }>();
  for (const c of operated) {
    const e = byProc.get(c.procedureCode) ?? { code: c.procedureCode, name: c.procedureName, n: 0, complications: 0 };
    e.n++;
    if (c.complications.length) e.complications++;
    byProc.set(c.procedureCode, e);
  }
  const byProcedure = [...byProc.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));

  // Monthly volume: the last 12 calendar months ending this month (always 12 bars, zeros included).
  const [ty, tm] = opts.today.split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(ty, tm - 1 - (11 - i), 1));
    return d.toISOString().slice(0, 7);
  });
  const monthly = months.map((m) => ({ month: m, n: cases.filter((c) => c.surgeryOn?.startsWith(m)).length }));

  // Complications by type (counting events, not cases)
  const byType = new Map<ComplicationType, { type: ComplicationType; label: string; n: number; major: number }>();
  for (const c of operated) for (const x of c.complications) {
    const e = byType.get(x.type) ?? { type: x.type, label: COMPLICATION_LABEL[x.type] ?? x.type, n: 0, major: 0 };
    e.n++;
    if (x.severity === "major") e.major++;
    byType.set(x.type, e);
  }
  const complicationsByType = [...byType.values()].sort((a, b) => b.n - a.n);
  const recentComplications = operated
    .flatMap((c) => c.complications.map((x) => ({ caseId: c.id, procedureName: c.procedureName, ...x })))
    .sort((a, b) => b.on.localeCompare(a.on))
    .slice(0, 8);

  // Outcomes per implant: the case's defining component (femoral component, cup, stem, plate, nail, fixation),
  // not the insert, liner, screws or cement logged alongside it.
  const mainImplant = (list: CaseRow["implants"]) =>
    list.find((i) => MAIN_COMPONENT.test(`${i.component ?? ""} ${i.model}`)) ?? list.find((i) => !MINOR_COMPONENT.test(`${i.component ?? ""} ${i.model}`)) ?? list[0];
  type Agg = { key: string; brand: string; model: string; cases: Set<string>; complications: number; scores: Map<string, Map<Bucket, number[]>> };
  const byImplant = new Map<string, Agg>();
  for (const c of operated) {
    const main = mainImplant(c.implants);
    if (!main) continue;
    const key = `${main.brand} ${main.model}`;
    const a = byImplant.get(key) ?? { key, brand: main.brand, model: main.model, cases: new Set(), complications: 0, scores: new Map() };
    a.cases.add(c.id);
    if (c.complications.length) a.complications++;
    for (const o of c.outcomes) {
      const b = bucketFor(days(c.surgeryOn!, o.recordedOn));
      const per = a.scores.get(o.instrument) ?? new Map<Bucket, number[]>();
      per.set(b, [...(per.get(b) ?? []), o.score]);
      a.scores.set(o.instrument, per);
    }
    byImplant.set(key, a);
  }
  const implants = [...byImplant.values()]
    .map((a) => ({
      key: a.key,
      brand: a.brand,
      model: a.model,
      cases: a.cases.size,
      complications: a.complications,
      outcomes: [...a.scores.entries()].map(([instrument, per]) => ({
        instrument,
        name: instrumentName(instrument),
        higherIsBetter: INSTRUMENTS[instrument as InstrumentId]?.higherIsBetter ?? (instrument === "OKS" || instrument === "OHS"),
        range: (INSTRUMENTS[instrument as InstrumentId]?.range ?? [0, 10]) as [number, number],
        points: BUCKETS.map((b) => ({ bucket: b, mean: round1(mean(per.get(b) ?? [])), n: (per.get(b) ?? []).length })),
      })),
    }))
    .sort((a, b) => b.cases - a.cases || a.key.localeCompare(b.key));

  return { kpis, byProcedure, monthly, complicationsByType, recentComplications, implants };
}

export type Dashboard = ReturnType<typeof computeDashboard>;
