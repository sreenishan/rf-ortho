"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/patterns/section-card";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { Pill } from "@/components/patterns/misc";
import { COMPLICATION_LABEL, COMPLICATION_TYPES, type Complication, type ComplicationType } from "@/clinical/complications";
import { addComplication, setComplicationRemoved } from "@/features/surgery/actions";

const day = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** Post-op complications on this case. Feeds the surgeon dashboard. */
export function ComplicationsCard({ caseId, list, surgeryDate, canEdit }: { caseId: string; list: Complication[]; surgeryDate: string | null; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();

  const remove = (c: Complication) =>
    start(async () => {
      const res = await setComplicationRemoved(caseId, c.id, true);
      if (!res.ok) return void toast.error(res.error);
      router.refresh();
      toast(`Removed: ${COMPLICATION_LABEL[c.type]}`, {
        action: {
          label: "Undo",
          onClick: async () => {
            const r = await setComplicationRemoved(caseId, c.id, false);
            if (!r.ok) return void toast.error(r.error);
            router.refresh();
          },
        },
      });
    });

  return (
    <SectionCard
      title="Complications"
      count={list.length || undefined}
      action={canEdit ? <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><Plus strokeWidth={1.75} /> Record</Button> : undefined}
    >
      <div className="px-4 py-4 md:px-5">
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">None recorded.</p>
        ) : (
          <ul className="grid gap-2" aria-label="Recorded complications">
            {list.map((c) => (
              <li key={c.id} className="flex items-start gap-2 rounded-[10px] border bg-card px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {COMPLICATION_LABEL[c.type]}
                    <Pill tone={c.severity === "major" ? "danger" : "warning"} dot>{c.severity === "major" ? "Major" : "Minor"}</Pill>
                  </p>
                  <p className="num mt-0.5 text-caption text-muted-foreground">
                    {day.format(new Date(`${c.on}T00:00:00Z`))}{c.note ? ` · ${c.note}` : ""} · {c.by}
                  </p>
                </div>
                {canEdit && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${COMPLICATION_LABEL[c.type]}`} onClick={() => remove(c)}>
                    <X strokeWidth={1.75} />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {open && <AddDialog caseId={caseId} surgeryDate={surgeryDate} onClose={() => setOpen(false)} />}
    </SectionCard>
  );
}

function AddDialog({ caseId, surgeryDate, onClose }: { caseId: string; surgeryDate: string | null; onClose: () => void }) {
  const router = useRouter();
  const [type, setType] = useState<ComplicationType | null>(null);
  const [severity, setSeverity] = useState<"minor" | "major">("minor");
  const [on, setOn] = useState(todayIst());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      setError(undefined);
      if (!type) return setError("Choose what happened");
      const res = await addComplication(caseId, { type, severity, on, note });
      if (!res.ok) return setError(res.error);
      toast.success(`Recorded: ${COMPLICATION_LABEL[type]}`);
      onClose();
      router.refresh();
    });
  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Record a complication"
      description="Counted on the surgeon dashboard. Major = needed a return to theatre, readmission, or changed the outcome."
      footer={<Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button>}
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="What happened">
          <ChipGroup size="sm" aria-label="Complication" options={COMPLICATION_TYPES.map((t) => ({ value: t.value, label: t.label }))} value={type} onChange={(v) => setType(v as ComplicationType | null)} />
        </Field>
        <Field label="Severity">
          <ChipGroup aria-label="Severity" options={[{ value: "minor", label: "Minor", tone: "warning" }, { value: "major", label: "Major", tone: "danger" }]} value={severity} onChange={(v) => v && setSeverity(v as "minor" | "major")} />
        </Field>
        <Field label="Date noticed" htmlFor="cx-date">
          <Input id="cx-date" type="date" value={on} min={surgeryDate ?? undefined} max={todayIst()} onChange={(e) => setOn(e.target.value)} className="num w-48" />
        </Field>
        <Field label="Note" htmlFor="cx-note" optional={type !== "OTHER"}>
          <Input id="cx-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. treated with oral antibiotics, settled" />
        </Field>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      </div>
    </ResponsiveDialog>
  );
}
