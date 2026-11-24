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
import { Pill, SEX_SHORT, SIDE_SHORT } from "@/components/patterns/misc";
import { PatientBanner, type PatientAlert } from "@/components/patient/patient-banner";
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

const encounterDay = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const CASE_STATUS: Record<string, string> = { ADVISED: "advised", PRE_OP: "pre-op", SCHEDULED: "scheduled", DONE: "operated", FOLLOW_UP: "post-op follow-up" };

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
  // Banner alerts — only from what this page already loads.
  const alerts = useMemo<PatientAlert[]>(() => {
    const out: PatientAlert[] = [];
    if (live.whatsapp && consentBlocked) out.push({ tone: "neutral", label: "No WhatsApp consent" });
    for (const c of data.activeCases) {
      const side = SIDE_SHORT[c.side] ? ` (${SIDE_SHORT[c.side]})` : "";
      const post = c.status === "DONE" || c.status === "FOLLOW_UP";
      out.push({ tone: post ? "brand" : "neutral", label: `${c.procedureName}${side} · ${CASE_STATUS[c.status] ?? c.status.toLowerCase()}` });
    }
    return out.filter((a, i) => out.findIndex((b) => b.label === a.label) === i);
  }, [live.whatsapp, consentBlocked, data.activeCases]);

  const actions = (layout: "bar" | "stack") => (
    <div className={cn("flex gap-2", layout === "stack" ? "flex-col" : "flex-wrap items-center")}>
      <Button variant="outline" onClick={print} disabled={busy} className={layout === "stack" ? "w-full" : ""}>
        <Printer strokeWidth={1.75} /> Print
      </Button>
      {live.whatsapp && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className={layout === "stack" ? "w-full" : ""}>
              <Button variant="outline" onClick={sendWhatsApp} disabled={busy || consentBlocked} className={layout === "stack" ? "w-full" : ""}>
                <MessageCircle strokeWidth={1.75} /> WhatsApp
              </Button>
            </span>
          </TooltipTrigger>
          {consentBlocked && <TooltipContent>Patient hasn’t consented to WhatsApp</TooltipContent>}
        </Tooltip>
      )}
      {isDoctor && (
        <Button variant="outline" onClick={() => setAdviseOpen(true)} disabled={busy} className={layout === "stack" ? "w-full" : ""}>
          <Scissors strokeWidth={1.75} /> Advise surgery
        </Button>
      )}
      {isDoctor && !locked && (
        <Button onClick={sign} disabled={busy} className={layout === "stack" ? "order-first w-full" : ""}>
          {busy ? <Loader2 className="animate-spin" /> : <Check />} Sign &amp; finish
        </Button>
      )}
      {isDoctor && locked && (
        <Button variant="outline" onClick={amend} disabled={busy} className={layout === "stack" ? "w-full" : ""}>
          <PenLine strokeWidth={1.75} /> Amend
        </Button>
      )}
    </div>
  );

  return (
    <div className="pb-24 md:pb-0">
      {/* Consult header: patient identity stays visible while scrolling the form */}
      <div className="sticky top-[var(--header-h)] z-20 mb-4 md:mb-5">
        <div className="flex items-center gap-2">
          <Link
            href={`/patients/${data.patient.id}`}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground coarse:size-11"
          >
            <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden />
            <span className="sr-only">{data.patient.name}, back to profile</span>
          </Link>
          <PatientBanner
            compact
            className="min-w-0 flex-1"
            name={data.patient.name}
            ageSex={`${data.patient.age ?? "—"} ${SEX_SHORT[data.patient.sex] ?? ""}`.trim()}
            uhid={data.patient.uhid}
            meta={[
              ...(data.encounter.tokenNo !== null ? [<>Token {data.encounter.tokenNo}</>] : []),
              encounterDay.format(new Date(data.encounter.date)),
              locked ? (
                <Pill tone="success" dot><Lock className="size-3" strokeWidth={1.75} aria-hidden /> Signed</Pill>
              ) : (
                <SaveIndicator status={status} error={error} />
              ),
              ...(!locked ? [<ConsultTimer key="timer" since={data.encounter.startedAt} />] : []),
            ]}
            alerts={alerts}
            actions={<div className="hidden lg:block">{actions("bar")}</div>}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1fr)_272px] lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[280px_minmax(0,1fr)_380px]">
        <aside className="sticky top-[176px] hidden max-h-[calc(100dvh-192px)] min-w-0 overflow-x-hidden overflow-y-auto break-words xl:block" aria-label="Patient history">
          <PastVisits data={data} />
        </aside>

        <fieldset disabled={locked} className="m-0 grid min-w-0 grid-cols-1 gap-4 border-0 p-0 md:gap-5">
          <legend className="sr-only">Consult form</legend>
          {locked && (
            <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-subtle px-4 py-3 text-sm font-medium text-success">
              <Lock className="size-4 shrink-0" strokeWidth={1.75} aria-hidden /> This visit is signed. {isDoctor ? "Use Amend to make a correction." : "Only a doctor can amend it."}
            </div>
          )}

          {/* Region, side, complaint, body diagram */}
          <section className="surface min-w-0" aria-labelledby="consult-complaint">
            <header className="flex min-h-13 items-center border-b px-4 md:px-5">
              <h2 id="consult-complaint" className="text-base font-semibold tracking-tight">Presenting complaint</h2>
            </header>
            <div className="grid grid-cols-1 gap-5 p-4 md:p-5 lg:grid-cols-[minmax(0,1fr)_200px] lg:gap-6">
              <div className="grid min-w-0 content-start gap-5">
                <div className="grid gap-2">
                  <span className="text-sm font-medium">Region</span>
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
                          "h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 coarse:h-11",
                          draft.region === r
                            ? "border-brand/50 bg-brand-subtle text-brand"
                            : "border-border bg-card text-foreground hover:border-border-strong hover:bg-muted",
                        )}
                      >
                        {REGION_LABEL[r]}
                      </button>
                    ))}
                  </div>
                </div>
                {draft.region !== "SPINE" && (
                  <div className="grid gap-2">
                    <span className="text-sm font-medium">Side</span>
                    <ChipGroup options={SIDES} value={draft.side} onChange={(v) => patch({ side: (v as ConsultDraft["side"]) ?? null })} aria-label="Side" />
                  </div>
                )}
                <div className="grid gap-2">
                  <label htmlFor="cc" className="text-sm font-medium">Chief complaint</label>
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
        <aside className="sticky top-[176px] hidden max-h-[calc(100dvh-192px)] min-w-0 overflow-x-hidden overflow-y-auto break-words rounded-xl focus-visible:outline-2 focus-visible:outline-ring md:block" aria-label="Summary and actions" tabIndex={0}>
          <div className="grid gap-3">
            <RxPreview draft={draft} findings={findings} patient={data.patient} clinicLine={clinicLine} doctorName={data.encounter.doctorName} date={data.encounter.date} />
            <div className="lg:hidden">{actions("stack")}</div>
            <DeliveryStatus data={data} />
          </div>
        </aside>
      </div>

      {/* Phone action bar */}
      <div className="glass fixed inset-x-3 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+0.5rem)] z-30 flex gap-2 rounded-2xl px-3 py-2.5 md:hidden">
        <Button variant="outline" className="h-12! flex-1" onClick={() => setPreviewOpen(true)}>
          <FileText strokeWidth={1.75} /> Summary
        </Button>
        {isDoctor && !locked ? (
          <Button className="h-12! flex-1" onClick={sign} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Sign
          </Button>
        ) : (
          <Button className="h-12! flex-1" onClick={print} disabled={busy}>
            <Printer strokeWidth={1.75} /> Print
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
      <span className="inline-flex items-center gap-1 text-sm font-medium text-danger" role="status" title={error}>
        <AlertCircle className="size-4" strokeWidth={1.75} aria-hidden /> Not saved — will retry
      </span>
    );
  }
  const label = status === "saving" ? "Saving…" : status === "saved" ? "Saved" : "Autosave on";
  return (
    <span className="inline-flex items-center gap-1 text-sm text-subtle-foreground" role="status" aria-live="polite">
      {status === "saving" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Cloud className="size-3.5" strokeWidth={1.75} aria-hidden />}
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
      <Timer className="size-3.5" strokeWidth={1.75} aria-hidden /> {mm}:{ss}
    </span>
  );
}

function DeliveryStatus({ data }: { data: ConsultData }) {
  const { printedAt, sharedAt, lastMessageStatus } = data.encounter;
  if (!printedAt && !sharedAt) return null;
  const t = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return (
    <div className="surface grid gap-1 px-4 py-3 text-sm text-muted-foreground">
      {printedAt && <span className="num inline-flex items-center gap-1.5"><Printer className="size-3.5" strokeWidth={1.75} aria-hidden /> Printed {t(printedAt)}</span>}
      {sharedAt && (
        <span className="num inline-flex items-center gap-1.5">
          <MessageCircle className="size-3.5" strokeWidth={1.75} aria-hidden /> WhatsApp {lastMessageStatus?.toLowerCase() ?? "sent"} {t(sharedAt)}
        </span>
      )}
    </div>
  );
}
