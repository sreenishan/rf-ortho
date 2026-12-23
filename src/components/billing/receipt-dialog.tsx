"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2, MessageCircle, Plus, Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { createReceipt, shareReceiptWhatsApp } from "@/features/billing/actions";
import { PAYMENT_MODES, PAYMENT_MODE_LABEL, type FeeItem } from "@/features/billing/schema";
import { formatInr } from "@/lib/money";
import { useIntegrations } from "@/components/integrations";

type Line = FeeItem & { key: number };

/**
 * Collect a fee in a few taps: fee chips add lines (amounts editable), pick how they paid, save.
 * After saving: print the PDF or send it on WhatsApp.
 */
export function ReceiptDialog({
  open,
  onOpenChange,
  patient,
  appointmentId,
  fees,
  defaultFee,
  whatsAppAllowed,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patient: { id: string; name: string };
  appointmentId?: string | null;
  fees: FeeItem[];
  /** Label of the fee to pre-add, e.g. "Follow-up consultation" for follow-up tokens. */
  defaultFee?: string;
  whatsAppAllowed: boolean;
}) {
  const router = useRouter();
  const live = useIntegrations();
  const first = fees.find((f) => f.label === defaultFee) ?? fees[0];
  const [lines, setLines] = useState<Line[]>(first ? [{ ...first, key: 1 }] : []);
  const [mode, setMode] = useState<(typeof PAYMENT_MODES)[number]>("CASH");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<{ id: string; receiptNo: string; totalInr: number } | null>(null);
  const [pending, start] = useTransition();
  const total = lines.reduce((a, l) => a + (Number.isFinite(l.amountInr) ? l.amountInr : 0), 0);
  const nextKey = () => Math.max(0, ...lines.map((l) => l.key)) + 1;

  const toggleFee = (labels: string[]) => {
    const want = new Set(labels);
    const kept = lines.filter((l) => want.has(l.label) || !fees.some((f) => f.label === l.label));
    const added = fees.filter((f) => want.has(f.label) && !lines.some((l) => l.label === f.label));
    let k = nextKey();
    setLines([...kept, ...added.map((f) => ({ ...f, key: k++ }))]);
  };

  const save = () =>
    start(async () => {
      setError(undefined);
      const res = await createReceipt({
        patientId: patient.id,
        appointmentId: appointmentId ?? null,
        items: lines.map(({ label, amountInr }) => ({ label: label.trim(), amountInr })),
        mode,
        reference: ["UPI", "DEBIT_CARD", "CREDIT_CARD", "CARD"].includes(mode) ? reference : undefined,
      });
      if (!res.ok) return setError(res.error);
      setSaved(res.data);
      router.refresh();
    });

  const share = () =>
    start(async () => {
      const res = await shareReceiptWhatsApp(saved!.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Receipt sent to ${res.data.sentTo}`);
    });

  if (saved) {
    return (
      <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Receipt saved" description={`${saved.receiptNo} · ${formatInr(saved.totalInr)} · ${patient.name}`}>
        <div className="grid grid-cols-1 gap-3 pb-1 sm:grid-cols-2">
          <Button asChild size="lg" variant="outline">
            <a href={`/api/pdf/receipt/${saved.id}`} target="_blank" rel="noopener">
              <Printer strokeWidth={1.75} /> Print receipt
            </a>
          </Button>
          {live.whatsapp && (
            <Button size="lg" variant="outline" onClick={share} disabled={pending || !whatsAppAllowed} title={whatsAppAllowed ? undefined : "No WhatsApp consent"}>
              {pending ? <Loader2 className="animate-spin" /> : <MessageCircle strokeWidth={1.75} />} {whatsAppAllowed ? "Send on WhatsApp" : "No WhatsApp consent"}
            </Button>
          )}
          <Button size="lg" className="sm:col-span-2" onClick={() => onOpenChange(false)}>
            <Check strokeWidth={1.75} /> Done
          </Button>
        </div>
      </ResponsiveDialog>
    );
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="New receipt"
      description={patient.name}
      footer={
        <Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending || !lines.length}>
          {pending && <Loader2 className="animate-spin" />} Save receipt · {formatInr(total)}
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="Fees">
          <ChipGroup multi aria-label="Fees" size="sm" options={fees.map((f) => ({ value: f.label, label: `${f.label} · ${formatInr(f.amountInr)}` }))} value={lines.map((l) => l.label)} onChange={toggleFee} />
        </Field>

        <ul className="grid grid-cols-1 gap-2" aria-label="Receipt lines">
          {lines.map((l, i) => (
            <li key={l.key} className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-2">
              <Input
                aria-label={`Line ${i + 1} description`}
                value={l.label}
                maxLength={60}
                onChange={(e) => setLines(lines.map((x) => (x.key === l.key ? { ...x, label: e.target.value } : x)))}
              />
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">₹</span>
                <Input
                  aria-label={`Line ${i + 1} amount in rupees`}
                  inputMode="numeric"
                  className="num pl-7 text-right"
                  value={Number.isFinite(l.amountInr) ? String(l.amountInr) : ""}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/[^\d]/g, ""));
                    setLines(lines.map((x) => (x.key === l.key ? { ...x, amountInr: Math.min(n, 500_000) } : x)));
                  }}
                />
              </div>
              <Button variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>
                <X strokeWidth={1.75} />
              </Button>
            </li>
          ))}
          <li>
            <Button variant="ghost" size="sm" onClick={() => setLines([...lines, { label: "", amountInr: 0, key: nextKey() }])}>
              <Plus strokeWidth={1.75} /> Other item
            </Button>
          </li>
        </ul>

        <div className="flex items-baseline justify-between rounded-lg bg-surface-sunken px-4 py-3">
          <span className="kv-label">Total</span>
          <span className="num text-2xl font-semibold tracking-tight text-ink">{formatInr(total)}</span>
        </div>

        <Field label="Paid by">
          <ChipGroup aria-label="Paid by" options={PAYMENT_MODES.map((m) => ({ value: m, label: PAYMENT_MODE_LABEL[m] }))} value={mode} onChange={(v) => v && setMode(v as typeof mode)} />
        </Field>
        {(mode === "UPI" || mode === "DEBIT_CARD" || mode === "CREDIT_CARD" || mode === "CARD") && (
          <Field label={mode === "UPI" ? "UPI reference / UTR" : "Card, last 4 digits"} htmlFor="rcpt-ref" optional>
            <Input id="rcpt-ref" value={reference} maxLength={40} onChange={(e) => setReference(e.target.value)} inputMode={mode === "UPI" ? "text" : "numeric"} />
          </Field>
        )}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      </div>
    </ResponsiveDialog>
  );
}
