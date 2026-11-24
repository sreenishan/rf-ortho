"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { HOSPITALS, PROCEDURES } from "@/clinical/procedures";
import { adviseSurgery } from "@/features/encounters/actions";

const SIDES = [
  { value: "RIGHT", label: "Right" },
  { value: "LEFT", label: "Left" },
  { value: "BILATERAL", label: "Bilateral" },
  { value: "NOT_APPLICABLE", label: "N/A" },
];
const ESTIMATES = [50_000, 85_000, 1_40_000, 1_60_000, 2_50_000, 3_20_000];
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function AdviseSurgeryDialog({
  open, onOpenChange, encounterId, region, side, beforeSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  encounterId: string;
  region: string;
  side: string | null;
  beforeSubmit: () => Promise<boolean>;
}) {
  const router = useRouter();
  const procs = [...PROCEDURES].sort((a, b) => Number(b.region === region) - Number(a.region === region));
  const [code, setCode] = useState<string | null>(procs[0]?.region === region ? procs[0].code : null);
  const [s, setS] = useState(side ?? (region === "SPINE" ? "NOT_APPLICABLE" : "RIGHT"));
  const [hospital, setHospital] = useState<string | null>(HOSPITALS[0]);
  const [date, setDate] = useState("");
  const [estimate, setEstimate] = useState("");
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      if (!code || !hospital) return void toast.error("Choose a procedure and hospital");
      await beforeSubmit();
      const proc = PROCEDURES.find((p) => p.code === code)!;
      const res = await adviseSurgery(encounterId, {
        procedureCode: code,
        procedureName: proc.name,
        side: s as "RIGHT",
        hospital,
        plannedDate: date || undefined,
        estimateInr: estimate ? Number(estimate) : null,
      });
      if (!res.ok) return void toast.error(res.error);
      onOpenChange(false);
      toast.success(`${proc.name} advised — case created`, {
        action: { label: "Open case", onClick: () => router.push(`/surgeries/${res.data.caseId}`) },
      });
      router.refresh();
    });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Advise surgery"
      description="Creates a surgical case with the pre-op checklist. Details can be completed later."
      className="sm:max-w-xl"
      footer={
        <Button size="lg" className="w-full md:w-auto" onClick={submit} disabled={pending || !code || !hospital}>
          {pending && <Loader2 className="animate-spin" />} Create case
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="Procedure">
          <ChipGroup options={procs.map((p) => ({ value: p.code, label: p.name }))} value={code} onChange={setCode} />
        </Field>
        <Field label="Side">
          <ChipGroup options={SIDES} value={s} onChange={(v) => v && setS(v)} />
        </Field>
        <Field label="Hospital">
          <ChipGroup options={HOSPITALS} value={hospital} onChange={setHospital} />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Planned date" htmlFor="as-date" optional>
            <Input id="as-date" type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="num" />
          </Field>
          <Field label="Estimate (₹)" htmlFor="as-est" optional>
            <Input id="as-est" inputMode="numeric" value={estimate} onChange={(e) => setEstimate(e.target.value.replace(/\D/g, "").slice(0, 8))} className="num" placeholder="e.g. 250000" />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          {ESTIMATES.map((e) => (
            <button key={e} type="button" onClick={() => setEstimate(String(e))} className="num h-8 rounded-full border border-border bg-card px-3 text-sm transition-colors duration-150 hover:border-border-strong hover:bg-muted coarse:h-10">
              {inr.format(e)}
            </button>
          ))}
        </div>
      </div>
    </ResponsiveDialog>
  );
}
