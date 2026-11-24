import type { Metadata } from "next";
import Link from "next/link";
import { Activity, AlertTriangle, CalendarCheck2, ClipboardCheck, Hourglass } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getDashboard } from "@/features/dashboard/queries";
import { BUCKETS } from "@/features/dashboard/stats";
import { PageHeader, Pill, StatTile } from "@/components/patterns/misc";
import { SectionCard } from "@/components/patterns/section-card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });

/** Surgeon dashboard (P1). Doctors only; aggregate numbers, no patient identities. */
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ period?: string; surgeon?: string }> }) {
  const { user, ctx } = await requireUser(["DOCTOR"]);
  const sp = await searchParams;
  const period = sp.period === "all" ? "all" : "12m";
  const mine = sp.surgeon === "me";
  const data = await getDashboard(ctx, { period, surgeonId: mine ? user.id : null });
  const k = data.kpis;
  const maxProc = Math.max(1, ...data.byProcedure.map((p) => p.n));
  const maxMonth = Math.max(1, ...data.monthly.map((m) => m.n));
  const maxType = Math.max(1, ...data.complicationsByType.map((t) => t.n));
  const href = (o: { period?: string; surgeon?: string }) => {
    const q = new URLSearchParams({ period: o.period ?? period, surgeon: o.surgeon ?? (mine ? "me" : "all") });
    return `/dashboard?${q}`;
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <PageHeader
        title="Surgeon dashboard"
        subtitle={`${mine ? "Your cases" : "All surgeons"} · ${period === "12m" ? "last 12 months" : "all time"}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Segmented label="Period" items={[{ href: href({ period: "12m" }), label: "12 months", on: period === "12m" }, { href: href({ period: "all" }), label: "All time", on: period === "all" }]} />
            <Segmented label="Surgeon" items={[{ href: href({ surgeon: "all" }), label: "All", on: !mine }, { href: href({ surgeon: "me" }), label: "Mine", on: mine }]} />
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
        <StatTile label="Operations" value={k.operations} icon={Activity} tone="brand" hint={k.medianWaitDays !== null ? `median wait ${Math.round(k.medianWaitDays)} days` : undefined} />
        <StatTile label="Complication rate" value={pct(k.complicationRate)} icon={AlertTriangle} tone={k.majorCases ? "danger" : k.casesWithComplication ? "warning" : "success"} hint={`${k.casesWithComplication} cases · ${k.majorCases} major`} />
        <StatTile label="Follow-up attendance" value={pct(k.followUpAttendance)} icon={CalendarCheck2} tone="neutral" hint={`of ${k.followUpsDue} due so far`} />
        <StatTile label="Questionnaires answered" value={pct(k.responseRate)} icon={ClipboardCheck} tone="neutral" hint={`${k.questionnairesSent} sent on WhatsApp`} />
        <div className="col-span-2 lg:col-span-1">
          <StatTile label="Procedures" value={data.byProcedure.length} icon={Hourglass} tone="neutral" hint={data.byProcedure[0] ? `most: ${data.byProcedure[0].name}` : "none yet"} />
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <SectionCard title="Operations by procedure" count={k.operations || undefined}>
          <div className="px-4 py-4 md:px-5">
            {data.byProcedure.length === 0 ? <Empty /> : (
              <ul className="grid gap-2.5">
                {data.byProcedure.map((p) => (
                  <li key={p.code} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                    <span className="truncate text-foreground">{p.name}</span>
                    <span className="h-2.5 rounded-full bg-surface-sunken" aria-hidden><span className="block h-2.5 rounded-full bg-brand" style={{ width: `${(p.n / maxProc) * 100}%` }} /></span>
                    <span className="num w-16 text-right"><b className="font-semibold text-navy">{p.n}</b>{p.complications ? <span className="text-warning"> · {p.complications}⚠</span> : null}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Monthly volume (12 months)">
          <div className="px-4 py-4 md:px-5">
            <div className="relative flex h-40 items-end gap-1.5" role="img" aria-label={`Operations per month: ${data.monthly.map((m) => `${monthFmt.format(new Date(`${m.month}-01T00:00:00Z`))} ${m.n}`).join(", ")}`}>
              {/* Light gridlines behind the bars (top of the bar area = busiest month) */}
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-5 bottom-5 flex flex-col justify-between">
                {[0, 1, 2, 3].map((g) => <span key={g} className="block border-t border-dashed border-border/70" />)}
              </div>
              {data.monthly.map((m) => (
                <div key={m.month} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className="num text-caption font-medium text-muted-foreground">{m.n || ""}</span>
                  <span className="w-full max-w-8 rounded-t-[6px] bg-brand" style={{ height: `${(m.n / maxMonth) * 100}%`, minHeight: m.n ? 4 : 0 }} />
                  <span className="text-caption text-muted-foreground">{monthFmt.format(new Date(`${m.month}-01T00:00:00Z`)).slice(0, 3)}</span>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Complications" count={data.complicationsByType.reduce((s, t) => s + t.n, 0) || undefined}>
          <div className="grid gap-4 px-4 py-4 md:px-5">
            {data.complicationsByType.length === 0 ? <p className="text-sm text-muted-foreground">None recorded in this period.</p> : (
              <>
                <ul className="grid gap-2.5">
                  {data.complicationsByType.map((t) => (
                    <li key={t.type} className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                      <span className="truncate text-foreground">{t.label}</span>
                      <span className="h-2.5 rounded-full bg-surface-sunken" aria-hidden><span className={cn("block h-2.5 rounded-full", t.major ? "bg-danger" : "bg-warning")} style={{ width: `${(t.n / maxType) * 100}%` }} /></span>
                      <span className="num w-20 text-right"><b className="font-semibold text-navy">{t.n}</b>{t.major ? <span className="text-danger"> · {t.major} major</span> : null}</span>
                    </li>
                  ))}
                </ul>
                <div>
                  <h3 className="eyebrow mb-1.5">Most recent</h3>
                  <ul className="divide-y overflow-hidden rounded-[10px] border">
                    {data.recentComplications.map((c) => (
                      <li key={c.id}>
                        <Link href={`/surgeries/${c.caseId}`} className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 text-sm hover:bg-muted/60">
                          <span className="font-medium">{c.procedureName}</span>
                          <span className="num text-muted-foreground">· {dayFmt.format(new Date(`${c.on}T00:00:00Z`))}</span>
                          <span className="ml-auto flex items-center gap-1.5">
                            {c.severity === "major" ? <Pill tone="danger" dot>Major</Pill> : <Pill tone="warning" dot>Minor</Pill>}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Outcomes by implant" count={data.implants.length || undefined}>
          <div className="grid gap-3 px-4 py-4 md:px-5">
            {data.implants.length === 0 ? <p className="text-sm text-muted-foreground">No implants logged in this period.</p> : data.implants.map((im) => (
              <article key={im.key} className="rounded-[10px] border bg-card p-3">
                <header className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <h3 className="text-sm font-semibold">{im.brand} {im.model}</h3>
                  <span className="num text-sm text-muted-foreground">{im.cases} {im.cases === 1 ? "case" : "cases"}{im.complications ? ` · ${im.complications} with complications` : ""}</span>
                </header>
                {im.outcomes.length === 0 ? (
                  <p className="mt-1 text-sm text-subtle-foreground">No outcome scores yet.</p>
                ) : im.outcomes.map((o) => (
                  <div key={o.instrument} className="mt-2">
                    <p className="kv-label">{o.name} · {o.higherIsBetter ? "higher is better" : "lower is better"}</p>
                    <ol className="mt-1 grid grid-cols-5 gap-1 text-center" aria-label={`${o.name} by follow-up`}>
                      {o.points.map((pt) => (
                        <li key={pt.bucket} className={cn("rounded-lg py-1", pt.mean === null ? "bg-surface-sunken text-subtle-foreground" : "bg-brand-subtle text-brand")}>
                          <span className="block text-caption">{pt.bucket}</span>
                          <span className="num block font-semibold">{pt.mean ?? "—"}</span>
                          {pt.n > 0 && <span className="num block text-caption text-muted-foreground">n={pt.n}</span>}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </article>
            ))}
            <p className="text-sm text-subtle-foreground">Mean scores in each follow-up window ({BUCKETS.join(", ")}), grouped by each case’s main implant. Small numbers: read as a trend, not a comparison.</p>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

function Segmented({ label, items }: { label: string; items: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex rounded-[10px] border bg-surface-sunken p-0.5">
      {items.map((i) => (
        <Link key={i.label} href={i.href} aria-current={i.on ? "page" : undefined} className={cn("flex min-h-9 items-center rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11", i.on ? "bg-card text-brand shadow-card ring-1 ring-brand/30" : "text-muted-foreground hover:text-foreground")}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

function Empty() {
  return <p className="text-sm text-muted-foreground">No operations in this period.</p>;
}
