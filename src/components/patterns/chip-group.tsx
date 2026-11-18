"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type ChipOption = { value: string; label: string; hint?: string; tone?: "danger" | "warning" | "success" };

type Props = {
  options: ChipOption[] | string[];
  className?: string;
  size?: "md" | "sm";
  "aria-label"?: string;
} & (
  | { multi?: false; value: string | null | undefined; onChange: (v: string | null) => void }
  | { multi: true; value: string[] | null | undefined; onChange: (v: string[]) => void }
);

/**
 * Tap-to-select chips — the main input on consult screens.
 * Single mode: tapping the selected chip clears it. Multi mode: toggles.
 */
export function ChipGroup(props: Props) {
  const opts: ChipOption[] = props.options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const selected = props.multi ? new Set(props.value ?? []) : new Set(props.value ? [props.value] : []);

  const toggle = (v: string) => {
    if (props.multi) {
      const next = new Set(selected);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      props.onChange(opts.map((o) => o.value).filter((x) => next.has(x)));
    } else {
      props.onChange(selected.has(v) ? null : v);
    }
  };

  return (
    <div role="group" aria-label={props["aria-label"]} className={cn("flex flex-wrap gap-2", props.className)}>
      {opts.map((o) => {
        const on = selected.has(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            title={o.hint}
            onClick={() => toggle(o.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 font-medium transition-colors duration-150 select-none",
              props.size === "sm" ? "h-8 text-sm coarse:h-10" : "h-9 text-[0.9375rem] coarse:h-11",
              on
                ? o.tone === "danger"
                  ? "border-danger/40 bg-danger-subtle text-danger"
                  : o.tone === "warning"
                    ? "border-warning/40 bg-warning-subtle text-warning"
                    : "border-brand/50 bg-brand-subtle text-brand"
                : "border-border bg-card text-foreground hover:border-border-strong hover:bg-muted",
            )}
          >
            {on && props.multi && <Check className="size-3.5" strokeWidth={2.5} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
