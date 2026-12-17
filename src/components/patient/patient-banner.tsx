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
  const hasDanger = alerts.some((a) => a.tone === "danger");
  return (
    <section
      aria-label={`Patient ${name}`}
      className={cn("surface flex flex-wrap items-start gap-x-5 gap-y-3", compact ? "px-4 py-3" : "px-4 py-4 md:px-5", className)}
    >
      <div className="min-w-0 w-full sm:flex-1 sm:w-auto">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className={cn("min-w-0 font-semibold tracking-tight break-words", compact ? "text-xl" : "text-2xl")}>{name}</h1>
          <span className="num text-sm font-medium text-muted-foreground">{ageSex}</span>
          <span className="num rounded-md bg-ink-subtle px-2 py-0.5 text-caption font-semibold tracking-wide text-ink">
            <span className="sr-only">UHID </span>
            {uhid}
          </span>
        </div>
        {meta?.length ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {meta.map((m, i) => (
              <span key={i} className="num">
                {m}
              </span>
            ))}
          </div>
        ) : null}
        {alerts.length > 0 && (
          <ul
            className={cn("flex min-w-0 max-w-full flex-wrap items-center gap-1.5", compact ? "mt-2" : "mt-3 border-t pt-3")}
            aria-label={urgent.length ? `${urgent.length} clinical alert${urgent.length === 1 ? "" : "s"}` : "Patient notes"}
          >
            {urgent.length > 0 && (
              <AlertTriangle aria-hidden className={cn("mr-0.5 size-4 shrink-0", hasDanger ? "text-danger" : "text-warning")} strokeWidth={1.75} />
            )}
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
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </section>
  );
}
