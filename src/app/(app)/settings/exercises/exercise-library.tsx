"use client";

import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FormSection } from "@/components/patterns/field";
import { EXERCISES, PROTOCOLS, SAFETY_NOTE } from "@/clinical/exercises";
import { exerciseSvg } from "@/clinical/exercise-art";

export function ExerciseLibrary() {
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [open, setOpen] = useState(PROTOCOLS[0].id);
  const p = PROTOCOLS.find((x) => x.id === open)!;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <FormSection
        title="Exercise handouts"
        description="Added from the consult under “Exercise handout”; they print after the prescription in the patient’s language. Content is reviewed by the clinic’s physiotherapist before use."
        aside={
          <ToggleGroup type="single" variant="outline" size="sm" value={lang} onValueChange={(v) => v && setLang(v as "en" | "hi")} aria-label="Language">
            <ToggleGroupItem value="en" className="px-3">English</ToggleGroupItem>
            <ToggleGroupItem value="hi" className="px-3">हिन्दी</ToggleGroupItem>
          </ToggleGroup>
        }
      >
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Handouts">
          {PROTOCOLS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={x.id === open}
              onClick={() => setOpen(x.id)}
              className={
                x.id === open
                  ? "h-9 rounded-full border border-brand/50 bg-brand-subtle px-3.5 text-sm font-medium text-brand outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:h-11"
                  : "h-9 rounded-full border bg-card px-3.5 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring coarse:h-11"
              }
            >
              {lang === "hi" ? x.title.hi : x.title.en}
            </button>
          ))}
        </div>
      </FormSection>

      <section role="tabpanel" aria-label={p.title.en} className="surface min-w-0 p-4 md:p-6" lang={lang}>
        <h2 className="text-lg font-semibold">{lang === "hi" ? p.title.hi : p.title.en}</h2>
        <p className="mt-1 text-sm text-muted-foreground md:text-base">{lang === "hi" ? p.intro.hi : p.intro.en}</p>
        <p className="mt-1 text-sm text-subtle-foreground">
          Suggested for {[...p.icd, ...(p.procedures ?? []).map((c) => `${c} (post-op)`)].join(", ") || "manual selection"} · v{p.version}
        </p>
        <ul className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2 tv:grid-cols-3">
          {p.exercises.map((id) => {
            const e = EXERCISES[id];
            return (
              <li key={id} className="min-w-0 rounded-[10px] border bg-card p-3">
                <div
                  className={e.frames.length === 1 ? "w-1/2 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" : "[&_svg]:block [&_svg]:h-auto [&_svg]:w-full"}
                  // Our own generated SVG (no user input).
                  dangerouslySetInnerHTML={{ __html: exerciseSvg(e.frames, e.name.en) }}
                />
                <h3 className="mt-2 text-sm font-semibold">{lang === "hi" ? e.name.hi : e.name.en}</h3>
                <ol className="mt-1 list-decimal pl-5 text-sm">
                  {(lang === "hi" ? e.steps.hi : e.steps.en).map((s) => <li key={s}>{s}</li>)}
                </ol>
                <p className="mt-1 text-sm font-semibold text-brand">{lang === "hi" ? e.dose.hi : e.dose.en}</p>
                {e.caution && <p className="mt-1 text-sm text-warning">{lang === "hi" ? e.caution.hi : e.caution.en}</p>}
              </li>
            );
          })}
        </ul>
        <p className="mt-4 rounded-[10px] bg-warning-subtle px-3 py-2 text-sm text-warning">{lang === "hi" ? SAFETY_NOTE.hi : SAFETY_NOTE.en}</p>
      </section>
    </div>
  );
}
