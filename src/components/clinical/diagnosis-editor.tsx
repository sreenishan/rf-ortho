"use client";

import { forwardRef, useMemo, useState } from "react";
import { Search, Star, X, Layers } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ICD_BY_CODE, searchIcd } from "@/clinical/icd10";
import { formatClassification } from "@/clinical/fractures";
import type { FractureSystemId } from "@/clinical/types";
import type { DiagnosisDraft } from "@/features/encounters/schema";
import { FracturePicker } from "./fracture-picker";

export const DiagnosisEditor = forwardRef<HTMLInputElement, {
  value: DiagnosisDraft[];
  onChange: (v: DiagnosisDraft[], removed?: DiagnosisDraft) => void;
  preferred: string[];
  side: DiagnosisDraft["side"];
  classifications: FractureSystemId[];
  disabled?: boolean;
}>(function DiagnosisEditor({ value, onChange, preferred, side, classifications, disabled }, ref) {
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [pickerFor, setPickerFor] = useState<string | null>(null);

  const chosen = useMemo(() => new Set(value.map((d) => d.icd10Code)), [value]);
  const results = useMemo(() => searchIcd(q, preferred, 8).filter((i) => !chosen.has(i.code)), [q, preferred, chosen]);
  const quick = preferred.filter((c) => !chosen.has(c) && ICD_BY_CODE[c]).slice(0, 8);

  const add = (code: string) => {
    const icd = ICD_BY_CODE[code];
    if (!icd || chosen.has(code)) return;
    onChange([
      ...value,
      { icd10Code: icd.code, icd10Label: icd.label, side, classificationSystem: null, classificationCode: null, isPrimary: value.length === 0 },
    ]);
    setQ("");
  };
  const update = (code: string, patch: Partial<DiagnosisDraft>) =>
    onChange(value.map((d) => (d.icd10Code === code ? { ...d, ...patch } : patch.isPrimary ? { ...d, isPrimary: false } : d)));
  const remove = (code: string) => {
    const removed = value.find((d) => d.icd10Code === code);
    let next = value.filter((d) => d.icd10Code !== code);
    if (removed?.isPrimary && next.length) next = next.map((d, i) => ({ ...d, isPrimary: i === 0 }));
    onChange(next, removed);
  };

  const current = value.find((d) => d.icd10Code === pickerFor);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      {value.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-[10px] border">
          {value.map((d) => {
            const cls = formatClassification(d.classificationSystem, d.classificationCode);
            return (
              <li key={d.icd10Code} className={cn("flex flex-wrap items-center gap-2 px-3 py-1.5", d.isPrimary ? "bg-brand-subtle/40" : "bg-card")}>
                <button
                  type="button"
                  onClick={() => update(d.icd10Code, { isPrimary: true })}
                  aria-label={d.isPrimary ? "Primary diagnosis" : "Make primary diagnosis"}
                  aria-pressed={d.isPrimary}
                  className="-ml-1 flex size-9 items-center justify-center rounded-md hover:bg-muted coarse:size-11"
                  disabled={disabled}
                >
                  <Star className={cn("size-4", d.isPrimary ? "fill-brand text-brand" : "text-subtle-foreground")} strokeWidth={1.75} />
                </button>
                <span className="num w-14 shrink-0 font-mono text-sm font-medium text-navy">{d.icd10Code}</span>
                <span className="min-w-0 flex-1 font-medium">{d.icd10Label}</span>
                {classifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerFor(d.icd10Code)}
                    disabled={disabled}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium coarse:h-10",
                      cls ? "border-brand/50 bg-brand-subtle text-brand" : "border-dashed border-border-strong text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Layers className="size-3.5" strokeWidth={1.75} aria-hidden /> {cls ?? "Classify"}
                  </button>
                )}
                {!disabled && (
                  <button type="button" onClick={() => remove(d.icd10Code)} aria-label={`Remove ${d.icd10Label}`} className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted coarse:size-11">
                    <X className="size-4" strokeWidth={1.75} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!disabled && (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
            <Input
              ref={ref}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 150)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results[0]) {
                  e.preventDefault();
                  add(results[0].code);
                }
              }}
              placeholder="Search ICD-10: code, name or term (e.g. ACL, OA knee)"
              aria-label="Search diagnosis"
              className="pl-9"
              autoComplete="off"
            />
            {focused && q.trim() && (
              <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-[10px] border bg-popover p-1 shadow-float">
                {results.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No match in the ortho list.</li>}
                {results.map((r) => (
                  <li key={r.code}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => add(r.code)}
                      className="flex min-h-11 w-full items-baseline gap-2 rounded-md px-3 py-2 text-left hover:bg-muted"
                    >
                      <span className="num w-14 shrink-0 font-mono text-sm font-medium text-navy">{r.code}</span>
                      <span>{r.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {quick.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {quick.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => add(c)}
                  className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm transition-colors duration-150 hover:border-border-strong hover:bg-muted coarse:h-10"
                  title={ICD_BY_CODE[c].label}
                >
                  <span className="num font-mono text-caption font-medium text-navy">{c}</span>
                  <span className="truncate">{ICD_BY_CODE[c].label}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {current && (
        <FracturePicker
          open={!!pickerFor}
          onOpenChange={(o) => !o && setPickerFor(null)}
          systems={classifications}
          value={{ system: current.classificationSystem, code: current.classificationCode }}
          onPick={(v) => update(current.icd10Code, { classificationSystem: v?.system ?? null, classificationCode: v?.code ?? null })}
        />
      )}
    </div>
  );
});
