"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MoreHorizontal, Play, Check, LogIn, Clock, ReceiptIndianRupee, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SectionCard } from "@/components/patterns/section-card";
import { EmptyState, Pill, ageSex, type Tone } from "@/components/patterns/misc";
import { cn } from "@/lib/utils";
import { setAppointmentStatus, startConsult } from "@/features/appointments/actions";
import type { QueueRow } from "@/features/today/queries";
import type { AppointmentStatus, Role } from "@/generated/prisma/enums";
import { ReceiptDialog } from "@/components/billing/receipt-dialog";
import type { FeeItem } from "@/features/billing/schema";
import { AddToQueueButton } from "./add-to-queue";

const KIND_LABEL = { WALK_IN: "Walk-in", SCHEDULED: "Appointment", FOLLOW_UP: "Follow-up" } as const;

const GROUPS: { status: AppointmentStatus[]; label: string }[] = [
  { status: ["IN_CONSULT"], label: "In consult" },
  { status: ["WAITING"], label: "Waiting" },
  { status: ["BOOKED"], label: "Booked · not arrived" },
  { status: ["DONE", "NO_SHOW"], label: "Seen" },
];

const STATUS_PILL: Record<Exclude<AppointmentStatus, "WAITING">, { label: string; tone: Tone }> = {
  IN_CONSULT: { label: "In consult", tone: "brand" },
  BOOKED: { label: "Not arrived", tone: "neutral" },
  DONE: { label: "Seen", tone: "success" },
  NO_SHOW: { label: "No-show", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

function minutesSince(iso: string | null, now: number) {
  return iso ? Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000)) : null;
}

