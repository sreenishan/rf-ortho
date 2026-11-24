"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRightLeft, CalendarDays, Check, FileSignature, Loader2, Package, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { EmptyState, Pill, Progress, SIDE_SHORT, ageSex, type Tone } from "@/components/patterns/misc";
import { useMedia } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import { BOARD_COLUMNS, FOLLOW_UP_LABEL, SURGERY_STATUS_LABEL } from "@/clinical/procedures";
import { moveCase } from "@/features/surgery/actions";
import type { BoardCard } from "@/features/surgery/queries";
import type { SurgeryStatus } from "@/generated/prisma/enums";

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

type PendingMove = { card: BoardCard; to: SurgeryStatus };

export function SurgeryBoard({ cards, surgeons, userId, isDoctor, canEdit }: {
  cards: BoardCard[];
  surgeons: { id: string; name: string }[];
  userId: string;
  isDoctor: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const wide = useMedia("(min-width: 768px)");
  const [surgeon, setSurgeon] = useState<string>(isDoctor ? userId : "ALL");
  // Phones open on the first stage that has cases for the selected surgeon.
  const [mobileCol, setMobileCol] = useState<SurgeryStatus>(() => {
    const mine = cards.filter((c) => !isDoctor || c.surgeonId === userId);
    return BOARD_COLUMNS.find((col) => mine.some((c) => c.status === col.status))?.status ?? "PRE_OP";
  });
  const [dragOver, setDragOver] = useState<SurgeryStatus | null>(null);
  const [dateFor, setDateFor] = useState<PendingMove | null>(null);
  const [, start] = useTransition();
  const [optimistic, applyOptimistic] = useOptimistic(cards, (state, m: { id: string; status: SurgeryStatus }) =>
    state.map((c) => (c.id === m.id ? { ...c, status: m.status } : c)),
  );

  const shown = useMemo(() => optimistic.filter((c) => surgeon === "ALL" || c.surgeonId === surgeon), [optimistic, surgeon]);
  const byCol = (s: SurgeryStatus) => shown.filter((c) => c.status === s);

  const needsDate = (card: BoardCard, to: SurgeryStatus) =>
    (to === "SCHEDULED" && !card.plannedDate) || ((to === "DONE" || to === "FOLLOW_UP") && !card.actualDate);

  const doMove = (card: BoardCard, to: SurgeryStatus, date?: string) =>
    start(async () => {
      applyOptimistic({ id: card.id, status: to });
      const res = await moveCase(card.id, { status: to, date });
      if (!res.ok) return void toast.error(res.error);
      const prev = res.data.previous;
      toast(`${card.patient.name} → ${SURGERY_STATUS_LABEL[to]}`, {
        description:
          to === "DONE"
            ? "Follow-up schedule created"
            : to === "SCHEDULED" && card.checklist.pct < 100
              ? `Pre-op checklist incomplete (${card.checklist.done}/${card.checklist.total})`
              : undefined,
        action: { label: "Undo", onClick: () => start(async () => { await moveCase(card.id, { status: prev }); router.refresh(); }) },
      });
      router.refresh();
    });

  const requestMove = (card: BoardCard, to: SurgeryStatus) => {
    if (card.status === to) return;
    if (needsDate(card, to)) setDateFor({ card, to });
    else doMove(card, to);
  };

  const surgeonChips = [{ value: "ALL", label: "All surgeons" }, ...surgeons.map((s) => ({ value: s.id, label: s.name }))];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <ChipGroup options={surgeonChips} value={surgeon} onChange={(v) => setSurgeon(v ?? "ALL")} size="sm" aria-label="Surgeon" />
        <span className="num ml-auto text-sm text-muted-foreground">{shown.length} active cases</span>
      </div>

      {wide ? (
        <div className="-mx-[var(--gutter)] overflow-x-auto px-gutter pb-4">
          <div className="grid min-w-[1100px] grid-cols-5 gap-3 xl:min-w-0">
            {BOARD_COLUMNS.map((col) => {
              const items = byCol(col.status);
              return (
                <section
                  key={col.status}
                  aria-label={`${col.label}, ${items.length} cases`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(col.status);
                  }}
                  onDragLeave={() => setDragOver((s) => (s === col.status ? null : s))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(null);
                    const card = optimistic.find((c) => c.id === e.dataTransfer.getData("text/case"));
                    if (card) requestMove(card, col.status);
                  }}
                  className={cn(
                    "flex min-h-[60dvh] min-w-0 flex-col rounded-xl border border-transparent bg-surface-sunken transition-colors",
                    dragOver === col.status && "border-brand bg-brand-subtle/60",
                  )}
                >
                  <header className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
                    <h2 className="text-sm font-semibold tracking-tight">{col.label}</h2>
                    <span className="num rounded-full bg-navy-subtle px-2 py-0.5 text-caption font-semibold text-navy">{items.length}</span>
                  </header>
                  <ul className="grid grid-cols-1 gap-2 px-2 pb-2">
                    {items.map((c) => (
                      <li
                        key={c.id}
                        draggable={canEdit}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/case", c.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                      >
                        <CaseCard card={c} onMove={canEdit ? (to) => requestMove(c, to) : undefined} />
                      </li>
                    ))}
                    {items.length === 0 && (
                      <li className="rounded-[10px] border border-dashed px-2 py-6 text-center text-sm text-subtle-foreground">Drop a case here</li>
                    )}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="Stage" className="-mx-[var(--gutter)] mb-3 flex gap-2 overflow-x-auto px-gutter pb-1 scrollbar-none">
            {BOARD_COLUMNS.map((col) => (
              <button
                key={col.status}
                type="button"
                role="tab"
                id={`stage-tab-${col.status}`}
                aria-controls="stage-panel"
                aria-selected={mobileCol === col.status}
                onClick={() => setMobileCol(col.status)}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 font-medium",
                  mobileCol === col.status ? "border-brand bg-brand text-brand-foreground" : "bg-card text-foreground",
                )}
              >
                {col.label}
                <span
                  className={cn(
                    "num rounded-full px-1.5 text-caption font-semibold",
                    mobileCol === col.status ? "bg-brand-foreground/20" : "bg-navy-subtle text-navy",
                  )}
                >
                  {byCol(col.status).length}
                </span>
              </button>
            ))}
          </div>
          <div role="tabpanel" id="stage-panel" aria-labelledby={`stage-tab-${mobileCol}`}>
          <ul className="grid grid-cols-1 gap-2">
            {byCol(mobileCol).map((c) => (
              <li key={c.id}><CaseCard card={c} onMove={canEdit ? (to) => requestMove(c, to) : undefined} /></li>
            ))}
            {byCol(mobileCol).length === 0 && (
              <li className="surface"><EmptyState icon={Stethoscope} title={`No cases in ${SURGERY_STATUS_LABEL[mobileCol]}`} /></li>
            )}
          </ul>
          </div>
        </>
      )}

      {dateFor && (
        <DateDialog
          move={dateFor}
          onCancel={() => setDateFor(null)}
          onConfirm={(date) => {
            doMove(dateFor.card, dateFor.to, date);
            setDateFor(null);
          }}
        />
      )}
    </>
  );
}

