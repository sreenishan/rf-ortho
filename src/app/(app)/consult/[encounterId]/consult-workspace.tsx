"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle, Check, ChevronLeft, Cloud, FileText, Loader2, Lock, MessageCircle, PenLine, Printer, Scissors, Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SectionCard } from "@/components/patterns/section-card";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Pill, SEX_SHORT } from "@/components/patterns/misc";
import { BodyDiagram } from "@/components/clinical/body-diagram";
import { TemplateSections, sidesFor } from "@/components/clinical/exam-fields";
import { DiagnosisEditor } from "@/components/clinical/diagnosis-editor";
import { RxEditor } from "@/components/clinical/rx-editor";
import { useAutosave } from "@/hooks/use-autosave";
import { HandoutPicker } from "@/components/clinical/handout-picker";
import { DictateButton } from "@/components/dictation/dictation";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { cn } from "@/lib/utils";
import { REGIONS, REGION_LABEL, TEMPLATE_BY_REGION } from "@/clinical/templates";
import { summarizeAnswers } from "@/clinical/summary";
import { amendConsult, saveConsult, sendPrescriptionWhatsApp, signConsult } from "@/features/encounters/actions";
import { startConsult } from "@/features/appointments/actions";
import type { ConsultDraft } from "@/features/encounters/schema";
import type { ConsultData } from "@/features/encounters/queries";
import { PastVisits, RxPreview } from "./side-panes";
import { AdviseSurgeryDialog } from "./advise-surgery-dialog";
import { useIntegrations } from "@/components/integrations";

const SIDES = [
  { value: "RIGHT", label: "Right" },
  { value: "LEFT", label: "Left" },
  { value: "BILATERAL", label: "Both" },
];