export function QueueBoard({
  rows,
  role,
  userId,
  doctors,
  renderedAt,
  fees,
  paidAppointmentIds,
}: {
  rows: QueueRow[];
  role: Role;
  userId: string;
  doctors: { id: string; name: string }[];
  renderedAt: number;
  fees: FeeItem[];
  paidAppointmentIds: string[];
}) {
  const router = useRouter();
  const [scope, setScope] = useState<"mine" | "all">(role === "DOCTOR" ? "mine" : "all");
  const [, start] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(rows, (state, u: { id: string; status: AppointmentStatus }) =>
    state.map((r) => (r.id === u.id ? { ...r, status: u.status } : r)),
  );

  const visible = useMemo(
    () => (scope === "mine" && role === "DOCTOR" ? optimistic.filter((r) => r.doctorId === userId) : optimistic),
    [optimistic, scope, role, userId],
  );

  const move = (row: QueueRow, status: AppointmentStatus, message: string) =>
    start(async () => {
      setOptimistic({ id: row.id, status });
      const res = await setAppointmentStatus(row.id, status);
      if (!res.ok) return void toast.error(res.error);
      const prev = res.data!.previous;
      toast(message, {
        description: `Token ${row.tokenNo} · ${row.patient.name}`,
        action: {
          label: "Undo",
          onClick: () => start(async () => {
            await setAppointmentStatus(row.id, prev);
            router.refresh();
          }),
        },
      });
      router.refresh();
    });

  const consult = (row: QueueRow) =>
    start(async () => {
      setOptimistic({ id: row.id, status: "IN_CONSULT" });
      const res = await startConsult(row.id);
      if (!res.ok) return void toast.error(res.error);
      router.push(`/consult/${res.data!.encounterId}`);
    });

  const clinical = role === "DOCTOR" || role === "ASSISTANT";
  const paid = useMemo(() => new Set(paidAppointmentIds), [paidAppointmentIds]);
  const [receiptFor, setReceiptFor] = useState<QueueRow | null>(null);
  const waitingCount = visible.filter((r) => r.status === "WAITING").length;

  return (
    <SectionCard
      title="Token queue"
      count={waitingCount}
      mobileAction={false}
      variant="soft"
      action={<AddToQueueButton doctors={doctors} defaultDoctorId={role === "DOCTOR" ? userId : doctors[0]?.id} />}
    >
      {role === "DOCTOR" && (
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2 md:px-5">
          <ToggleGroup
            type="single"
            value={scope}
            onValueChange={(v) => v && setScope(v as "mine" | "all")}
            variant="outline"
            size="sm"
            aria-label="Queue scope"
          >
            <ToggleGroupItem value="mine" className="px-3">My patients</ToggleGroupItem>
            <ToggleGroupItem value="all" className="px-3">All doctors</ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
      <div className="@container">
      {visible.length > 0 && <NowServing rows={visible} now={renderedAt} showDoctor={scope === "all" || role !== "DOCTOR"} />}
      {visible.length === 0 ? (
        <EmptyState icon={Users} title="No one in the queue yet">
          Add a walk-in or check in a booked patient to start the day.
        </EmptyState>
      ) : (
        GROUPS.map((g) => {
          const items = visible.filter((r) => g.status.includes(r.status));
          if (!items.length) return null;
          return (
            <div key={g.label}>
              <div className="eyebrow flex items-center gap-2 border-b bg-surface-sunken px-4 py-1.5 md:px-5">
                {g.label} <span className="num rounded-full bg-card px-1.5 text-muted-foreground">{items.length}</span>
              </div>
              <ul className="divide-y">
                {items.map((row) => (
                  <QueueItem
                    key={row.id}
                    row={row}
                    now={renderedAt}
                    showDoctor={scope === "all" || role !== "DOCTOR"}
                    clinical={clinical}
                    onCheckIn={() => move(row, "WAITING", "Checked in")}
                    onConsult={() => consult(row)}
                    onDone={() => move(row, "DONE", "Marked as seen")}
                    onNoShow={() => move(row, "NO_SHOW", "Marked no-show")}
                    onBackToWaiting={() => move(row, "WAITING", "Moved back to waiting")}
                    paid={paid.has(row.id)}
                    onReceipt={() => setReceiptFor(row)}
                  />
                ))}
              </ul>
            </div>
          );
        })
      )}
      </div>
      {receiptFor && (
        <ReceiptDialog
          open
          onOpenChange={(o) => !o && setReceiptFor(null)}
          patient={{ id: receiptFor.patient.id, name: receiptFor.patient.name }}
          appointmentId={receiptFor.id}
          fees={fees}
          defaultFee={receiptFor.kind === "FOLLOW_UP" ? "Follow-up consultation" : undefined}
          whatsAppAllowed={receiptFor.patient.whatsApp}
        />
      )}
    </SectionCard>
  );
}

/** The patient being seen now and the next one waiting: the two things the room needs at a glance. Read-only. */
function NowServing({ rows, now, showDoctor }: { rows: QueueRow[]; now: number; showDoctor: boolean }) {
  const current = rows.find((r) => r.status === "IN_CONSULT");
  const next = rows.filter((r) => r.status === "WAITING").sort((a, b) => a.tokenNo - b.tokenNo)[0];
  if (!current && !next) return null;
  const cell = (label: string, r: QueueRow | undefined, empty: string, accent: boolean) => (
    <div className="flex min-w-0 items-center gap-3 px-4 py-3 md:px-5">
      <div
        className={cn(
          "num flex size-11 shrink-0 items-center justify-center rounded-[10px] text-xl font-semibold",
          !r ? "bg-muted text-subtle-foreground" : accent ? "bg-brand text-brand-foreground" : "bg-navy-subtle text-navy",
        )}
        aria-hidden
      >
        {r ? r.tokenNo : "–"}
      </div>
      <div className="min-w-0">
        <div className="eyebrow">{label}</div>
        {r ? (
          <>
            <p className="truncate font-semibold">
              <span className="sr-only">Token {r.tokenNo}, </span>
              {r.patient.name} <span className="num text-sm font-normal text-muted-foreground">{ageSex(r.patient.age, r.patient.sex)}</span>
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {r.status === "WAITING" && r.checkedInAt ? <span className="num">Waiting {minutesSince(r.checkedInAt, now)} min</span> : r.reason}
              {showDoctor && <span className="text-subtle-foreground"> · {r.doctorName.replace("Dr. ", "Dr ")}</span>}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{empty}</p>
        )}
      </div>
    </div>
  );
  return (
    <section className="grid grid-cols-1 divide-y border-b bg-card @md:grid-cols-2 @md:divide-x @md:divide-y-0" aria-label="Now serving">
      {cell("In consult", current, "No one in consult", true)}
      {cell("Up next", next, "No one waiting", false)}
    </section>
  );
}

function QueueItem({
  row, now, showDoctor, clinical, onCheckIn, onConsult, onDone, onNoShow, onBackToWaiting, paid, onReceipt,
}: {
  row: QueueRow;
  now: number;
  showDoctor: boolean;
  clinical: boolean;
  onCheckIn: () => void;
  onConsult: () => void;
  onDone: () => void;
  onNoShow: () => void;
  onBackToWaiting: () => void;
  paid: boolean;
  onReceipt: () => void;
}) {
  const waited = row.status === "WAITING" ? minutesSince(row.checkedInAt, now) : null;
  const waitTone: Tone = waited === null ? "neutral" : waited >= 60 ? "danger" : waited >= 30 ? "warning" : "neutral";
  const seen = row.status === "DONE" || row.status === "NO_SHOW";

  return (
    <li
      className={cn(
        "flex min-h-14 items-center gap-3 px-4 py-2 md:gap-4 md:px-5",
        row.status === "IN_CONSULT" && "bg-brand-subtle/40",
        seen && "text-muted-foreground",
      )}
    >
      <div
        className={cn(
          "num flex size-10 shrink-0 items-center justify-center rounded-[10px] text-lg font-semibold",
          row.status === "IN_CONSULT" ? "bg-brand text-brand-foreground" : seen ? "bg-muted text-muted-foreground" : "bg-navy-subtle text-navy",
        )}
        aria-label={`Token ${row.tokenNo}`}
      >
        {row.tokenNo}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={`/patients/${row.patient.id}`}
            className={cn("truncate font-semibold hover:underline coarse:inline-flex coarse:min-h-10 coarse:items-center", seen ? "text-muted-foreground" : "text-foreground")}
          >
            {row.patient.name}
          </Link>
          <span className="num text-sm text-muted-foreground">{ageSex(row.patient.age, row.patient.sex)}</span>
          {row.kind !== "WALK_IN" && <Pill tone={row.kind === "FOLLOW_UP" ? "brand" : "neutral"}>{KIND_LABEL[row.kind]}</Pill>}
          {row.status === "NO_SHOW" && <Pill dot className="@lg:hidden">No-show</Pill>}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          {row.reason && <span className="truncate">{row.reason}</span>}
          {showDoctor && <span className="truncate text-subtle-foreground">· {row.doctorName.replace("Dr. ", "Dr ")}</span>}
        </div>
      </div>
      <div className="hidden w-32 shrink-0 justify-end @lg:flex">
        {row.status === "WAITING" ? (
          <Pill tone={waitTone} dot className="num">
            <Clock className="size-3" strokeWidth={1.75} aria-hidden /> {waited === null ? "Waiting" : `${waited} min`}
          </Pill>
        ) : (
          <Pill tone={STATUS_PILL[row.status].tone} dot>{STATUS_PILL[row.status].label}</Pill>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-1 @lg:min-w-[7.5rem]">
        {row.status === "BOOKED" && (
          <Button size="sm" variant="outline" onClick={onCheckIn}>
            <LogIn /> <span className="max-sm:sr-only">Check in</span>
          </Button>
        )}
        {row.status === "WAITING" && clinical && (
          <Button size="sm" onClick={onConsult}>
            <Play /> <span className="max-sm:sr-only">Start consult</span>
          </Button>
        )}
        {row.status === "IN_CONSULT" && clinical && (
          <>
            <Button size="sm" onClick={onConsult}>
              <Play /> <span className="max-sm:sr-only">Resume</span>
            </Button>
            <Button size="icon-sm" variant="ghost" onClick={onDone} aria-label="Mark as seen" className="hidden md:inline-flex">
              <Check />
            </Button>
          </>
        )}
        {row.status === "DONE" &&
          (paid ? (
            <Pill tone="success" dot>Paid</Pill>
          ) : (
            <Button size="sm" variant="outline" onClick={onReceipt}>
              <ReceiptIndianRupee /> <span className="max-sm:sr-only">Receipt</span>
            </Button>
          ))}
        {!seen && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={`More actions for token ${row.tokenNo}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {row.status === "IN_CONSULT" && <DropdownMenuItem onSelect={onDone}>Mark as seen</DropdownMenuItem>}
              {row.status === "IN_CONSULT" && <DropdownMenuItem onSelect={onBackToWaiting}>Back to waiting</DropdownMenuItem>}
              {row.status === "BOOKED" && <DropdownMenuItem onSelect={onCheckIn}>Check in</DropdownMenuItem>}
              <DropdownMenuItem asChild>
                <Link href={`/patients/${row.patient.id}`}>Open profile</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onNoShow} className="text-danger">Mark no-show</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  );
}
