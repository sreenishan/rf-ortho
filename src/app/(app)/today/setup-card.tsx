"use client";

import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle, X } from "lucide-react";
import { Progress } from "@/components/patterns/misc";
import type { SetupStep } from "@/features/today/setup";
import { cn } from "@/lib/utils";
import { useLocalFlag } from "@/hooks/use-local-flag";

const HIDE_KEY = "rfo:setup-hidden";

/** Getting-started checklist for a new clinic. Steps tick themselves off; "Hide" is remembered on this device only. */
export function SetupCard({ steps }: { steps: SetupStep[] }) {
  const [hidden, toggleHidden] = useLocalFlag(HIDE_KEY);
  const done = steps.filter((s) => s.done).length;
  if (hidden || done === steps.length) return null;

  return (
    <section aria-labelledby="setup-title" className="surface-soft mb-5 p-4 md:mb-6 md:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="setup-title" className="text-base font-semibold tracking-tight md:text-[1.0625rem]">
            Set up your clinic
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            <span className="num">{done}</span> of <span className="num">{steps.length}</span> done. A few minutes now and your prescriptions and receipts look right from day one.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleHidden}
          className="flex size-10 shrink-0 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground coarse:size-11"
          aria-label="Hide setup checklist"
        >
          <X className="size-4" strokeWidth={1.75} />
        </button>
      </div>
      <Progress value={Math.round((done / steps.length) * 100)} className="mt-3" label="Clinic setup progress" />
      <ol className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1.5 md:grid-cols-2 xl:grid-cols-5">
        {steps.map((s) => (
          <li key={s.key} className="min-w-0">
            <Link
              href={s.href}
              className={cn(
                "flex min-h-14 items-center gap-2.5 rounded-[10px] border bg-card px-3 py-2 hover:border-border-strong",
                s.done && "bg-surface-sunken",
              )}
            >
              {s.done ? (
                <CheckCircle2 className="size-5 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
              ) : (
                <Circle className="size-5 shrink-0 text-subtle-foreground" strokeWidth={1.75} aria-hidden />
              )}
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm font-medium", s.done && "text-muted-foreground line-through decoration-1")}>{s.label}</span>
                <span className="block truncate text-caption text-muted-foreground">{s.done ? "Done" : s.hint}</span>
              </span>
              {!s.done && <ChevronRight className="size-4 shrink-0 text-subtle-foreground" strokeWidth={1.75} aria-hidden />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