export function ConsultWorkspace({
  data, role, clinicLine,
}: {
  data: ConsultData;
  role: "DOCTOR" | "ASSISTANT" | "FRONT_DESK";
  clinicLine: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<ConsultDraft>(data.draft);
  const [signed, setSigned] = useState(data.encounter.status === "SIGNED");
  const [adviseOpen, setAdviseOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, start] = useTransition();
  const stash = useRef<Record<string, ConsultDraft["answers"]>>({ [draft.region]: draft.answers });
  const dxRef = useRef<HTMLInputElement>(null);
  const rxRef = useRef<HTMLInputElement>(null);
  const isDoctor = role === "DOCTOR";
  const locked = signed;

  const baseTmpl = TEMPLATE_BY_REGION[draft.region];
  // Apply the clinic’s hidden-field settings (Settings → Templates).
  const tmpl = useMemo(() => {
    const hidden = new Set(data.hiddenFields[baseTmpl.id] ?? []);
    if (!hidden.size) return baseTmpl;
    const sections = baseTmpl.sections
      .map((s) => ({ ...s, fields: s.fields.filter((f) => !hidden.has(f.id)) }))
      .filter((s) => s.fields.length > 0);
    return { ...baseTmpl, sections };
  }, [baseTmpl, data.hiddenFields]);
  const sides = sidesFor(draft.side);
  // Quick diagnosis chips: pinned first (any region), then the doctor’s most-used for this region, then the template’s common list.
  const preferredDx = useMemo(
    () =>
      Array.from(
        new Set([
          ...data.favouriteDx.slice(0, data.pinnedCount),
          ...data.favouriteDx.slice(data.pinnedCount).filter((c) => tmpl.commonDiagnoses.includes(c)),
          ...tmpl.commonDiagnoses,
        ]),
      ),
    [data.favouriteDx, data.pinnedCount, tmpl.commonDiagnoses],
  );
  const findings = useMemo(() => summarizeAnswers(tmpl, draft.answers), [tmpl, draft.answers]);

  const save = useCallback((d: ConsultDraft) => saveConsult(data.encounter.id, d), [data.encounter.id]);
  const { status, error, flush } = useAutosave(draft, save, 700, !locked);

  const patch = (p: Partial<ConsultDraft>) => setDraft((d) => ({ ...d, ...p }));

  const setRegion = (region: ConsultDraft["region"], side?: ConsultDraft["side"]) =>
    setDraft((d) => {
      if (region === d.region) return side !== undefined ? { ...d, side } : d;
      stash.current[d.region] = d.answers; // keep answers per template so switching back restores them
      return {
        ...d,
        region,
        side: side !== undefined ? side : region === "SPINE" ? "NOT_APPLICABLE" : d.side === "NOT_APPLICABLE" ? null : d.side,
        answers: stash.current[region] ?? {},
      };
    });

  // ── Actions ────────────────────────────────────────────────
  const print = () =>
    start(async () => {
      if (!locked && !(await flush())) return void toast.error("Couldn’t save the latest changes. Check the connection and try again.");
      window.open(`/api/pdf/prescription/${data.encounter.id}`, "_blank", "noopener");
    });

  const printExercises = () =>
    start(async () => {
      if (!locked && !(await flush())) return void toast.error("Couldn’t save the latest changes. Check the connection and try again.");
      window.open(`/api/pdf/prescription/${data.encounter.id}?part=exercises`, "_blank", "noopener");
    });
  // Operations already done → post-op rehab handouts are suggested.
  const postOpProcedures = useMemo(
    () => data.activeCases.filter((c) => c.status === "DONE" || c.status === "FOLLOW_UP").map((c) => c.procedureCode),
    [data.activeCases],
  );

  const sendWhatsApp = () =>
    start(async () => {
      if (!locked && !(await flush())) return void toast.error("Couldn’t save the latest changes.");
      const res = await sendPrescriptionWhatsApp(data.encounter.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Prescription sent on WhatsApp to ${res.data.sentTo}`, {
        action: { label: "Outbox", onClick: () => router.push("/outbox") },
      });
      router.refresh();
    });

  const sign = () =>
    start(async () => {
      if (!draft.diagnoses.length) {
        dxRef.current?.focus();
        return void toast.error("Add a diagnosis before signing");
      }
      if (!(await flush())) return void toast.error("Couldn’t save the latest changes.");
      const res = await signConsult(data.encounter.id);
      if (!res.ok) return void toast.error(res.error);
      setSigned(true);
      const next = res.data.next;
      toast.success("Visit signed", {
        description: next ? `Next: token ${next.tokenNo} · ${next.name}` : "No one else waiting",
        duration: 8000,
        action: next
          ? {
              label: `Call token ${next.tokenNo}`,
              onClick: async () => {
                const r = await startConsult(next.appointmentId);
                if (r.ok) router.push(`/consult/${r.data.encounterId}`);
                else toast.error(r.error);
              },
            }
          : { label: "Today", onClick: () => router.push("/today") },
      });
      router.refresh();
    });

  const amend = () =>
    start(async () => {
      const res = await amendConsult(data.encounter.id);
      if (!res.ok) return void toast.error(res.error);
      setSigned(false);
      toast("Visit re-opened for amendment. Changes are recorded in the audit log.");
    });

  useHotkeys(
    {
      "mod+enter": () => isDoctor && !locked && sign(),
      "mod+p": () => print(),
      d: () => dxRef.current?.focus(),
      m: () => rxRef.current?.focus(),
    },
    [draft, locked],
  );

  const consentBlocked = !data.patient.consentWhatsApp;
  const live = useIntegrations();

  const actions = (layout: "bar" | "stack") => (
    <div className={cn("flex gap-2", layout === "stack" ? "flex-col" : "flex-wrap items-center")}>
      <Button variant="outline" onClick={print} disabled={busy} className={layout === "stack" ? "w-full" : ""}>
        <Printer /> Print
      </Button>
      {live.whatsapp && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className={layout === "stack" ? "w-full" : ""}>
              <Button variant="outline" onClick={sendWhatsApp} disabled={busy || consentBlocked} className={layout === "stack" ? "w-full" : ""}>
                <MessageCircle /> WhatsApp
              </Button>
            </span>
          </TooltipTrigger>
          {consentBlocked && <TooltipContent>Patient hasn’t consented to WhatsApp</TooltipContent>}
        </Tooltip>
      )}
      {isDoctor && (
        <Button variant="outline" onClick={() => setAdviseOpen(true)} disabled={busy} className={layout === "stack" ? "w-full" : ""}>
          <Scissors /> Advise surgery
        </Button>
      )}
      {isDoctor && !locked && (
        <Button onClick={sign} disabled={busy} className={layout === "stack" ? "w-full" : ""}>
          {busy ? <Loader2 className="animate-spin" /> : <Check />} Sign &amp; finish
        </Button>
      )}
      {isDoctor && locked && (
        <Button variant="ghost" onClick={amend} disabled={busy} className={layout === "stack" ? "w-full" : ""}>
          <PenLine /> Amend
        </Button>
      )}
    </div>
  );

  return (
    <div className="pb-24 md:pb-0">
      {/* Consult header */}
      <div className="sticky top-14 z-20 -mx-[var(--gutter)] mb-4 border-b bg-background/90 px-gutter py-3 backdrop-blur md:top-16 md:mb-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href={`/patients/${data.patient.id}`} className="flex min-h-11 min-w-0 items-center gap-2 hover:underline">
            <ChevronLeft className="size-5 shrink-0 text-muted-foreground" />
            <span className="truncate text-lg font-semibold">{data.patient.name}</span>
            <span className="sr-only">, back to profile</span>
          </Link>
          <span className="num text-sm text-muted-foreground">
            {data.patient.age ?? "—"}{SEX_SHORT[data.patient.sex]} · {data.patient.uhid}
            {data.encounter.tokenNo !== null && <> · Token {data.encounter.tokenNo}</>}
          </span>
          {locked ? (
            <Pill tone="success"><Lock className="size-3" /> Signed</Pill>
          ) : (
            <SaveIndicator status={status} error={error} />
          )}
          {!locked && <ConsultTimer since={data.encounter.startedAt} />}
          <div className="ml-auto hidden lg:block">{actions("bar")}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1fr)_272px] lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[280px_minmax(0,1fr)_380px]">
        <aside className="sticky top-[140px] hidden max-h-[calc(100dvh-156px)] min-w-0 overflow-x-hidden overflow-y-auto break-words xl:block" aria-label="Patient history">
          <PastVisits data={data} />
        </aside>

        <fieldset disabled={locked} className="m-0 grid min-w-0 grid-cols-1 gap-4 border-0 p-0 md:gap-5">
          <legend className="sr-only">Consult form</legend>
          {locked && (
            <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-subtle px-4 py-3 text-sm text-success">
              <Lock className="size-4" /> This visit is signed. {isDoctor ? "Use Amend to make a correction." : "Only a doctor can amend it."}
            </div>
          )}

          {/* Region, side, complaint, body diagram */}
          <section className="rounded-xl border bg-card p-4 md:p-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_200px]">
              <div className="grid min-w-0 gap-5">
                <div className="grid gap-2">
                  <span className="text-sm font-medium text-muted-foreground">Region</span>
                  {/* Scrolls sideways on phones while editing; wraps when the visit is signed (read-only, nothing to scroll to). */}
                  <div className={cn("-mx-1 flex gap-2 px-1 pb-1", locked ? "flex-wrap" : "overflow-x-auto scrollbar-none md:flex-wrap")} role="radiogroup" aria-label="Region">
                    {REGIONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        role="radio"
                        aria-checked={draft.region === r}
                        onClick={() => setRegion(r)}
                        className={cn(
                          "h-10 shrink-0 rounded-full border px-4 text-[0.9375rem] font-medium coarse:h-11",
                          draft.region === r ? "border-brand bg-brand text-brand-foreground" : "bg-card hover:bg-muted",
                        )}
                      >
                        {REGION_LABEL[r]}
                      </button>
                    ))}
                  </div>
                </div>
                {draft.region !== "SPINE" && (
                  <div className="grid gap-2">
                    <span className="text-sm font-medium text-muted-foreground">Side</span>
                    <ChipGroup options={SIDES} value={draft.side} onChange={(v) => patch({ side: (v as ConsultDraft["side"]) ?? null })} aria-label="Side" />
                  </div>
                )}
                <div className="grid gap-2">
                  <label htmlFor="cc" className="text-sm font-medium text-muted-foreground">Chief complaint</label>
                  <ChipGroup
                    options={tmpl.complaints}
                    value={tmpl.complaints.includes(draft.chiefComplaint) ? draft.chiefComplaint : null}
                    onChange={(v) => patch({ chiefComplaint: v ?? "" })}
                    size="sm"
                    aria-label="Common complaints"
                  />
                  <Input id="cc" value={draft.chiefComplaint} onChange={(e) => patch({ chiefComplaint: e.target.value })} placeholder="Or type the complaint" />
                </div>
              </div>
              <BodyDiagram
                marks={draft.bodyMarks}
                onMarksChange={(bodyMarks) => patch({ bodyMarks })}
                region={draft.region}
                side={draft.side}
                onPickHotspot={(region, side) => setRegion(region, side)}
                disabled={locked}
              />
            </div>
          </section>

          <TemplateSections
            sections={tmpl.sections}
            answers={draft.answers}
            sides={sides}
            onAnswer={(id, v) =>
              setDraft((d) => {
                const answers = { ...d.answers };
                if (v === undefined || (Array.isArray(v) && v.length === 0)) delete answers[id];
                else answers[id] = v;
                return { ...d, answers };
              })
            }
            renderSection={(s, body, filled) => (
              <SectionCard key={`${tmpl.id}-${s.id}`} title={s.title} count={filled || undefined} bodyClassName="p-4 md:p-5">
                {body}
              </SectionCard>
            )}
          />

          <SectionCard title="Diagnosis" count={draft.diagnoses.length || undefined} bodyClassName="p-4 md:p-5">
            <DiagnosisEditor
              ref={dxRef}
              value={draft.diagnoses}
              preferred={preferredDx}
              side={draft.side}
              classifications={tmpl.classifications}
              disabled={locked}
              onChange={(diagnoses, removed) => {
                const before = draft.diagnoses;
                patch({ diagnoses });
                if (removed) toast(`Removed ${removed.icd10Code}`, { action: { label: "Undo", onClick: () => patch({ diagnoses: before }) } });
              }}
            />
          </SectionCard>

          <SectionCard title="Prescription" count={draft.rx.items.length || undefined} bodyClassName="p-4 md:p-5">
            <RxEditor
              ref={rxRef}
              rx={draft.rx}
              drugSets={data.drugSets}
              region={draft.region}
              templateInvestigations={tmpl.investigations}
              disabled={locked}
              onChange={(rx, removed) => {
                const before = draft.rx;
                patch({ rx });
                if (removed) toast(`Removed ${removed.item.drug}`, { action: { label: "Undo", onClick: () => patch({ rx: before }) } });
              }}
            />
          </SectionCard>

          <SectionCard title="Exercise handout" count={draft.rx.handouts.length || undefined} bodyClassName="p-4 md:p-5">
            <HandoutPicker
              value={draft.rx.handouts}
              onChange={(handouts) => {
                const before = draft.rx;
                const removed = before.handouts.find((h) => !handouts.some((x) => x.protocolId === h.protocolId));
                patch({ rx: { ...draft.rx, handouts } });
                if (removed) toast("Handout removed", { action: { label: "Undo", onClick: () => patch({ rx: before }) } });
              }}
              icdCodes={draft.diagnoses.map((d) => d.icd10Code)}
              procedureCodes={postOpProcedures}
              disabled={locked}
              onPrintExercises={printExercises}
            />
          </SectionCard>

          <SectionCard title="Private notes" defaultOpen={!!draft.notes} bodyClassName="p-4 md:p-5">
            <div className="mb-2 flex justify-end">
              <DictateButton label="private notes" value={draft.notes} onChange={(notes) => patch({ notes })} disabled={locked} />
            </div>
            <Textarea value={draft.notes} onChange={(e) => patch({ notes: e.target.value })} rows={3} placeholder="Not printed on the prescription" aria-label="Private notes" />
          </SectionCard>
        </fieldset>

        {/* Focusable so keyboard users can scroll the summary when it's taller than the screen. */}
        <aside className="sticky top-[140px] hidden max-h-[calc(100dvh-156px)] min-w-0 overflow-x-hidden overflow-y-auto break-words rounded-xl focus-visible:outline-2 focus-visible:outline-ring md:block" aria-label="Summary and actions" tabIndex={0}>
          <div className="grid gap-3">
            <RxPreview draft={draft} findings={findings} patient={data.patient} clinicLine={clinicLine} doctorName={data.encounter.doctorName} date={data.encounter.date} />
            <div className="lg:hidden">{actions("stack")}</div>
            <DeliveryStatus data={data} />
          </div>
        </aside>
      </div>

      {/* Phone action bar */}
      <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-30 flex gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur md:hidden">
        <Button variant="outline" className="h-12! flex-1" onClick={() => setPreviewOpen(true)}>
          <FileText /> Summary
        </Button>
        {isDoctor && !locked ? (
          <Button className="h-12! flex-1" onClick={sign} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Sign
          </Button>
        ) : (
          <Button className="h-12! flex-1" onClick={print} disabled={busy}>
            <Printer /> Print
          </Button>
        )}
      </div>
      <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
        <SheetContent side="bottom" className="h-[92dvh] overflow-y-auto rounded-t-2xl pb-safe">
          <SheetHeader>
            <SheetTitle>Summary &amp; prescription</SheetTitle>
          </SheetHeader>
          <div className="grid gap-3 px-4 pb-6">
            <RxPreview draft={draft} findings={findings} patient={data.patient} clinicLine={clinicLine} doctorName={data.encounter.doctorName} date={data.encounter.date} />
            {actions("stack")}
          </div>
        </SheetContent>
      </Sheet>

      {isDoctor && (
        <AdviseSurgeryDialog
          open={adviseOpen}
          onOpenChange={setAdviseOpen}
          encounterId={data.encounter.id}
          region={draft.region}
          side={draft.side}
          beforeSubmit={flush}
        />
      )}
    </div>
  );
}

function SaveIndicator({ status, error }: { status: string; error?: string }) {
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 text-sm text-danger" role="status" title={error}>
        <AlertCircle className="size-4" /> Not saved — will retry
      </span>
    );
  }
  const label = status === "saving" ? "Saving…" : status === "saved" ? "Saved" : "Autosave on";
  return (
    <span className="inline-flex items-center gap-1 text-sm text-subtle-foreground" role="status" aria-live="polite">
      {status === "saving" ? <Loader2 className="size-3.5 animate-spin" /> : <Cloud className="size-3.5" />}
      {label}
    </span>
  );
}

/** Minutes since the consult started — the pilot target is under 3. */
function ConsultTimer({ since }: { since: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  if (now === null) return null;
  const s = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  if (s > 60 * 60) return null; // a resumed old draft: the timer is meaningless
  const mm = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, "0");
  return (
    <span className={cn("num inline-flex items-center gap-1 text-sm", mm >= 3 ? "text-warning" : "text-subtle-foreground")} title="Time in this consult">
      <Timer className="size-3.5" /> {mm}:{ss}
    </span>
  );
}

function DeliveryStatus({ data }: { data: ConsultData }) {
  const { printedAt, sharedAt, lastMessageStatus } = data.encounter;
  if (!printedAt && !sharedAt) return null;
  const t = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return (
    <div className="grid gap-1 text-sm text-muted-foreground">
      {printedAt && <span className="inline-flex items-center gap-1.5"><Printer className="size-3.5" /> Printed {t(printedAt)}</span>}
      {sharedAt && (
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle className="size-3.5" /> WhatsApp {lastMessageStatus?.toLowerCase() ?? "sent"} {t(sharedAt)}
        </span>
      )}
    </div>
  );
}
