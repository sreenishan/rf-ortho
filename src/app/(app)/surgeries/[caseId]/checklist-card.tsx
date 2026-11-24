"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SectionCard } from "@/components/patterns/section-card";
import { Progress } from "@/components/patterns/misc";
import { cn } from "@/lib/utils";
import { CHECKLIST_GROUP_LABEL, checklistProgress, type ChecklistGroup, type ChecklistItem, type ChecklistStatus } from "@/clinical/procedures";
import { updateChecklistItem } from "@/features/surgery/actions";

const GROUPS: ChecklistGroup[] = ["investigations", "fitness", "consent", "insurance"];
const OPTIONS: { value: ChecklistStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "DONE", label: "Done" },
  { value: "NA", label: "N/A" },
];

export function ChecklistCard({ caseId, items, disabled }: { caseId: string; items: ChecklistItem[]; disabled?: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [list, apply] = useOptimistic(items, (state, u: { key: string; status: ChecklistStatus }) =>
    state.map((i) => (i.key === u.key ? { ...i, status: u.status } : i)),
  );
  const prog = checklistProgress(list);

  const set = (key: string, status: ChecklistStatus) =>
    start(async () => {
      apply({ key, status });
      const res = await updateChecklistItem(caseId, { key, status });
      if (!res.ok) toast.error(res.error);
      router.refresh();
    });

  const markGroup = (g: ChecklistGroup) =>
    start(async () => {
      for (const i of list.filter((x) => x.group === g && x.status === "PENDING")) {
        apply({ key: i.key, status: "DONE" });
        const res = await updateChecklistItem(caseId, { key: i.key, status: "DONE" });
        if (!res.ok) return void toast.error(res.error);
      }
      router.refresh();
    });

  return (
    <SectionCard
      title="Pre-op checklist"
      count={prog.total - prog.done || undefined}
      action={<span className="num text-sm text-muted-foreground">{prog.done}/{prog.total} done</span>}
      mobileAction={false}
    >
      <div className="px-4 pt-4 md:px-5">
        <Progress value={prog.pct} tone={prog.pct === 100 ? "success" : prog.pct >= 60 ? "warning" : "danger"} label="Checklist progress" />
      </div>
      {GROUPS.map((g) => {
        const rows = list.filter((i) => i.group === g);
        if (!rows.length) return null;
        const pending = rows.filter((r) => r.status === "PENDING").length;
        return (
          <div key={g} className="border-b last:border-b-0">
            <div className="flex items-center justify-between px-4 pt-4 pb-1 md:px-5">
              <h3 className="eyebrow">{CHECKLIST_GROUP_LABEL[g]}</h3>
              {!disabled && pending > 1 && (
                <button type="button" onClick={() => markGroup(g)} className="min-h-9 rounded-md px-2 text-sm font-medium text-brand hover:bg-brand-subtle">
                  Mark all done
                </button>
              )}
            </div>
            <ul className="pb-2">
              {rows.map((i) => (
                <li key={i.key} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2 md:px-5">
                  <span className={cn("min-w-0 flex-1 text-sm", i.status === "DONE" && "text-muted-foreground line-through decoration-border-strong", i.status === "NA" && "text-subtle-foreground")}>
                    {i.label}
                  </span>
                  <span role="radiogroup" aria-label={i.label} className="inline-flex gap-0.5 rounded-[10px] bg-surface-sunken p-0.5">
                    {OPTIONS.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={i.status === o.value}
                        disabled={disabled}
                        onClick={() => set(i.key, o.value)}
                        className={cn(
                          "h-8 rounded-lg px-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:h-10",
                          i.status === o.value
                            ? o.value === "DONE"
                              ? "bg-success-subtle text-success ring-1 ring-success/30"
                              : o.value === "NA"
                                ? "bg-card text-foreground shadow-card ring-1 ring-border-strong"
                                : "bg-warning-subtle text-warning ring-1 ring-warning/30"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </SectionCard>
  );
}
