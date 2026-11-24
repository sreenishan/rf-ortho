"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Dumbbell, Printer, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EXERCISES, PROTOCOLS, PROTOCOL_BY_ID, suggestProtocols } from "@/clinical/exercises";
import { exerciseSvg } from "@/clinical/exercise-art";

export type HandoutDraft = { protocolId: string; exercises: string[] };

/**
 * Pick exercise handouts for the visit. Suggestions come from the diagnoses (ICD-10) and any operation the patient
 * has had; every protocol is one tap away. Each exercise can be dropped for this patient. The pages print with the
 * prescription and go out with it on WhatsApp.
 */
export function HandoutPicker({
  value,
  onChange,
  icdCodes,
  procedureCodes,
  disabled,
  onPrintExercises,
}: {
  value: HandoutDraft[];
  onChange: (v: HandoutDraft[]) => void;
  icdCodes: string[];
  procedureCodes: string[];
  disabled?: boolean;
  onPrintExercises?: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const suggested = useMemo(() => suggestProtocols(icdCodes, procedureCodes), [icdCodes, procedureCodes]);
  const chosen = new Set(value.map((h) => h.protocolId));
  const offer = (showAll ? PROTOCOLS : suggested).filter((p) => !chosen.has(p.id));
  const suggestedIds = new Set(suggested.map((p) => p.id));

  const add = (id: string) => value.length < 4 && onChange([...value, { protocolId: id, exercises: [...PROTOCOL_BY_ID[id].exercises] }]);
  const remove = (id: string) => onChange(value.filter((h) => h.protocolId !== id));
  const toggle = (pid: string, exId: string) =>
    onChange(
      value.map((h) => {
        if (h.protocolId !== pid) return h;
        const on = h.exercises.includes(exId);
        if (on && h.exercises.length === 1) return h; // keep at least one; remove the protocol instead
        // Keep the protocol's own order.
        const next = on ? h.exercises.filter((x) => x !== exId) : [...h.exercises, exId];
        return { ...h, exercises: PROTOCOL_BY_ID[pid].exercises.filter((x) => next.includes(x)) };
      }),
    );

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      {(offer.length > 0 || !showAll) && !disabled && (
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Add an exercise handout">
            {offer.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => add(p.id)}
                disabled={value.length >= 4}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-[0.9375rem] font-medium transition-colors duration-150 hover:border-border-strong hover:bg-muted disabled:opacity-50 coarse:h-11"
              >
                {suggestedIds.has(p.id) && <Sparkles className="size-3.5 text-brand" strokeWidth={1.75} aria-label="Suggested" />}
                {p.title.en}
              </button>
            ))}
            {!showAll && offer.length === 0 && <span className="text-sm text-muted-foreground">No suggestion for these diagnoses.</span>}
            <Button variant="ghost" size="sm" onClick={() => setShowAll((s) => !s)} aria-expanded={showAll}>
              <ChevronDown strokeWidth={1.75} className={cn("transition-transform", showAll && "rotate-180")} /> {showAll ? "Suggested only" : "All handouts"}
            </Button>
          </div>
        </div>
      )}

      {value.map((h) => {
        const p = PROTOCOL_BY_ID[h.protocolId];
        if (!p) return null;
        return (
          <section key={h.protocolId} aria-label={`${p.title.en} handout`} className="min-w-0 overflow-hidden rounded-[10px] border">
            <header className="flex items-start gap-2 border-b bg-surface-sunken px-3 py-2">
              <Dumbbell className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={1.75} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{p.title.en}</p>
                <p className="num text-sm text-muted-foreground">{h.exercises.length} of {p.exercises.length} exercises</p>
              </div>
              {!disabled && (
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${p.title.en} handout`} onClick={() => remove(h.protocolId)}>
                  <X strokeWidth={1.75} />
                </Button>
              )}
            </header>
            <ul className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2">
              {p.exercises.map((id) => {
                const e = EXERCISES[id];
                const on = h.exercises.includes(id);
                return (
                  <li key={id} className="bg-card">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      disabled={disabled}
                      onClick={() => toggle(h.protocolId, id)}
                      className={cn("flex w-full items-center gap-3 px-3 py-2 text-left transition-[opacity,background-color] hover:bg-muted/60", !on && "opacity-60")}
                    >
                      <span
                        className={cn("block shrink-0 overflow-hidden rounded-md [&_svg]:block [&_svg]:h-auto [&_svg]:w-full", e.frames.length === 1 ? "w-14" : "w-28")}
                        aria-hidden
                        // Our own generated SVG (no user input).
                        dangerouslySetInnerHTML={{ __html: exerciseSvg(e.frames, e.name.en) }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{e.name.en}</span>
                        <span className="block text-sm text-muted-foreground">{e.dose.en}</span>
                      </span>
                      <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-[5px] border", on ? "border-brand bg-brand text-brand-foreground" : "border-border-strong bg-card")}>
                        {on && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {value.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>Prints after the prescription, in the patient’s language, and goes with it on WhatsApp.</span>
          {onPrintExercises && (
            <Button variant="ghost" size="sm" onClick={onPrintExercises}>
              <Printer strokeWidth={1.75} /> Print exercises only
            </Button>
          )}
        </p>
      )}
    </div>
  );
}
