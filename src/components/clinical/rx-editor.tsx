"use client";

import { forwardRef, useMemo, useState } from "react";
import { Plus, Search, X, Zap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DictateButton } from "@/components/dictation/dictation";
import { ChipGroup } from "@/components/patterns/chip-group";
import { cn } from "@/lib/utils";
import { DRUGS, DURATIONS, FREQUENCIES, TIMINGS, drugToItem } from "@/clinical/drugs";
import type { RxItem } from "@/clinical/types";
import type { ConsultDraft } from "@/features/encounters/schema";

export type DrugSetLite = { id: string; name: string; region: string | null; items: RxItem[]; investigations: string[]; advice: string; usageCount: number };

type Rx = ConsultDraft["rx"];

const FOLLOW_UPS = [
  { value: "7", label: "1 week" },
  { value: "14", label: "2 weeks" },
  { value: "21", label: "3 weeks" },
  { value: "28", label: "4 weeks" },
  { value: "42", label: "6 weeks" },
  { value: "90", label: "3 months" },
];

const key = (i: RxItem) => `${i.drug}|${i.strength ?? ""}`;

export const RxEditor = forwardRef<HTMLInputElement, {
  rx: Rx;
  onChange: (rx: Rx, removed?: { item: RxItem; index: number }) => void;
  drugSets: DrugSetLite[];
  region: string;
  templateInvestigations: string[];
  disabled?: boolean;
  /** "set" = editing a favourite set in Settings: no set chips, no review date. */
  mode?: "consult" | "set";
}>(function RxEditor({ rx, onChange, drugSets, region, templateInvestigations, disabled, mode = "consult" }, ref) {
  const [q, setQ] = useState("");
  const [customInv, setCustomInv] = useState("");

  const sets = useMemo(
    () => [...drugSets].sort((a, b) => Number(b.region === region) - Number(a.region === region) || b.usageCount - a.usageCount),
    [drugSets, region],
  );
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return DRUGS.filter((d) => `${d.name} ${d.strength ?? ""}`.toLowerCase().includes(t)).slice(0, 8);
  }, [q]);

  const applySet = (s: DrugSetLite) => {
    const have = new Set(rx.items.map(key));
    const invHave = new Set(rx.investigations.map((i) => i.name));
    onChange({
      ...rx,
      items: [...rx.items, ...s.items.filter((i) => !have.has(key(i)))],
      investigations: [...rx.investigations, ...s.investigations.filter((n) => !invHave.has(n)).map((name) => ({ name }))],
      advice: rx.advice.trim() ? (rx.advice.includes(s.advice) ? rx.advice : `${rx.advice.trim()}\n${s.advice}`) : s.advice,
      drugSetIds: rx.drugSetIds.includes(s.id) ? rx.drugSetIds : [...rx.drugSetIds, s.id],
    });
  };
  const addDrug = (i: RxItem) => {
    if (rx.items.some((x) => key(x) === key(i))) return;
    onChange({ ...rx, items: [...rx.items, i] });
    setQ("");
  };
  const setItem = (idx: number, patch: Partial<RxItem>) => onChange({ ...rx, items: rx.items.map((x, i) => (i === idx ? { ...x, ...patch } : x)) });
  const removeItem = (idx: number) => onChange({ ...rx, items: rx.items.filter((_, i) => i !== idx) }, { item: rx.items[idx], index: idx });
  const invNames = rx.investigations.map((i) => i.name);
  const allInv = Array.from(new Set([...templateInvestigations, ...invNames]));

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Favourite sets */}
      {!disabled && mode === "consult" && (
        <div className="grid gap-2">
          <span className="text-sm font-medium text-muted-foreground">Favourite sets</span>
          <div className="flex flex-wrap gap-2">
            {sets.map((s) => {
              const used = rx.drugSetIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => applySet(s)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[0.9375rem] font-medium coarse:h-11",
                    used ? "border-brand/50 bg-brand-subtle text-brand" : "bg-card hover:bg-muted",
                  )}
                  title={s.items.map((i) => i.drug).join(", ")}
                >
                  <Zap className="size-3.5" /> {s.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Items */}
      <div className="grid gap-2">
        <span className="text-sm font-medium text-muted-foreground">Medicines</span>
        {rx.items.length === 0 && <p className="text-sm text-subtle-foreground">Tap a favourite set or search a medicine.</p>}
        <ul className="grid gap-2">
          {rx.items.map((it, idx) => (
            <li key={key(it)} className="rounded-[10px] border bg-card p-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">{it.form} {it.drug}</span>
                  {it.strength && <span className="text-muted-foreground"> {it.strength}</span>}
                </div>
                {!disabled && (
                  <button type="button" onClick={() => removeItem(idx)} aria-label={`Remove ${it.drug}`} className="-mt-1 -mr-1 flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[72px_1fr_1.3fr_96px]">
                <MiniSelect label="Dose" value={it.dose} options={["½", "1", "2", "Apply", "1 sachet"]} onChange={(v) => setItem(idx, { dose: v })} disabled={disabled} />
                <MiniSelect label="Frequency" value={it.frequency} options={FREQUENCIES} onChange={(v) => setItem(idx, { frequency: v })} disabled={disabled} mono />
                <MiniSelect label="When" value={it.timing} options={TIMINGS} onChange={(v) => setItem(idx, { timing: v })} disabled={disabled} />
                <MiniSelect
                  label="Days"
                  value={String(it.durationDays)}
                  options={DURATIONS.map(String)}
                  onChange={(v) => setItem(idx, { durationDays: Number(v) })}
                  disabled={disabled}
                  suffix="days"
                />
              </div>
            </li>
          ))}
        </ul>
        {!disabled && (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={ref}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && hits[0]) {
                  e.preventDefault();
                  addDrug(drugToItem(hits[0]));
                }
              }}
              placeholder="Add medicine (generic name)"
              aria-label="Add medicine"
              className="pl-9"
              autoComplete="off"
            />
            {hits.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-[10px] border bg-popover p-1 shadow-float">
                {hits.map((d) => (
                  <li key={`${d.name}-${d.strength}`}>
                    <button type="button" onClick={() => addDrug(drugToItem(d))} className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left hover:bg-muted">
                      <Plus className="size-4 text-brand" />
                      <span className="font-medium">{d.form} {d.name}</span>
                      <span className="text-sm text-muted-foreground">{d.strength}</span>
                      <span className="num ml-auto text-sm text-subtle-foreground">{d.defaultFrequency}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Investigations */}
      <div className="grid gap-2">
        <span className="text-sm font-medium text-muted-foreground">Investigations</span>
        <ChipGroup
          multi
          size="sm"
          options={allInv}
          value={invNames}
          onChange={(names) => onChange({ ...rx, investigations: names.map((name) => rx.investigations.find((i) => i.name === name) ?? { name }) })}
          aria-label="Investigations"
        />
        {!disabled && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = customInv.trim();
              if (n && !invNames.includes(n)) onChange({ ...rx, investigations: [...rx.investigations, { name: n }] });
              setCustomInv("");
            }}
          >
            <Input value={customInv} onChange={(e) => setCustomInv(e.target.value)} placeholder="Other investigation" aria-label="Other investigation" className="max-w-xs" />
            <button type="submit" className="h-10 rounded-[10px] px-3 text-sm font-medium text-brand hover:bg-brand-subtle coarse:h-11">Add</button>
          </form>
        )}
      </div>

      {/* Advice & follow-up */}
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="rx-advice" className="text-sm font-medium text-muted-foreground">Advice</label>
          <DictateButton label="advice" value={rx.advice} onChange={(advice) => onChange({ ...rx, advice })} disabled={disabled} />
        </div>
        <Textarea id="rx-advice" value={rx.advice} onChange={(e) => onChange({ ...rx, advice: e.target.value })} rows={3} placeholder="Exercises, precautions, red flags…" />
      </div>
      {mode === "consult" && <div className="grid gap-2">
        <span className="text-sm font-medium text-muted-foreground">Review after</span>
        <ChipGroup
          options={FOLLOW_UPS}
          value={rx.followUpDays ? String(rx.followUpDays) : null}
          onChange={(v) => onChange({ ...rx, followUpDays: v ? Number(v) : null })}
          aria-label="Follow-up"
        />
      </div>}
    </div>
  );
});

function MiniSelect({ label, value, options, onChange, disabled, mono, suffix }: {
  label: string; value: string; options: string[]; onChange: (v: string) => void; disabled?: boolean; mono?: boolean; suffix?: string;
}) {
  const opts = options.includes(value) ? options : [value, ...options];
  return (
    <label className="grid gap-1">
      <span className="text-caption text-subtle-foreground">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={cn("h-10 w-full min-w-0 rounded-md border border-input bg-card px-2 text-[0.9375rem] coarse:h-11", mono && "num")}
      >
        {opts.map((o) => (
          <option key={o} value={o}>{suffix ? `${o} ${suffix}` : o}</option>
        ))}
      </select>
    </label>
  );
}
