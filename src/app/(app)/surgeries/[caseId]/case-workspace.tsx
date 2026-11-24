"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BellRing, Check, ChevronLeft, FileText, ImagePlus, Images, Loader2, MessageCircle, MoreHorizontal, Pencil, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SectionCard } from "@/components/patterns/section-card";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { EmptyState, Pill, SEX_SHORT, SIDE_SHORT, type Tone } from "@/components/patterns/misc";
import { cn } from "@/lib/utils";
import { BOARD_COLUMNS, FOLLOW_UP_LABEL, HOSPITALS, PROCEDURE_BY_CODE, SURGERY_STATUS_LABEL } from "@/clinical/procedures";
import { PHASE_LABEL } from "@/features/imaging/schema";
import {
  moveCase, sendConsentWhatsApp, sendFollowUpReminder, setConsent, setFollowUpStatus, updateCaseDetails,
} from "@/features/surgery/actions";
import type { CaseData } from "@/features/surgery/queries";
import type { CaseOutcomes } from "@/features/outcomes/queries";
import { OutcomesCard } from "./outcomes-card";
import { ComplicationsCard } from "./complications-card";
import type { SurgeryStatus } from "@/generated/prisma/enums";
import { DateDialog } from "../board";
import { ChecklistCard } from "./checklist-card";
import { OpNoteCard } from "./op-note-card";
import { ImplantsCard } from "./implants-card";
import { useIntegrations } from "@/components/integrations";

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const fmtDay = (iso: string | null) => (iso ? dayFmt.format(new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)) : "—");

