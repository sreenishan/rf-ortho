"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Activity, CalendarCheck, FileImage, Scissors, Stethoscope, Gauge } from "lucide-react";
import { ChipGroup } from "@/components/patterns/chip-group";
import { EmptyState, Pill, SIDE_SHORT, type Tone } from "@/components/patterns/misc";
import { cn } from "@/lib/utils";
import { REGION_LABEL } from "@/clinical/templates";
import { FOLLOW_UP_LABEL, SURGERY_STATUS_LABEL } from "@/clinical/procedures";
import type { TimelineEvent } from "@/features/patients/queries";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "visit", label: "Visits" },
  { value: "imaging", label: "Imaging" },
  { value: "surgery", label: "Surgery" },
];

const PHASE_LABEL: Record<string, string> = {
  PRE_OP: "Pre-op", POST_OP: "Post-op", WEEK_6: "6 weeks", MONTH_3: "3 months", MONTH_6: "6 months", YEAR_1: "1 year", OTHER: "",
};

const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", timeZone: "Asia/Kolkata" });
const monFmt = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "Asia/Kolkata" });

export function Timeline({ events, patientId }: { events: TimelineEvent[]; patientId: string }) {
  const [filter, setFilter] = useState("all");

  const groups = useMemo(() => {
    const shown = events.filter((e) =>
      filter === "all" ? true : filter === "surgery" ? ["surgery", "followup", "score"].includes(e.type) : e.type === filter,
    );
    const map = new Map<string, TimelineEvent[]>();
    for (const e of shown) {
      const k = monthFmt.format(new Date(e.at));
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.entries()];
  }, [events, filter]);

  return (
    <section aria-label="Patient timeline" className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Timeline</h2>
        <ChipGroup options={FILTERS} value={filter} onChange={(v) => setFilter(v ?? "all")} size="sm" aria-label="Filter timeline" />
      </div>
      {groups.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState icon={Activity} title="Nothing here yet">The first consult will appear here.</EmptyState>
        </div>
      ) : (
        <ol className="grid gap-6">
          {groups.map(([month, items]) => (
            <li key={month}>
              <h3 className="eyebrow mb-3">{month}</h3>
              <ol className="relative grid gap-3 before:absolute before:top-2 before:bottom-2 before:left-[19px] before:w-px before:bg-border">
                {items.map((e) => (
                  <li key={`${e.type}-${e.id}`} className="relative grid grid-cols-[40px_minmax(0,1fr)] gap-3">
                    <DateDot event={e} />
                    <EventCard event={e} patientId={patientId} />
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

const ICON = { visit: Stethoscope, imaging: FileImage, surgery: Scissors, followup: CalendarCheck, score: Gauge };

function DateDot({ event }: { event: TimelineEvent }) {
  const Icon = ICON[event.type];
  const d = new Date(event.at);
  const tone =
    event.type === "surgery" ? "bg-brand text-brand-foreground" : event.type === "imaging" ? "bg-card text-foreground border" : "bg-card text-brand border";
  return (
    <div className="flex flex-col items-center gap-1 pt-1">
      <span className={cn("relative z-10 flex size-10 items-center justify-center rounded-full", tone)}>
        <Icon className="size-[18px]" />
      </span>
      <span className="num text-center text-caption leading-tight text-subtle-foreground">
        {dayFmt.format(d)}
        <br />
        {monFmt.format(d)}
      </span>
    </div>
  );
}

function Card({ href, children, className }: { href?: string; children: React.ReactNode; className?: string }) {
  const cls = cn("block min-w-0 rounded-xl border bg-card p-4 transition-colors", href && "hover:border-border-strong", className);
  return href ? <Link href={href} className={cls}>{children}</Link> : <div className={cls}>{children}</div>;
}

function EventCard({ event: e, patientId }: { event: TimelineEvent; patientId: string }) {
  switch (e.type) {
    case "visit": {
      const abnormal = e.findings.filter((f) => f.abnormal);
      const rest = e.findings.filter((f) => !f.abnormal);
      const shown = [...abnormal, ...rest].slice(0, 6);
      return (
        <Card href={`/consult/${e.id}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">
              {e.region ? REGION_LABEL[e.region] : "Visit"}
              {e.side && SIDE_SHORT[e.side] ? ` · ${SIDE_SHORT[e.side]}` : ""}
            </span>
            {e.complaint && <span className="text-muted-foreground">— {e.complaint}</span>}
            {e.status === "DRAFT" && <Pill tone="warning">Draft</Pill>}
            <span className="ml-auto text-sm text-subtle-foreground">{e.doctorName}</span>
          </div>
          {e.diagnoses.length > 0 && (
            <ul className="mt-2 grid gap-1">
              {e.diagnoses.map((dx) => (
                <li key={dx.code} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-mono text-sm text-brand">{dx.code}</span>
                  <span>{dx.label}</span>
                  {dx.classification && <Pill tone="brand">{dx.classification}</Pill>}
                </li>
              ))}
            </ul>
          )}
          {shown.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {shown.map((f, i) => (
                <span
                  key={`${f.label}-${i}`}
                  className={cn(
                    "rounded-md px-2 py-1 text-sm",
                    f.abnormal ? "bg-warning-subtle text-warning" : "bg-muted text-muted-foreground",
                  )}
                >
                  <span className="font-medium">{f.label}:</span> <span className="num">{f.value}</span>
                </span>
              ))}
              {e.findings.length > shown.length && (
                <span className="px-1 py-1 text-sm text-subtle-foreground">+{e.findings.length - shown.length} more</span>
              )}
            </div>
          )}
          {(e.rxCount > 0 || e.advice) && (
            <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
              {e.rxCount > 0 && <span className="font-medium text-foreground">Rx {e.rxCount} items. </span>}
              {e.advice}
            </p>
          )}
        </Card>
      );
    }
    case "imaging":
      return (
        <Card href={`/patients/${patientId}/imaging?study=${e.id}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">
              {e.modality === "XRAY" ? "X-ray" : e.modality} · {REGION_LABEL[e.region]} {SIDE_SHORT[e.side] && `· ${SIDE_SHORT[e.side]}`}
            </span>
            {e.view && <span className="text-muted-foreground">{e.view}</span>}
            {PHASE_LABEL[e.phase] && <Pill tone="brand">{PHASE_LABEL[e.phase]}</Pill>}
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none">
            {e.thumbs.map((t, i) =>
              t.mime.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element -- private signed URLs; no optimisation proxy
                <img
                  key={i}
                  src={t.url}
                  alt={`${REGION_LABEL[e.region]} ${e.view ?? ""} image ${i + 1}`}
                  loading="lazy"
                  className="h-24 w-20 shrink-0 rounded-lg bg-black object-cover"
                />
              ) : (
                <span key={i} className="flex h-24 w-20 shrink-0 items-center justify-center rounded-lg bg-muted text-sm text-muted-foreground">PDF</span>
              ),
            )}
          </div>
        </Card>
      );
    case "surgery": {
      const tone: Tone = e.event === "done" ? "success" : "brand";
      return (
        <Card href={`/surgeries/${e.id.replace(/-(adv|done)$/, "")}`} className={e.event === "done" ? "border-success/30" : "border-brand/30"}>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={tone}>{e.event === "done" ? "Surgery done" : "Surgery advised"}</Pill>
            <span className="font-semibold">{e.procedureName}</span>
            {SIDE_SHORT[e.side] && <span className="text-muted-foreground">· {SIDE_SHORT[e.side]}</span>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {e.hospital} · now {SURGERY_STATUS_LABEL[e.status].toLowerCase()}
          </p>
        </Card>
      );
    }
    case "followup": {
      const tone: Tone = e.status === "DONE" ? "success" : e.status === "MISSED" ? "danger" : "warning";
      return (
        <Card href={`/surgeries/${e.caseId}`} className="py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{FOLLOW_UP_LABEL[e.kind]} follow-up</span>
            <span className="text-sm text-muted-foreground">· {e.procedureName}</span>
            <Pill tone={tone} className="ml-auto">{e.status === "DONE" ? "Seen" : e.status === "MISSED" ? "Missed" : "Due"}</Pill>
          </div>
        </Card>
      );
    }
    case "score":
      return (
        <Card className="py-3">
          <span className="font-medium">{e.instrument}</span>{" "}
          <span className="num text-lg font-semibold">{e.score}</span>
          <span className="text-sm text-muted-foreground"> outcome score</span>
        </Card>
      );
  }
}
