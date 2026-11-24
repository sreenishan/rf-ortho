"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ClipboardList, Loader2, MessageCircle, TabletSmartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/patterns/section-card";
import { Pill } from "@/components/patterns/misc";
import { openOutcomeInClinic, sendOutcomeQuestionnaire } from "@/features/outcomes/actions";
import type { CaseOutcomes } from "@/features/outcomes/queries";
import type { InstrumentId } from "@/clinical/outcomes";
import { useIntegrations } from "@/components/integrations";

const day = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short", year: "2-digit" });
const sent = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });

/**
 * Patient-reported outcomes for this operation: a small trend per instrument, questionnaires still waiting, and
 * two ways to collect one: a WhatsApp link, or the clinic tablet handed to the patient.
 */
export function OutcomesCard({
  caseId, outcomes, surgeryDate, canEdit, whatsApp,
}: {
  caseId: string; outcomes: CaseOutcomes; surgeryDate: string | null; canEdit: boolean; whatsApp: boolean;
}) {
  const router = useRouter();
  const live = useIntegrations();
  const [instrument, setInstrument] = useState<InstrumentId>(outcomes.defaultInstrument);
  const [pending, start] = useTransition();
  const byInstrument = Object.groupBy(outcomes.scores, (s) => s.instrument);

  const send = () =>
    start(async () => {
      const res = await sendOutcomeQuestionnaire(caseId, instrument);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Questionnaire sent to ${res.data.sentTo}`);
      router.refresh();
    });
  const inClinic = () =>
    start(async () => {
      const res = await openOutcomeInClinic(caseId, instrument);
      if (!res.ok) return void toast.error(res.error);
      window.open(res.data.path, "_blank", "noopener");
    });

  return (
    <SectionCard title="Outcome scores" count={outcomes.scores.length || undefined}>
      <div className="grid grid-cols-1 gap-4 px-4 py-4 md:px-5">
        {outcomes.scores.length === 0 ? (
          <p className="text-sm text-muted-foreground">No scores yet. They are requested automatically at 6 weeks, 3, 6 and 12 months.</p>
        ) : (
          Object.entries(byInstrument).map(([id, list]) => {
            const rows = list ?? [];
            const first = rows[0];
            return (
              <section key={id} aria-label={first.name} className="grid gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold">{first.name}</h3>
                  <span className="num text-caption text-muted-foreground">{first.higherIsBetter ? "higher is better" : "lower is better"} · {first.range[0]}–{first.range[1]}</span>
                </div>
                <Trend rows={rows} surgeryDate={surgeryDate} />
                <ul className="flex flex-wrap gap-1.5" aria-label={`${first.name} results`}>
                  {rows.map((r) => (
                    <li key={r.id} className="num rounded-full bg-ink-subtle px-2.5 py-0.5 text-caption text-ink">
                      <b>{r.score}</b> <span className="text-ink/70">· {day.format(new Date(`${r.recordedOn}T00:00:00Z`))}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}

        {outcomes.pending.length > 0 && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Pill tone="warning" dot>Waiting</Pill>
            {outcomes.pending.map((p) => `${p.name}, sent ${sent.format(new Date(p.sentAt))}`).join(" · ")}
          </p>
        )}

        {canEdit && (
          <div className="grid gap-2 border-t pt-3">
            {outcomes.available.length > 1 && (
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Questionnaire">
                {outcomes.available.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    role="radio"
                    aria-checked={instrument === i.id}
                    onClick={() => setInstrument(i.id)}
                    className={instrument === i.id ? "h-9 rounded-full border border-brand/50 bg-brand-subtle px-3 text-sm font-medium text-brand outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:h-11" : "h-9 rounded-full border bg-card px-3 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring coarse:h-11"}
                  >
                    {i.name}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {live.whatsapp && <Button size="sm" variant="outline" onClick={send} disabled={pending || !whatsApp} title={whatsApp ? undefined : "No WhatsApp consent"}>
                {pending ? <Loader2 className="animate-spin" /> : <MessageCircle />} Send on WhatsApp
              </Button>}
              <Button size="sm" variant="outline" onClick={inClinic} disabled={pending}>
                <TabletSmartphone strokeWidth={1.75} /> Fill in at clinic
              </Button>
            </div>
            {outcomes.available.length === 1 && (
              <p className="flex items-start gap-1.5 text-caption text-subtle-foreground">
                <ClipboardList className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} /> Quick check is built in. Oxford Knee/Hip and QuickDASH appear here once the clinic installs its licensed text.
              </p>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}

/** Tiny line chart; x = days since surgery (or order), y = score in the instrument's range, "better" always up. */
function Trend({ rows, surgeryDate }: { rows: CaseOutcomes["scores"]; surgeryDate: string | null }) {
  if (rows.length < 2) return null;
  const [lo, hi] = rows[0].range;
  const W = 300;
  const H = 72;
  const pad = 8;
  const t0 = surgeryDate ? Date.parse(`${surgeryDate}T00:00:00Z`) : Date.parse(`${rows[0].recordedOn}T00:00:00Z`);
  const xs = rows.map((r) => Math.max(0, Date.parse(`${r.recordedOn}T00:00:00Z`) - t0));
  const maxX = Math.max(...xs, 1);
  const pts = rows.map((r, i) => {
    const norm = (r.score - lo) / (hi - lo || 1);
    const better = r.higherIsBetter ? norm : 1 - norm;
    return [pad + (xs[i] / maxX) * (W - 2 * pad), H - pad - better * (H - 2 * pad)] as const;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[72px] w-full" role="img" aria-label={`Trend: ${rows.map((r) => r.score).join(", ")}`}>
      <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} className="stroke-border" strokeWidth={1} strokeDasharray="3 3" />
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" className="stroke-brand" strokeWidth={2} strokeLinejoin="round" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3.5} className="fill-card stroke-brand" strokeWidth={2} />)}
    </svg>
  );
}
