import { AlertTriangle } from "lucide-react";
import { Pill, type Tone } from "@/components/patterns/misc";
import { cn } from "@/lib/utils";

/**
 * Patient identity + clinical alerts, shown wherever a clinician acts on one patient (profile, consult, imaging).
 * Presentational only: the page passes what it already knows. Identity is always first and largest; alerts are
 * labelled pills (text carries the meaning, colour only reinforces it).
 */
export type PatientAlert = { tone: Extract<Tone, "danger" | "warning" | "brand" | "neutral">; label: string };

export function PatientBanner({
  name,
  ageSex,
  uhid,
  meta,
  alerts = [],
  actions,
  compact,
  className,
}: {
  name: string;
  /** e.g. "54 M" */
  ageSex: string;
  uhid: string;
  /** Secondary identifiers, e.g. masked mobile, ABHA, token number. */
  meta?: React.ReactNode[];
  alerts?: PatientAlert[];
  actions?: React.ReactNode;
  /** Slimmer variant for the consult header. */
  compact?: boolean;
  className?: string;
}) {
  const urgent = alerts.filter((a) => a.tone === "danger" || a.tone === "warning");
  return (
    <section
      aria-label={`Patient ${name}`}
      className={cn("surface-soft flex flex-wrap items-center gap-x-5 gap-y-3", compact ? "px-4 py-3" : "px-4 py-4 md:px-5", className)}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className={cn("truncate font-semibold tracking-tight", compact ? "text-lg" : "text-xl md:text-2xl")}>{name}</h1>
          <span className="num text-sm font-medium text-muted-foreground">{ageSex}</span>
          <span className="num rounded-md bg-navy-subtle px-2 py-0.5 text-caption font-semibold tracking-wide text-navy">{uhid}</span>
        </div>
        {(meta?.length || alerts.length) ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
            {meta?.map((m, i) => (
              <span key={i} className="num">
                {m}
              </span>
            ))}
            {alerts.length > 0 && (
              <ul className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5" aria-label={urgent.length ? `${urgent.length} clinical alert${urgent.length === 1 ? "" : "s"}` : "Patient notes"}>
                {urgent.length > 0 && <AlertTriangle aria-hidden className="size-4 text-warning" strokeWidth={1.75} />}
                {alerts.map((a) => (
                  <li key={a.label} className="max-w-full">
                    <Pill tone={a.tone} dot className="h-auto min-h-6 max-w-full py-0.5 whitespace-normal">
                      {a.label}
                    </Pill>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </section>
  );
}
