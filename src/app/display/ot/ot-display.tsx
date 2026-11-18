"use client";

import { AlertTriangle, CheckCircle2, FileSignature, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OtCase, OtFeed } from "@/features/display/queries";
import { KioskFrame, usePoll } from "../kiosk";

const STATUS: Record<string, string> = {
  ADVISED: "Advised", PRE_OP: "Pre-op", SCHEDULED: "Scheduled", DONE: "Done", FOLLOW_UP: "Follow-up",
};
const dayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function tone(pct: number) {
  return pct === 100 ? "var(--tv-ok)" : pct >= 60 ? "var(--tv-warn)" : "var(--tv-danger)";
}

export function OtDisplay({ initial }: { initial: OtFeed }) {
  const { data, offline } = usePoll("/api/display/feed?mode=ot", initial, 15000);
  const atRisk = data.upcoming.filter((c) => c.checklistPct < 100 && new Date(c.date).getTime() - Date.parse(data.generatedAt) < 3 * 86_400_000);

  return (
    <KioskFrame
      title="Surgery board · staff"
      clinicName={data.clinicName}
      offline={offline}
      footer={
        <div className="tv-body flex flex-wrap items-center justify-between gap-4 text-[var(--tv-muted)]">
          <span>Follow-ups due today: <b className="text-[var(--tv-text)]">{data.followUpsDueToday}</b></span>
          <span className={data.overdueFollowUps ? "text-[var(--tv-danger)]" : ""}>Overdue follow-ups (30 days): <b>{data.overdueFollowUps}</b></span>
        </div>
      }
    >
      <div className="grid gap-[2vw] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-label="Today in theatre">
          <h2 className="tv-label mb-[1vw]">Today in theatre · {data.today.length}</h2>
          {data.today.length === 0 ? (
            <p className="tv-h2 rounded-[1.2vw] border border-[var(--tv-line)] bg-[var(--tv-panel)] p-[2vw] text-[var(--tv-muted)]">No surgeries today</p>
          ) : (
            <ul className="grid gap-[1.2vw]">
              {data.today.map((c) => <TodayCard key={c.id} c={c} />)}
            </ul>
          )}

          {atRisk.length > 0 && (
            <div className="mt-[2vw] rounded-[1.2vw] border border-[var(--tv-warn)]/60 bg-[var(--tv-warn)]/10 p-[1.6vw]">
              <h2 className="tv-h2 flex items-center gap-[0.6vw] text-[var(--tv-warn)]">
                <AlertTriangle className="size-[1.2em]" /> Pre-op incomplete, surgery within 3 days
              </h2>
              <ul className="mt-[0.8vw] grid gap-[0.6vw]">
                {atRisk.map((c) => (
                  <li key={c.id} className="tv-body">
                    <b>{c.patient}</b> · {c.procedure} · {dayFmt.format(new Date(c.date))} — {c.pending.join(", ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section aria-label="Next 7 days">
          <h2 className="tv-label mb-[1vw]">Next 7 days · {data.upcoming.length}</h2>
          <ul className="grid gap-[0.8vw]">
            {data.upcoming.map((c) => (
              <li key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[1.2vw] rounded-[1vw] border border-[var(--tv-line)] bg-[var(--tv-panel)] px-[1.4vw] py-[1vw]">
                <span className="tv-body w-[7em] font-semibold">{dayFmt.format(new Date(c.date))}</span>
                <span className="min-w-0">
                  <span className="tv-body block truncate font-semibold">{c.procedure}{c.side ? ` · ${c.side}` : ""}</span>
                  <span className="tv-small block truncate text-[var(--tv-muted)]">{c.patient} {c.ageSex} · {c.hospital}</span>
                </span>
                <span className="tv-body font-bold" style={{ color: tone(c.checklistPct) }}>{c.checklistPct}%</span>
              </li>
            ))}
            {data.upcoming.length === 0 && <li className="tv-body text-[var(--tv-muted)]">Nothing scheduled</li>}
          </ul>
        </section>
      </div>
    </KioskFrame>
  );
}

function TodayCard({ c }: { c: OtCase }) {
  return (
    <li className="rounded-[1.2vw] border border-[var(--tv-line)] bg-[var(--tv-panel)] p-[1.6vw]">
      <div className="flex flex-wrap items-baseline justify-between gap-[1vw]">
        <span className="tv-h2">{c.procedure}{c.side ? ` · ${c.side}` : ""}</span>
        <span className={cn("tv-small rounded-full px-[0.9em] py-[0.25em] font-semibold", c.status === "DONE" ? "bg-[var(--tv-ok)] text-black" : "bg-white/10")}>
          {STATUS[c.status] ?? c.status}
        </span>
      </div>
      <p className="tv-body mt-[0.4vw] text-[var(--tv-muted)]">
        {c.patient} {c.ageSex} · {c.surgeon} · {c.hospital}
      </p>
      <div className="mt-[1vw] flex flex-wrap items-center gap-[1.6vw]">
        <div className="flex min-w-[14vw] flex-1 items-center gap-[0.8vw]">
          <div className="h-[0.7vw] min-h-2 flex-1 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full" style={{ width: `${c.checklistPct}%`, background: tone(c.checklistPct) }} />
          </div>
          <span className="tv-body font-bold" style={{ color: tone(c.checklistPct) }}>{c.checklistPct}%</span>
        </div>
        <span className="tv-body flex items-center gap-[0.4em]" style={{ color: c.consentSigned ? "var(--tv-ok)" : "var(--tv-danger)" }}>
          {c.consentSigned ? <CheckCircle2 className="size-[1.1em]" /> : <FileSignature className="size-[1.1em]" />}
          {c.consentSigned ? "Consent signed" : "Consent pending"}
        </span>
        <span className="tv-body flex items-center gap-[0.4em] text-[var(--tv-muted)]">
          <Package className="size-[1.1em]" /> {c.implants} implant{c.implants === 1 ? "" : "s"} logged
        </span>
      </div>
    </li>
  );
}
