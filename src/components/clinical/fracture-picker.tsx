"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { cn } from "@/lib/utils";
import { AO_SEGMENTS, FRACTURE_SYSTEMS, SYSTEM_LABEL } from "@/clinical/fractures";
import type { FractureSystemId } from "@/clinical/types";

/** Pick a fracture classification with small visual hints. Returns { system, code } or null to clear. */
export function FracturePicker({
  open, onOpenChange, systems, value, onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  systems: FractureSystemId[];
  value: { system: FractureSystemId | null; code: string | null };
  onPick: (v: { system: FractureSystemId; code: string } | null) => void;
}) {
  const [system, setSystem] = useState<FractureSystemId>(value.system ?? systems[0]);
  const [aoSeg, setAoSeg] = useState<string | null>(value.system === "AO_OTA" ? value.code?.split("-")[0] ?? null : null);
  const [aoType, setAoType] = useState<string | null>(value.system === "AO_OTA" ? value.code?.split("-")[1]?.[0] ?? null : null);

  const choose = (code: string) => {
    onPick({ system, code });
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Fracture classification"
      description="Pick the system, then the type. Tap again to change."
      className="sm:max-w-2xl"
      footer={
        value.system ? (
          <Button variant="ghost" onClick={() => { onPick(null); onOpenChange(false); }}>Clear classification</Button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <div role="tablist" aria-label="Classification system" className="flex flex-wrap gap-2">
          {systems.map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={system === s}
              onClick={() => setSystem(s)}
              className={cn(
                "h-9 rounded-full border px-3.5 text-sm font-medium coarse:h-11",
                system === s ? "border-brand/50 bg-brand-subtle text-brand" : "border-border bg-card hover:border-border-strong hover:bg-muted",
              )}
            >
              {SYSTEM_LABEL[s]}
              {s !== "AO_OTA" && <span className="ml-1 font-normal text-subtle-foreground">· {FRACTURE_SYSTEMS[s].appliesTo}</span>}
            </button>
          ))}
        </div>

        {system === "AO_OTA" ? (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {AO_SEGMENTS.map((seg) => (
                <button
                  key={seg.code}
                  type="button"
                  onClick={() => { setAoSeg(seg.code); setAoType(null); }}
                  className={cn("min-h-12 rounded-[10px] border px-3 py-2 text-left text-sm", aoSeg === seg.code ? "border-brand/50 bg-brand-subtle" : "border-border bg-card hover:border-border-strong hover:bg-muted")}
                >
                  <span className="num font-mono font-semibold text-navy">{seg.code}</span> {seg.label}
                </button>
              ))}
            </div>
            {aoSeg && (
              <div className="grid gap-2 sm:grid-cols-3">
                {(["A", "B", "C"] as const).map((t) => (
                  <div key={t} className={cn("rounded-[10px] border p-3", aoType === t && "border-brand/50 bg-brand-subtle/50")}>
                    <button type="button" onClick={() => setAoType(t)} className="w-full text-left">
                      <span className="font-semibold">{aoSeg}-{t}</span>
                      <span className="block text-sm text-muted-foreground">{AO_SEGMENTS.find((s) => s.code === aoSeg)!.types[t]}</span>
                    </button>
                    {aoType === t && (
                      <div className="mt-2 flex gap-1.5">
                        {[1, 2, 3].map((g) => {
                          const code = `${aoSeg}-${t}${g}`;
                          return (
                            <Button key={g} size="sm" variant={value.code === code ? "default" : "outline"} onClick={() => choose(code)}>
                              {t}{g}
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FRACTURE_SYSTEMS[system].classes!.map((c) => {
              const on = value.system === system && value.code === c.code;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => choose(c.code)}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                    on ? "border-brand/50 bg-brand-subtle" : "border-border bg-card shadow-card hover:border-border-strong",
                  )}
                >
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-[10px] bg-surface-sunken">
                    <FractureHint system={system} code={c.code} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold">
                      {SYSTEM_LABEL[system]} {c.code}
                      {on && <Check className="size-4 text-brand" strokeWidth={1.75} aria-hidden />}
                    </span>
                    <span className="block text-sm font-medium">{c.label}</span>
                    <span className="block text-sm text-muted-foreground">{c.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </ResponsiveDialog>
  );
}

/** Tiny schematic glyphs — teaching aids, not anatomy. */
export function FractureHint({ system, code }: { system: FractureSystemId; code: string }) {
  const bone = { fill: "var(--card)", stroke: "var(--foreground)", strokeWidth: 1.5, strokeLinejoin: "round" as const };
  const crack = { stroke: "var(--danger)", strokeWidth: 2.2, fill: "none", strokeLinecap: "round" as const };
  const dep = { fill: "var(--danger)", opacity: 0.35 };
  return (
    <svg viewBox="0 0 60 60" className="size-14" aria-hidden>
      {system === "SCHATZKER" && (
        <>
          <path d="M8 18 L52 18 L46 30 L38 34 L38 56 L22 56 L22 34 L14 30 Z" {...bone} />
          {["I", "II", "V", "VI"].includes(code) && <path d="M40 18 L36 32" {...crack} />}
          {["II", "III"].includes(code) && <ellipse cx={code === "III" ? 38 : 44} cy="21" rx="6" ry="3" {...dep} />}
          {["IV", "V", "VI"].includes(code) && <path d="M20 18 L24 32" {...crack} />}
          {code === "VI" && <path d="M22 40 L38 38" {...crack} />}
        </>
      )}
      {system === "GARDEN" && (
        <>
          <circle cx={code === "IV" ? 20 : code === "III" ? 18 : 16} cy={code === "IV" ? 14 : 16} r="10" {...bone} />
          <path d="M22 22 L40 32 L44 56 L32 56 L30 38 L18 30" {...bone} />
          {code === "I" && <path d="M22 20 L26 26" {...crack} />}
          {code !== "I" && <path d="M20 22 L28 28" {...crack} />}
        </>
      )}
      {system === "NEER" && (
        <>
          <path d="M18 10 Q40 4 46 22 L42 30 L36 32 L36 56 L24 56 L24 32 L18 26 Z" {...bone} />
          {code !== "1-part" && <path d="M22 30 L40 30" {...crack} />}
          {["3-part", "4-part", "FD"].includes(code) && <path d="M38 12 L36 28" {...crack} />}
          {["4-part", "FD"].includes(code) && <path d="M24 14 L28 28" {...crack} />}
          {code === "FD" && <circle cx="50" cy="10" r="4" {...dep} />}
        </>
      )}
      {system === "WEBER" && (
        <>
          <rect x="10" y="4" width="14" height="44" rx="5" {...bone} />
          <rect x="34" y="4" width="8" height="48" rx="3" {...bone} />
          <path d="M6 36 L50 36" stroke="var(--brand)" strokeDasharray="3 3" strokeWidth="1.2" />
          <path d={code === "A" ? "M33 46 L43 42" : code === "B" ? "M33 39 L43 33" : "M33 22 L43 16"} {...crack} />
        </>
      )}
    </svg>
  );
}