function CaseCard({ card: c, onMove }: { card: BoardCard; onMove?: (to: SurgeryStatus) => void }) {
  const preop = c.status === "ADVISED" || c.status === "PRE_OP" || c.status === "SCHEDULED";
  const progTone: Tone = c.checklist.pct === 100 ? "success" : c.checklist.pct >= 60 ? "warning" : "danger";
  const date = c.actualDate ?? c.plannedDate;
  return (
    <article className="group relative rounded-[10px] border bg-card p-3 shadow-card transition-[border-color,box-shadow] hover:border-brand/40 hover:shadow-float focus-within:border-brand/40">
      <Link href={`/surgeries/${c.id}`} className="block rounded-md pr-8 outline-none after:absolute after:inset-0 after:rounded-[10px] focus-visible:after:ring-2 focus-visible:after:ring-ring">
        <p className="leading-snug font-semibold break-words">{c.patient.name}</p>
        <p className="mt-0.5 line-clamp-2 text-sm text-foreground/90">
          <span className="num text-muted-foreground">{ageSex(c.patient.age, c.patient.sex)} · </span>
          {c.procedureName}{SIDE_SHORT[c.side] ? ` · ${SIDE_SHORT[c.side]}` : ""}
        </p>
        <p className="mt-1 flex items-center gap-1 truncate text-caption text-muted-foreground">
          <CalendarDays className="size-3.5 shrink-0" strokeWidth={1.75} />
          <span className="num">{date ? dayFmt.format(new Date(date)) : "Date not set"}</span> · {c.hospital}
        </p>
      </Link>
      {preop && (
        <div className="mt-2 flex items-center gap-2">
          <Progress value={c.checklist.pct} tone={progTone} label="Pre-op checklist" />
          <span className="num shrink-0 text-caption text-muted-foreground">{c.checklist.done}/{c.checklist.total}</span>
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-1 empty:hidden">
        {c.consentSigned && <Pill tone="success"><FileSignature className="size-3" strokeWidth={1.75} /> Consent</Pill>}
        {c.implants > 0 && <Pill className="num"><Package className="size-3" strokeWidth={1.75} /> {c.implants}</Pill>}
        {c.opNoteSigned && <Pill tone="success"><Check className="size-3" strokeWidth={1.75} /> Op note</Pill>}
        {c.nextFollowUp && (
          <Pill tone={c.nextFollowUp.overdue ? "danger" : "brand"} dot className="num h-auto min-h-6 max-w-full py-0.5 whitespace-normal">
            {c.nextFollowUp.overdue && "Overdue · "}
            {FOLLOW_UP_LABEL[c.nextFollowUp.kind]} · {dayFmt.format(new Date(c.nextFollowUp.dueOn))}
          </Pill>
        )}
      </div>
      {onMove && <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" className="absolute top-1.5 right-1.5 z-10 text-muted-foreground hover:text-foreground" aria-label={`Move ${c.patient.name}`}>
            <ArrowRightLeft strokeWidth={1.75} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel className="text-caption text-subtle-foreground">Move to</DropdownMenuLabel>
          {BOARD_COLUMNS.filter((x) => x.status !== c.status).map((x) => (
            <DropdownMenuItem key={x.status} onSelect={() => onMove(x.status)}>{x.label}</DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => onMove("CLOSED")}>Close case</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onMove("CANCELLED")} className="text-danger">Cancel surgery</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>}
    </article>
  );
}

export function DateDialog({ move, onCancel, onConfirm }: { move: PendingMove; onCancel: () => void; onConfirm: (date: string) => void }) {
  const scheduling = move.to === "SCHEDULED";
  const [today] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const [date, setDate] = useState(move.card.plannedDate?.slice(0, 10) ?? today);
  const [pending, setPending] = useState(false);
  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onCancel()}
      title={scheduling ? "Schedule surgery" : "Surgery date"}
      description={scheduling ? `${move.card.patient.name} · ${move.card.procedureName}` : "Follow-ups (suture removal, 6 weeks, 3 & 6 months, 1 year) are scheduled from this date."}
      footer={
        <Button size="lg" className="w-full md:w-auto" disabled={!date || pending} onClick={() => { setPending(true); onConfirm(date); }}>
          {pending && <Loader2 className="animate-spin" />} {scheduling ? "Schedule" : "Mark done"}
        </Button>
      }
    >
      <Field label={scheduling ? "Planned date" : "Date of surgery"} htmlFor="move-date">
        <Input
          id="move-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          min={scheduling ? today : undefined}
          max={scheduling ? undefined : today}
          className="num w-52"
          autoFocus
        />
      </Field>
    </ResponsiveDialog>
  );
}
