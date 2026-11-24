"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Cloud, FileText, Loader2, Lock, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DictateButton } from "@/components/dictation/dictation";
import { SectionCard } from "@/components/patterns/section-card";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Pill } from "@/components/patterns/misc";
import { ExamField } from "@/components/clinical/exam-fields";
import { useAutosave } from "@/hooks/use-autosave";
import { opNoteTemplateFor } from "@/clinical/op-notes";
import { saveOpNote, signOpNote } from "@/features/surgery/actions";
import type { OpNoteInput } from "@/features/surgery/schema";
import type { CaseData } from "@/features/surgery/queries";

export function OpNoteCard({ data, templateId, isDoctor, canEdit }: { data: CaseData; templateId: string; isDoctor: boolean; canEdit: boolean }) {
  const router = useRouter();
  const tmpl = opNoteTemplateFor(data.opNote?.templateId ?? templateId);
  const [note, setNote] = useState<OpNoteInput>({
    answers: data.opNote?.answers ?? {},
    steps: data.opNote?.steps || tmpl.steps,
    findings: data.opNote?.findings ?? "",
    complications: data.opNote?.complications ?? "",
    postOpPlan: data.opNote?.postOpPlan ?? "",
  });
  const [signed, setSigned] = useState(!!data.opNote?.signedAt);
  const [busy, start] = useTransition();
  const locked = signed || !canEdit;
  const save = useCallback((n: OpNoteInput) => saveOpNote(data.id, n), [data.id]);
  const { status, flush } = useAutosave(note, save, 900, !locked);
  const notStarted = data.status === "ADVISED" || data.status === "PRE_OP";

  const sign = (value: boolean) =>
    start(async () => {
      if (value && !(await flush())) return void toast.error("Couldn’t save the latest changes");
      if (value && !data.opNote) {
        const r = await saveOpNote(data.id, note);
        if (!r.ok) return void toast.error(r.error);
      }
      const res = await signOpNote(data.id, value);
      if (!res.ok) return void toast.error(res.error);
      setSigned(value);
      toast.success(value ? "Op note signed" : "Op note re-opened for amendment");
      router.refresh();
    });

  const planOptions = tmpl.postOp;
  const planChosen = planOptions.filter((p) => note.postOpPlan.split("\n").includes(p));

  return (
    <SectionCard
      title={`Op note · ${tmpl.title}`}
      defaultOpen={!notStarted}
      action={
        <span className="flex items-center gap-2">
          {signed ? <Pill tone="success"><Lock className="size-3" strokeWidth={1.75} /> Signed</Pill> : status === "saving" ? (
            <span className="inline-flex items-center gap-1 text-sm text-subtle-foreground"><Loader2 className="size-3.5 animate-spin" /> Saving…</span>
          ) : data.opNote || status === "saved" ? (
            <span className="inline-flex items-center gap-1 text-sm text-subtle-foreground"><Cloud className="size-3.5" strokeWidth={1.75} /> Saved</span>
          ) : null}
        </span>
      }
      mobileAction={false}
      bodyClassName="p-4 md:p-5"
    >
      {notStarted && !data.opNote && (
        <p className="mb-4 rounded-[10px] bg-surface-sunken px-3 py-2 text-sm text-muted-foreground">
          Usually written on the day of surgery. Fields are ready whenever you are.
        </p>
      )}
      <fieldset disabled={locked} className="m-0 grid min-w-0 grid-cols-1 gap-5 border-0 p-0">
        <legend className="sr-only">Operation note</legend>
        {tmpl.fields.map((f) => (
          <ExamField
            key={f.id}
            field={f}
            value={note.answers[f.id]}
            sides={["R"]}
            onChange={(v) =>
              setNote((n) => {
                const answers = { ...n.answers };
                if (v === undefined || (Array.isArray(v) && !v.length)) delete answers[f.id];
                else answers[f.id] = v;
                return { ...n, answers };
              })
            }
          />
        ))}
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="op-findings" className="text-sm font-medium text-muted-foreground">Additional findings</label>
            <DictateButton label="additional findings" value={note.findings} onChange={(v) => setNote((n) => ({ ...n, findings: v }))} disabled={locked} />
          </div>
          <Textarea id="op-findings" rows={2} value={note.findings} onChange={(e) => setNote((n) => ({ ...n, findings: e.target.value }))} />
        </div>
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="op-steps" className="text-sm font-medium text-muted-foreground">Procedure steps</label>
            <DictateButton label="procedure steps" value={note.steps} onChange={(v) => setNote((n) => ({ ...n, steps: v }))} disabled={locked} />
          </div>
          <Textarea id="op-steps" rows={7} value={note.steps} onChange={(e) => setNote((n) => ({ ...n, steps: e.target.value }))} />
        </div>
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="op-complications" className="text-sm font-medium text-muted-foreground">Complications</label>
            <DictateButton label="complications" value={note.complications} onChange={(v) => setNote((n) => ({ ...n, complications: v }))} disabled={locked} />
          </div>
          <Textarea id="op-complications" rows={2} value={note.complications} onChange={(e) => setNote((n) => ({ ...n, complications: e.target.value }))} placeholder="Nil" />
        </div>
        <div className="grid gap-2">
          <span className="text-sm font-medium text-muted-foreground">Post-op plan</span>
          <ChipGroup
            multi
            size="sm"
            options={planOptions}
            value={planChosen}
            onChange={(chosen) => {
              const custom = note.postOpPlan.split("\n").filter((l) => l && !planOptions.includes(l));
              setNote((n) => ({ ...n, postOpPlan: [...chosen, ...custom].join("\n") }));
            }}
            aria-label="Post-op plan"
          />
        </div>
      </fieldset>
      <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
        <Button variant="outline" asChild>
          <a href={`/api/pdf/op-note/${data.id}`} target="_blank" rel="noopener"><FileText strokeWidth={1.75} /> Op note PDF</a>
        </Button>
        {isDoctor && !signed && (
          <Button onClick={() => sign(true)} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Sign op note
          </Button>
        )}
        {isDoctor && signed && (
          <Button variant="ghost" onClick={() => sign(false)} disabled={busy}><PenLine strokeWidth={1.75} /> Amend</Button>
        )}
      </div>
    </SectionCard>
  );
}
