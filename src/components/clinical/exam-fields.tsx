"use client";

import { memo } from "react";
import { cn } from "@/lib/utils";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Textarea } from "@/components/ui/textarea";
import type { Answers, Field } from "@/clinical/types";

export type SideKey = "L" | "R";

/** Which side columns to show for sided grids / ROM, from the encounter side. */
export function sidesFor(side: string | null): SideKey[] {
  if (side === "LEFT") return ["L"];
  if (side === "RIGHT") return ["R"];
  return ["R", "L"];
}

const SIDE_NAME: Record<SideKey, string> = { L: "Left", R: "Right" };

type FieldProps = { field: Field; value: unknown; sides: SideKey[]; onChange: (v: unknown) => void };

export const ExamField = memo(function ExamField({ field, value, sides, onChange }: FieldProps) {
  switch (field.kind) {
    case "chips":
      return (
        <FieldShell label={field.label}>
          {field.multi ? (
            <ChipGroup multi options={field.options} value={(value as string[]) ?? []} onChange={onChange} aria-label={field.label} />
          ) : (
            <ChipGroup options={field.options} value={(value as string) ?? null} onChange={(v) => onChange(v ?? undefined)} aria-label={field.label} />
          )}
        </FieldShell>
      );
    case "scale":
      return <ScaleField label={field.label} min={field.min} max={field.max} low={field.lowLabel} high={field.highLabel} value={value as number | undefined} onChange={onChange} />;
    case "text":
      return (
        <FieldShell label={field.label}>
          <Textarea value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} rows={2} />
        </FieldShell>
      );
    case "rom":
      return <RomField field={field} value={(value as Record<string, Partial<Record<SideKey, number>>>) ?? {}} sides={sides} onChange={onChange} />;
    case "grid":
      return <GridField field={field} value={(value as Record<string, unknown>) ?? {}} sides={sides} onChange={onChange} />;
  }
});

function FieldShell({ label, children, aside }: { label: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        {aside}
      </div>
      {children}
    </div>
  );
}

// ── VAS 0–10 ─────────────────────────────────────────────────

function ScaleField({ label, min, max, low, high, value, onChange }: {
  label: string; min: number; max: number; low: string; high: string; value: number | undefined; onChange: (v: unknown) => void;
}) {
  const steps = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <FieldShell label={label} aside={value !== undefined ? <span className="num text-sm font-semibold">{value}/{max}</span> : undefined}>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-1.5 lg:grid-cols-11 lg:gap-1">
        {steps.map((n) => {
          const on = value === n;
          const tone = n >= 7 ? "danger" : n >= 4 ? "warning" : "success";
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(on ? undefined : n)}
              className={cn(
                "num flex h-10 items-center justify-center rounded-md border text-sm font-semibold transition-colors duration-150 coarse:h-11",
                on
                  ? tone === "danger"
                    ? "border-danger bg-danger text-status-foreground"
                    : tone === "warning"
                      ? "border-warning bg-warning text-status-foreground"
                      : "border-success bg-success text-status-foreground"
                  : "border-border bg-card hover:border-border-strong hover:bg-muted",
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
      <div className="flex justify-between text-caption text-subtle-foreground">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </FieldShell>
  );
}

// ── Range of motion ──────────────────────────────────────────

function RomField({ field, value, sides, onChange }: {
  field: Extract<Field, { kind: "rom" }>;
  value: Record<string, Partial<Record<SideKey, number>>>;
  sides: SideKey[];
  onChange: (v: unknown) => void;
}) {
  const set = (movement: string, side: SideKey, n: number | undefined) => {
    const next = { ...value, [movement]: { ...(value[movement] ?? {}), [side]: n } };
    if (n === undefined) delete next[movement][side];
    onChange(next);
  };
  return (
    <FieldShell label={field.label}>
      <div className="overflow-hidden rounded-[10px] border">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b bg-surface-sunken px-3 py-1.5 text-caption font-semibold tracking-[0.03em] text-muted-foreground uppercase">
          <span>Movement · normal</span>
          <span className="flex gap-2">
            {sides.map((s) => <span key={s} className="w-[104px] text-center">{SIDE_NAME[s]}</span>)}
          </span>
        </div>
        {field.movements.map((m) => (
          <div key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2 last:border-b-0">
            <span className="min-w-0">
              <span className="block truncate font-medium">{m.label}</span>
              <span className="num text-caption text-subtle-foreground">{m.normal}°</span>
            </span>
            <span className="flex gap-2">
              {sides.map((s) => {
                const v = value[m.id]?.[s];
                const abnormal = v !== undefined && (m.normal === 0 ? v > 0 : v < m.normal * 0.8);
                return (
                  <span key={s} className="flex w-[104px] items-center gap-1">
                    <input
                      inputMode="numeric"
                      aria-label={`${m.label} ${SIDE_NAME[s]} degrees`}
                      value={v ?? ""}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, "").slice(0, 3);
                        set(m.id, s, raw === "" ? undefined : Math.min(Number(raw), 200));
                      }}
                      className={cn(
                        "num h-10 w-14 rounded-md border bg-card px-2 text-center coarse:h-11",
                        abnormal ? "border-warning/60 bg-warning-subtle text-warning" : "border-input",
                      )}
                      placeholder="—"
                    />
                    <button
                      type="button"
                      onClick={() => set(m.id, s, m.normal)}
                      className="h-10 min-w-10 rounded-md px-2 text-caption font-medium text-brand hover:bg-brand-subtle coarse:h-11 coarse:min-w-11"
                      aria-label={`Set ${m.label} ${SIDE_NAME[s]} to normal`}
                      title="Normal"
                    >
                      N
                    </button>
                  </span>
                );
              })}
            </span>
          </div>
        ))}
      </div>
    </FieldShell>
  );
}

