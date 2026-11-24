"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BellRing, CalendarPlus, Loader2, MessageCircle, Printer, ReceiptIndianRupee, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/patterns/section-card";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { Field } from "@/components/patterns/field";
import { Pill } from "@/components/patterns/misc";
import { cancelAppointment, setAppointmentStatus } from "@/features/appointments/actions";
import { shareReceiptWhatsApp, voidReceipt } from "@/features/billing/actions";
import { PAYMENT_MODE_LABEL } from "@/features/billing/schema";
import type { ReceiptRow, UpcomingAppointment } from "@/features/billing/queries";
import { formatInr } from "@/lib/money";

const day = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const time = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });
const paidDay = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

export function VisitsFeesCard({
  upcoming,
  receipts,
  whatsAppAllowed,
  onBook,
  onReceipt,
}: {
  upcoming: UpcomingAppointment[];
  receipts: ReceiptRow[];
  whatsAppAllowed: boolean;
  onBook: () => void;
  onReceipt: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [voiding, setVoiding] = useState<ReceiptRow | null>(null);

  const cancel = (a: UpcomingAppointment) =>
    start(async () => {
      const res = await cancelAppointment(a.id);
      if (!res.ok) return void toast.error(res.error);
      router.refresh();
      toast(`Cancelled ${day.format(new Date(`${a.date}T00:00:00Z`))}`, {
        action: {
          label: "Undo",
          onClick: async () => {
            const r = await setAppointmentStatus(a.id, "BOOKED");
            if (!r.ok) return void toast.error(r.error);
            router.refresh();
          },
        },
      });
    });

  const share = (r: ReceiptRow) =>
    start(async () => {
      const res = await shareReceiptWhatsApp(r.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Receipt sent to ${res.data.sentTo}`);
      router.refresh();
    });

  return (
    <SectionCard
      title="Appointments & fees"
      action={
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={onBook}><CalendarPlus /> Book</Button>
          <Button size="sm" variant="ghost" onClick={onReceipt}><ReceiptIndianRupee /> Receipt</Button>
        </div>
      }
      mobileAction={false}
    >
      <div className="grid grid-cols-1 gap-4 px-4 py-4 md:px-5">
        <section aria-label="Upcoming appointments">
          <h3 className="eyebrow mb-1.5">Upcoming</h3>
          {upcoming.length ? (
            <ul className="divide-y overflow-hidden rounded-[10px] border">
              {upcoming.map((a) => (
                <li key={a.id} className="flex min-h-11 items-center gap-2 py-1.5 pr-1 pl-3">
                  <div className="min-w-0 flex-1">
                    <p className="num font-medium">
                      {day.format(new Date(`${a.date}T00:00:00Z`))}
                      {a.slotAt ? ` · ${time.format(new Date(a.slotAt))}` : ""}
                      <span className="num font-normal text-muted-foreground"> · token {a.tokenNo}</span>
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {a.doctorName}{a.kind === "FOLLOW_UP" ? " · Follow-up" : ""}{a.reason ? ` · ${a.reason}` : ""}
                    </p>
                  </div>
                  {a.reminded && <Pill tone="neutral" className="max-sm:hidden"><BellRing className="size-3" strokeWidth={1.75} /> Reminded</Pill>}
                  <Button variant="ghost" size="icon" aria-label="Cancel this appointment" onClick={() => cancel(a)} disabled={pending}>
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing booked.</p>
          )}
        </section>

        <section aria-label="Receipts">
          <h3 className="eyebrow mb-1.5">Receipts</h3>
          {receipts.length ? (
            <ul className="divide-y overflow-hidden rounded-[10px] border">
              {receipts.map((r) => (
                <li key={r.id} className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 py-1.5 pr-1 pl-3">
                  <div className="min-w-0 flex-1">
                    <p className={r.voided ? "text-muted-foreground line-through" : "font-medium"}>
                      <span className="num">{formatInr(r.totalInr)}</span>
                      <span className="font-normal text-muted-foreground"> · {PAYMENT_MODE_LABEL[r.mode as keyof typeof PAYMENT_MODE_LABEL]}</span>
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      <span className="num">{r.receiptNo}</span> · <span className="num">{paidDay.format(new Date(r.paidAt))}</span>
                      {r.voided && r.voidReason ? ` · Void: ${r.voidReason}` : ""}
                    </p>
                  </div>
                  {r.voided ? (
                    <Pill tone="danger" dot className="mr-2">Void</Pill>
                  ) : (
                    <div className="flex items-center">
                      <Button asChild variant="ghost" size="icon" aria-label={`Print receipt ${r.receiptNo}`}>
                        <a href={`/api/pdf/receipt/${r.id}`} target="_blank" rel="noopener"><Printer /></a>
                      </Button>
                      {whatsAppAllowed && (
                        <Button variant="ghost" size="icon" aria-label={`Send receipt ${r.receiptNo} on WhatsApp`} onClick={() => share(r)} disabled={pending}>
                          {pending ? <Loader2 className="animate-spin" /> : <MessageCircle />}
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => setVoiding(r)}>Void</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No receipts yet.</p>
          )}
        </section>
      </div>
      {voiding && <VoidDialog receipt={voiding} onClose={() => setVoiding(null)} />}
    </SectionCard>
  );
}

function VoidDialog({ receipt, onClose }: { receipt: ReceiptRow; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = await voidReceipt(receipt.id, reason);
      if (!res.ok) return setError(res.error);
      toast.success(`Receipt ${receipt.receiptNo} voided`);
      onClose();
      router.refresh();
    });
  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Void receipt ${receipt.receiptNo}?`}
      description="The receipt stays in the records, marked void, so the numbering has no gaps."
      footer={
        <Button size="lg" variant="destructive" className="w-full md:w-auto" onClick={save} disabled={pending || reason.trim().length < 3}>
          {pending && <Loader2 className="animate-spin" />} Void {formatInr(receipt.totalInr)}
        </Button>
      }
    >
      <Field label="Reason" htmlFor="void-reason" error={error}>
        <Input id="void-reason" value={reason} maxLength={160} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong amount, re-issued" autoFocus />
      </Field>
    </ResponsiveDialog>
  );
}