export function CaseWorkspace({ data, outcomes, role }: { data: CaseData; outcomes: CaseOutcomes; role: "DOCTOR" | "ASSISTANT" | "FRONT_DESK" }) {
  const router = useRouter();
  const canEdit = role !== "FRONT_DESK";
  const isDoctor = role === "DOCTOR";
  const [dateFor, setDateFor] = useState<SurgeryStatus | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [, start] = useTransition();
  const proc = PROCEDURE_BY_CODE[data.procedureCode];

  const move = (to: SurgeryStatus, date?: string) =>
    start(async () => {
      const res = await moveCase(data.id, { status: to, date });
      if (!res.ok) return void toast.error(res.error);
      const prev = res.data.previous;
      toast(`Moved to ${SURGERY_STATUS_LABEL[to]}`, {
        description: to === "DONE" ? "Follow-up schedule created" : undefined,
        action: { label: "Undo", onClick: async () => { await moveCase(data.id, { status: prev }); router.refresh(); } },
      });
      router.refresh();
    });
  const requestMove = (to: SurgeryStatus) => {
    if (to === data.status) return;
    if ((to === "SCHEDULED" && !data.plannedDate) || ((to === "DONE" || to === "FOLLOW_UP") && !data.actualDate)) setDateFor(to);
    else move(to);
  };

  const stepIdx = BOARD_COLUMNS.findIndex((c) => c.status === data.status);

  return (
    <div className="pb-16 md:pb-0">
      <Link href="/surgeries" className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" strokeWidth={1.75} /> Surgery board
      </Link>

      <header className="surface mb-5 p-4 md:p-5">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              {data.procedureName}{SIDE_SHORT[data.side] ? <span className="font-medium text-muted-foreground"> · {SIDE_SHORT[data.side]}</span> : null}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
              <Link href={`/patients/${data.patient.id}`} className="text-sm font-semibold text-foreground underline-offset-4 hover:text-brand hover:underline">{data.patient.name}</Link>
              <span className="num font-medium">{data.patient.age ?? "—"}{SEX_SHORT[data.patient.sex]}</span>
              <span className="num rounded-md bg-ink-subtle px-2 py-0.5 text-caption font-semibold tracking-wide text-ink">{data.patient.uhid}</span>
              <span aria-hidden className="text-subtle-foreground">·</span>
              <span>{data.surgeonName}</span>
              <span aria-hidden className="text-subtle-foreground">·</span>
              <span>{data.hospital}</span>
            </p>
          </div>
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Case actions"><MoreHorizontal strokeWidth={1.75} /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onSelect={() => setEditOpen(true)}><Pencil /> Edit details</DropdownMenuItem>
                <DropdownMenuItem asChild><Link href={`/patients/${data.patient.id}/imaging?upload=1`}><ImagePlus /> Add imaging</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => requestMove("CLOSED")}>Close case</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => requestMove("CANCELLED")} className="text-danger">Cancel surgery</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Status stepper */}
        {data.status === "CLOSED" || data.status === "CANCELLED" ? (
          <div className="mt-4 flex items-center gap-2 border-t pt-4">
            <Pill tone={data.status === "CLOSED" ? "success" : "danger"} dot>{SURGERY_STATUS_LABEL[data.status]}</Pill>
            {canEdit && <Button size="sm" variant="ghost" onClick={() => move("FOLLOW_UP")}>Re-open</Button>}
          </div>
        ) : (
          <ol className="mt-5 grid grid-cols-5 gap-1.5 border-t pt-4" aria-label="Case stage">
            {BOARD_COLUMNS.map((c, i) => {
              const done = i < stepIdx;
              const current = i === stepIdx;
              return (
                <li key={c.status} className="min-w-0">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => requestMove(c.status)}
                    aria-current={current ? "step" : undefined}
                    className="group w-full rounded-md py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default coarse:min-h-11"
                  >
                    <span className={cn("block h-1.5 rounded-full transition-colors", done || current ? "bg-brand" : "bg-muted group-hover:bg-border-strong")} />
                    <span
                      className={cn(
                        "mt-1.5 items-center gap-1 text-caption font-medium whitespace-nowrap md:flex md:truncate",
                        // Phones: only the current stage is labelled visibly; the bars show progress (others stay readable to screen readers).
                        current ? "flex text-brand" : done ? "max-md:sr-only text-foreground" : "max-md:sr-only text-subtle-foreground",
                      )}
                    >
                      {done && <Check className="size-3.5 shrink-0" strokeWidth={1.75} />} {c.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </header>

      <div className="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid min-w-0 grid-cols-1 gap-4 md:gap-5 lg:col-start-2 lg:row-start-1">
          <DetailsCard data={data} onEdit={canEdit ? () => setEditOpen(true) : undefined} />
          <ConsentCard data={data} canEdit={canEdit} />
          <FollowUpsCard data={data} canEdit={canEdit} />
          {(data.actualDate || data.complications.length > 0) && (
            <ComplicationsCard caseId={data.id} list={data.complications} surgeryDate={data.actualDate} canEdit={canEdit} />
          )}
          {(data.status === "DONE" || data.status === "FOLLOW_UP" || data.status === "CLOSED" || outcomes.scores.length > 0) && (
            <OutcomesCard caseId={data.id} outcomes={outcomes} surgeryDate={data.actualDate} canEdit={canEdit} whatsApp={data.patient.consentWhatsApp} />
          )}
          <ImagingCard data={data} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 md:gap-5 lg:col-start-1 lg:row-start-1">
          <ChecklistCard caseId={data.id} items={data.checklist} disabled={!canEdit} />
          <OpNoteCard data={data} templateId={proc?.opNoteTemplate ?? "arthroscopy"} isDoctor={isDoctor} canEdit={canEdit} />
          <ImplantsCard data={data} canEdit={canEdit} />
        </div>
      </div>

      {dateFor && (
        <DateDialog
          move={{ to: dateFor, card: { patient: { name: data.patient.name }, procedureName: data.procedureName, plannedDate: data.plannedDate } as never }}
          onCancel={() => setDateFor(null)}
          onConfirm={(d) => { move(dateFor, d); setDateFor(null); }}
        />
      )}
      {canEdit && <EditDetailsDialog open={editOpen} onOpenChange={setEditOpen} data={data} />}
    </div>
  );
}

function DetailsCard({ data, onEdit }: { data: CaseData; onEdit?: () => void }) {
  const rows: [string, React.ReactNode][] = [
    ["Planned", fmtDay(data.plannedDate)],
    ["Operated", fmtDay(data.actualDate)],
    ["Hospital", data.hospital],
    ["Estimate", data.estimateInr !== null ? <span className="num">{inr.format(data.estimateInr)}</span> : "—"],
    ["Indication", data.indication ?? "—"],
    ["Surgeon", data.surgeonName],
  ];
  return (
    <SectionCard
      title="Details"
      action={onEdit ? <Button size="sm" variant="ghost" onClick={onEdit}><Pencil /> Edit</Button> : undefined}
    >
      <div className="grid gap-2.5 px-4 py-4 text-sm md:px-5">
        <dl className="grid gap-3">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[96px_minmax(0,1fr)] items-baseline gap-2">
              <dt className="kv-label">{k}</dt>
              <dd className="kv-value break-words">{v}</dd>
            </div>
          ))}
        </dl>
        {data.notes && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{data.notes}</p>}
        {data.advisedEncounterId && (
          <Link href={`/consult/${data.advisedEncounterId}`} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">Open the consult where this was advised</Link>
        )}
      </div>
    </SectionCard>
  );
}

function ConsentCard({ data, canEdit }: { data: CaseData; canEdit: boolean }) {
  const live = useIntegrations();
  const router = useRouter();
  const [lang, setLang] = useState<"en" | "hi">(data.consent.language);
  const [busy, start] = useTransition();
  const signed = !!data.consent.signedAt;
  const changeLang = (l: "en" | "hi") =>
    start(async () => {
      setLang(l);
      await setConsent(data.id, { language: l });
      router.refresh();
    });
  const markSigned = (s: boolean) =>
    start(async () => {
      const res = await setConsent(data.id, { language: lang, signed: s });
      if (!res.ok) return void toast.error(res.error);
      toast.success(s ? "Consent marked signed; checklist updated" : "Consent marked not signed");
      router.refresh();
    });
  const send = () =>
    start(async () => {
      const res = await sendConsentWhatsApp(data.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Consent form sent to ${res.data.sentTo}`);
      router.refresh();
    });
  const lastSent = data.messages.find((m) => m.template === "consent_form");

  return (
    <SectionCard
      title="Consent"
      action={signed ? <Pill tone="success" dot className="num">Signed {fmtDay(data.consent.signedAt)}</Pill> : <Pill tone="warning" dot>Not signed</Pill>}
      mobileAction={false}
      bodyClassName="grid gap-4 p-4 md:p-5"
    >
      <p className="text-sm text-muted-foreground">
        Procedure-specific consent for {data.procedureName} with its specific and general risks, in the patient’s language.
      </p>
      <ChipGroup
        size="sm"
        options={[{ value: "en", label: "English" }, { value: "hi", label: "हिन्दी" }]}
        value={lang}
        onChange={(v) => v && canEdit && changeLang(v as "en" | "hi")}
        aria-label="Consent language"
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <a href={`/api/pdf/consent/${data.id}?lang=${lang}`} target="_blank" rel="noopener"><FileText /> Consent PDF</a>
        </Button>
        {canEdit && live.whatsapp && (
          <Button variant="outline" onClick={send} disabled={busy || !data.patient.consentWhatsApp} title={!data.patient.consentWhatsApp ? "Patient hasn’t consented to WhatsApp" : undefined}>
            <MessageCircle /> WhatsApp
          </Button>
        )}
        {canEdit && (
          <Button variant={signed ? "ghost" : "default"} onClick={() => markSigned(!signed)} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : signed ? <X /> : <Check />} {signed ? "Mark not signed" : "Mark signed"}
          </Button>
        )}
      </div>
      {lastSent && <p className="text-caption text-subtle-foreground">Last sent on WhatsApp {fmtDay(lastSent.createdAt)} · {lastSent.status.toLowerCase()}</p>}
    </SectionCard>
  );
}

function FollowUpsCard({ data, canEdit }: { data: CaseData; canEdit: boolean }) {
  const live = useIntegrations();
  const router = useRouter();
  const [busy, start] = useTransition();
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error);
      toast.success(msg);
      router.refresh();
    });

  return (
    <SectionCard title="Follow-ups" count={data.followUps.filter((f) => f.status !== "DONE").length || undefined}>
      {live.whatsapp && !data.patient.consentWhatsApp && data.followUps.some((f) => f.status !== "DONE") && (
        <p className="border-b bg-warning-subtle px-4 py-2 text-caption font-medium text-warning md:px-5">
          No WhatsApp consent: call the patient for reminders, or update consent on the profile.
        </p>
      )}
      {data.followUps.length === 0 ? (
        <EmptyState icon={BellRing} title="Scheduled after surgery">
          Suture removal, 6 weeks, 3 months, 6 months and 1 year are created when the case is marked done.
        </EmptyState>
      ) : (
        <ol className="divide-y">
          {data.followUps.map((f) => {
            const tone: Tone = f.status === "DONE" ? "success" : f.status === "MISSED" || f.overdue ? "danger" : f.status === "REMINDED" ? "brand" : "neutral";
            return (
              <li key={f.id} className="px-4 py-3 md:px-5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{FOLLOW_UP_LABEL[f.kind]}</span>
                  <span className="num text-caption text-muted-foreground">{fmtDay(f.dueOn)}</span>
                  <Pill tone={tone} dot className="ml-auto">
                    {f.status === "DONE" ? "Seen" : f.status === "MISSED" ? "Missed" : f.overdue ? "Overdue" : f.status === "REMINDED" ? "Reminded" : "Due"}
                  </Pill>
                </div>
                {canEdit && f.status !== "DONE" && (f.dueSoon || f.overdue) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {live.whatsapp && (
                      <Button size="sm" variant="outline" disabled={busy || !data.patient.consentWhatsApp} onClick={() => act(() => sendFollowUpReminder(f.id), "Reminder sent on WhatsApp")}>
                        <BellRing /> {f.reminderSentAt ? "Remind again" : "Send reminder"}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => act(() => setFollowUpStatus(f.id, "DONE"), `${FOLLOW_UP_LABEL[f.kind]} marked seen`)}>
                      <Check /> Seen
                    </Button>
                    {f.overdue && (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(() => setFollowUpStatus(f.id, "MISSED"), "Marked missed")}>Missed</Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </SectionCard>
  );
}

function ImagingCard({ data }: { data: CaseData }) {
  return (
    <SectionCard
      title="Imaging"
      count={data.imaging.length || undefined}
      action={<Link href={`/patients/${data.patient.id}/imaging`} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">Compare</Link>}
    >
      {data.imaging.length === 0 ? (
        <EmptyState icon={Images} title="No films linked to this case" />
      ) : (
        <ul className="grid grid-cols-3 gap-2 p-3">
          {data.imaging.map((im) => (
            <li key={im.id}>
              <Link href={`/patients/${data.patient.id}/imaging?study=${im.id}`} className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL */}
                <img src={im.thumbUrl} alt="" loading="lazy" className="aspect-[3/4] w-full rounded-md border bg-black object-cover" />
                <span className="mt-1 block truncate text-center text-meta text-subtle-foreground">{PHASE_LABEL[im.phase as keyof typeof PHASE_LABEL]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

const SIDES = [
  { value: "RIGHT", label: "Right" }, { value: "LEFT", label: "Left" },
  { value: "BILATERAL", label: "Bilateral" }, { value: "NOT_APPLICABLE", label: "N/A" },
];

function EditDetailsDialog({ open, onOpenChange, data }: { open: boolean; onOpenChange: (o: boolean) => void; data: CaseData }) {
  const router = useRouter();
  const init = () => ({
    procedureName: data.procedureName, side: data.side as string, hospital: data.hospital,
    plannedDate: data.plannedDate ?? "", actualDate: data.actualDate ?? "",
    estimateInr: data.estimateInr !== null ? String(data.estimateInr) : "", indication: data.indication ?? "", notes: data.notes ?? "",
  });
  const [f, setF] = useState(init);
  const [pending, start] = useTransition();
  const set = (k: keyof ReturnType<typeof init>, v: string) => setF((p) => ({ ...p, [k]: v }));
  const save = () =>
    start(async () => {
      const res = await updateCaseDetails(data.id, {
        procedureName: f.procedureName, side: f.side as "RIGHT", hospital: f.hospital,
        plannedDate: f.plannedDate || null, actualDate: f.actualDate || null,
        estimateInr: f.estimateInr ? Number(f.estimateInr) : null, indication: f.indication || null, notes: f.notes || null,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Case updated");
      onOpenChange(false);
      router.refresh();
    });
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => { onOpenChange(o); if (o) setF(init()); }}
      title="Edit case"
      description="Changing the surgery date re-dates follow-ups that haven’t happened yet."
      footer={<Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button>}
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="Procedure" htmlFor="cd-proc"><Input id="cd-proc" value={f.procedureName} onChange={(e) => set("procedureName", e.target.value)} /></Field>
        <Field label="Side"><ChipGroup size="sm" options={SIDES} value={f.side} onChange={(v) => v && set("side", v)} /></Field>
        <Field label="Hospital" htmlFor="cd-hosp">
          <ChipGroup size="sm" options={HOSPITALS} value={HOSPITALS.includes(f.hospital) ? f.hospital : null} onChange={(v) => v && set("hospital", v)} />
          <Input id="cd-hosp" value={f.hospital} onChange={(e) => set("hospital", e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Planned date" htmlFor="cd-plan"><Input id="cd-plan" type="date" value={f.plannedDate} onChange={(e) => set("plannedDate", e.target.value)} className="num" /></Field>
          <Field label="Surgery date" htmlFor="cd-act" optional><Input id="cd-act" type="date" value={f.actualDate} onChange={(e) => set("actualDate", e.target.value)} className="num" /></Field>
          <Field label="Estimate (₹)" htmlFor="cd-est" optional><Input id="cd-est" inputMode="numeric" value={f.estimateInr} onChange={(e) => set("estimateInr", e.target.value.replace(/\D/g, ""))} className="num" /></Field>
          <Field label="Indication" htmlFor="cd-ind" optional><Input id="cd-ind" value={f.indication} onChange={(e) => set("indication", e.target.value)} /></Field>
        </div>
        <Field label="Notes" htmlFor="cd-notes" optional><Textarea id="cd-notes" rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      </div>
    </ResponsiveDialog>
  );
}