// ── Grids: special tests, neurovascular, power, reflexes ─────

function GridField({ field, value, sides, onChange }: {
  field: Extract<Field, { kind: "grid" }>;
  value: Record<string, unknown>;
  sides: SideKey[];
  onChange: (v: unknown) => void;
}) {
  const abnormal = new Set(field.abnormal ?? []);
  const normalOption = field.options.find((o) => !abnormal.has(o));
  const cols = field.sided ? sides : (["R"] as SideKey[]);

  const set = (row: string, side: SideKey, opt: string | undefined) => {
    if (!field.sided) {
      const next = { ...value, [row]: opt };
      if (opt === undefined) delete next[row];
      return onChange(next);
    }
    const cur = { ...((value[row] as Record<string, string>) ?? {}) };
    if (opt === undefined) delete cur[side];
    else cur[side] = opt;
    onChange({ ...value, [row]: cur });
  };

  /** One tap to mark every row normal (e.g. neurovascular intact) — then only change the exceptions. */
  const allNormal = () => {
    if (!normalOption) return;
    const next: Record<string, unknown> = {};
    for (const r of field.rows) {
      next[r.id] = field.sided ? Object.fromEntries(cols.map((s) => [s, normalOption])) : normalOption;
    }
    onChange(next);
  };

  return (
    <FieldShell
      label={field.label}
      aside={
        normalOption && (
          <button type="button" onClick={allNormal} className="min-h-9 rounded-md px-2 text-sm font-medium text-brand hover:bg-brand-subtle coarse:min-h-11">
            All {normalOption === "−" ? "negative" : normalOption.toLowerCase()}
          </button>
        )
      }
    >
      <div className="overflow-hidden rounded-[10px] border">
        {field.sided && (
          <div className="hidden grid-cols-[minmax(0,1fr)_auto] gap-3 border-b bg-surface-sunken px-3 py-1.5 text-caption font-semibold tracking-[0.03em] text-muted-foreground uppercase sm:grid">
            <span>{field.label}</span>
            <span className="flex gap-3">
              {cols.map((s) => (
                <span key={s} className="text-center" style={{ width: segWidth(field.options.length) }}>{SIDE_NAME[s]}</span>
              ))}
            </span>
          </div>
        )}
        {field.rows.map((row) => (
          <div key={row.id} className="grid grid-cols-1 gap-2 border-b px-3 py-2 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3">
            <span className="min-w-0 truncate font-medium" title={row.hint}>
              {row.label}
              {row.hint && <span className="ml-2 hidden text-caption font-normal text-subtle-foreground xl:inline">{row.hint}</span>}
            </span>
            <span className="flex flex-wrap gap-3">
              {cols.map((s) => {
                const cur = field.sided ? (value[row.id] as Record<string, string> | undefined)?.[s] : (value[row.id] as string | undefined);
                return (
                  <span key={s} className="flex items-center gap-1.5">
                    {field.sided && <span className="w-4 text-caption font-semibold text-subtle-foreground sm:hidden">{s}</span>}
                    <Segmented
                      label={`${row.label}${field.sided ? ` ${SIDE_NAME[s]}` : ""}`}
                      options={field.options}
                      abnormal={abnormal}
                      value={cur}
                      onChange={(o) => set(row.id, s, o)}
                    />
                  </span>
                );
              })}
            </span>
          </div>
        ))}
      </div>
    </FieldShell>
  );
}

const segWidth = (n: number) => `${n * 40 + (n - 1) * 2}px`;

function Segmented({ label, options, abnormal, value, onChange }: {
  label: string; options: string[]; abnormal: Set<string>; value: string | undefined; onChange: (v: string | undefined) => void;
}) {
  return (
    <span role="radiogroup" aria-label={label} className="inline-flex gap-0.5 rounded-[10px] bg-surface-sunken p-0.5 ring-1 ring-border ring-inset">
      {options.map((o) => {
        const on = value === o;
        const bad = abnormal.has(o);
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${label}: ${o === "−" ? "negative" : o === "+" ? "positive" : o === "±" ? "equivocal" : o}`}
            onClick={() => onChange(on ? undefined : o)}
            className={cn(
              "num flex h-9 min-w-10 items-center justify-center rounded-md px-1.5 text-sm font-semibold transition-colors coarse:h-11",
              on ? (bad ? (o === "Absent" || o === "+" || Number(o) <= 2 ? "bg-danger text-status-foreground" : "bg-warning text-status-foreground") : "bg-brand-subtle text-brand ring-1 ring-brand/40") : "text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            {o.length > 3 ? o.slice(0, 3) : o}
          </button>
        );
      })}
    </span>
  );
}

/** Render every section of a template. */
export function TemplateSections({
  sections, answers, sides, onAnswer, renderSection,
}: {
  sections: { id: string; title: string; fields: Field[] }[];
  answers: Answers;
  sides: SideKey[];
  onAnswer: (fieldId: string, v: unknown) => void;
  renderSection: (section: { id: string; title: string }, body: React.ReactNode, filled: number) => React.ReactNode;
}) {
  return (
    <>
      {sections.map((s) => {
        const filled = s.fields.filter((f) => answers[f.id] !== undefined && answers[f.id] !== "" && !(Array.isArray(answers[f.id]) && !(answers[f.id] as unknown[]).length)).length;
        return renderSection(
          s,
          <div className="grid grid-cols-1 gap-5">
            {s.fields.map((f) => (
              <ExamField key={f.id} field={f} value={answers[f.id]} sides={sides} onChange={(v) => onAnswer(f.id, v)} />
            ))}
          </div>,
          filled,
        );
      })}
    </>
  );
}
