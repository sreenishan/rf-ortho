"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSection } from "@/components/patterns/field";
import { saveFees } from "@/features/billing/actions";
import type { FeeItem } from "@/features/billing/schema";

/** The fee chips offered on receipts. The first one is pre-selected for new receipts. */
export function FeesForm({ initial, canEdit }: { initial: FeeItem[]; canEdit: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState(initial.map((f, i) => ({ ...f, key: i })));
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(items.map(({ label, amountInr }) => ({ label, amountInr }))) !== JSON.stringify(initial);

  const save = () =>
    start(async () => {
      setError(undefined);
      const res = await saveFees(items.map(({ label, amountInr }) => ({ label: label.trim(), amountInr })));
      if (!res.ok) return setError(res.error);
      toast.success("Fees saved");
      router.refresh();
    });

  return (
    <FormSection title="Fees" description="Shown as quick picks on receipts. The first fee is pre-selected; follow-up tokens pick “Follow-up consultation” if you have it.">
      <fieldset disabled={!canEdit} className="m-0 grid min-w-0 grid-cols-1 gap-2 border-0 p-0">
        <legend className="sr-only">Fee list</legend>
        <ul className="grid grid-cols-1 gap-2">
          {items.map((f, i) => (
            <li key={f.key} className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-2">
              <Input aria-label={`Fee ${i + 1} name`} value={f.label} maxLength={60} onChange={(e) => setItems(items.map((x) => (x.key === f.key ? { ...x, label: e.target.value } : x)))} />
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">₹</span>
                <Input
                  aria-label={`Fee ${i + 1} amount in rupees`}
                  inputMode="numeric"
                  className="num pl-7 text-right"
                  value={String(f.amountInr)}
                  onChange={(e) => setItems(items.map((x) => (x.key === f.key ? { ...x, amountInr: Math.min(Number(e.target.value.replace(/[^\d]/g, "")), 500_000) } : x)))}
                />
              </div>
              <Button variant="ghost" size="icon" aria-label={`Remove fee ${i + 1}`} onClick={() => setItems(items.filter((x) => x.key !== f.key))}>
                <X strokeWidth={1.75} />
              </Button>
            </li>
          ))}
        </ul>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" disabled={items.length >= 12} onClick={() => setItems([...items, { label: "", amountInr: 0, key: Math.max(0, ...items.map((x) => x.key)) + 1 }])}>
              <Plus strokeWidth={1.75} /> Add fee
            </Button>
            <span className="flex-1" />
            {error && <span className="text-sm text-danger" role="alert">{error}</span>}
            <Button onClick={save} disabled={!dirty || pending}>
              {pending && <Loader2 className="animate-spin" />} Save fees
            </Button>
          </div>
        )}
      </fieldset>
    </FormSection>
  );
}
