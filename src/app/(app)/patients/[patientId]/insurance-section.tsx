"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Shield, ShieldOff, Loader2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { SectionCard } from "@/components/patterns/section-card";
import { Pill } from "@/components/patterns/misc";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { addInsurance, updateInsurance, deleteInsurance } from "@/features/patients/insurance-actions";
import {
  INSURERS, TPAS, INSURER_LABEL, TPA_LABEL, POLICY_TYPE_LABEL,
} from "@/features/patients/insurance-data";
import type { InsuranceInput } from "@/features/patients/insurance-schema";
import type { InsurancePolicy } from "@/features/patients/insurance-queries";

// ── tone helpers ──────────────────────────────────────────────────────────────

const POLICY_TONE: Record<string, "success" | "neutral" | "warning" | "danger" | "brand"> = {
  INDIVIDUAL: "brand",
  FLOATER:    "success",
  CORPORATE:  "warning",
  GOVERNMENT: "neutral",
};

const POLICY_OPTIONS = [
  { value: "INDIVIDUAL", label: "Individual" },
  { value: "FLOATER",    label: "Family Floater" },
  { value: "CORPORATE",  label: "Corporate" },
  { value: "GOVERNMENT", label: "Government" },
];

function fmt(n: number) {
  if (n >= 10_00_000) return `₹${(n / 10_00_000).toFixed(0)}L`;
  if (n >= 1_000)     return `₹${(n / 1_000).toFixed(0)}K`;
  return `₹${n}`;
}

// ── empty form ────────────────────────────────────────────────────────────────

function emptyForm(patientName: string): InsuranceInput {
  return {
    insurer: "" as InsuranceInput["insurer"],
    tpa: null,
    policyNumber: "",
    memberIdNo: "",
    policyHolderName: patientName,
    policyType: "INDIVIDUAL",
    validFrom: "",
    validTo: "",
    sumInsured: "" as unknown as number,
    roomRentLimit: undefined,
    copayPct: undefined,
    notes: "",
  };
}

// ── InsurancePolicyDialog ─────────────────────────────────────────────────────

function InsurancePolicyDialog({
  open,
  onOpenChange,
  patientId,
  patientName,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patientId: string;
  patientName: string;
  editing: InsurancePolicy | null;
}) {
  const router = useRouter();
  const [f, setF] = useState<InsuranceInput>(() =>
    editing
      ? {
          insurer:          editing.insurer as InsuranceInput["insurer"],
          tpa:              editing.tpa as InsuranceInput["tpa"] ?? null,
          policyNumber:     editing.policyNumber,
          memberIdNo:       editing.memberIdNo ?? "",
          policyHolderName: editing.policyHolderName,
          policyType:       editing.policyType,
          validFrom:        editing.validFrom,
          validTo:          editing.validTo,
          sumInsured:       editing.sumInsured,
          roomRentLimit:    editing.roomRentLimit ?? undefined,
          copayPct:         editing.copayPct ?? undefined,
          notes:            editing.notes ?? "",
        }
      : emptyForm(patientName)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const set = <K extends keyof InsuranceInput>(k: K, v: InsuranceInput[K]) =>
    setF((p) => ({ ...p, [k]: v }));

  const reset = (pol: InsurancePolicy | null) => {
    setErrors({});
    setF(pol ? {
      insurer:          pol.insurer as InsuranceInput["insurer"],
      tpa:              pol.tpa as InsuranceInput["tpa"] ?? null,
      policyNumber:     pol.policyNumber,
      memberIdNo:       pol.memberIdNo ?? "",
      policyHolderName: pol.policyHolderName,
      policyType:       pol.policyType,
      validFrom:        pol.validFrom,
      validTo:          pol.validTo,
      sumInsured:       pol.sumInsured,
      roomRentLimit:    pol.roomRentLimit ?? undefined,
      copayPct:         pol.copayPct ?? undefined,
      notes:            pol.notes ?? "",
    } : emptyForm(patientName));
  };

  const save = () => {
    start(async () => {
      const res = editing
        ? await updateInsurance(editing.id, f)
        : await addInsurance(patientId, f);
      if (!res.ok) {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        return void toast.error(res.error);
      }
      toast.success(editing ? "Insurance policy updated" : "Insurance policy added");
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => { onOpenChange(o); if (o) reset(editing); }}
      title={editing ? "Edit insurance policy" : "Add insurance policy"}
      description="Policy details are visible to all clinic staff."
      footer={
        <Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {editing ? "Save changes" : "Add policy"}
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        {/* Insurer */}
        <Field label="Insurance company" error={errors.insurer}>
          <Select value={f.insurer} onValueChange={(v) => set("insurer", v as InsuranceInput["insurer"])}>
            <SelectTrigger>
              <SelectValue placeholder="Select insurer…" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {INSURERS.map((ins) => (
                <SelectItem key={ins.key} value={ins.key}>{ins.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {/* TPA */}
        <Field label="TPA / Third-party administrator" optional error={errors.tpa}>
          <Select
            value={f.tpa ?? "DIRECT"}
            onValueChange={(v) => set("tpa", v === "DIRECT" ? null : v as InsuranceInput["tpa"])}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select TPA…" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {TPAS.map((tpa) => (
                <SelectItem key={tpa.key} value={tpa.key}>{tpa.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {/* Policy type */}
        <Field label="Policy type" error={errors.policyType}>
          <ChipGroup
            options={POLICY_OPTIONS}
            value={f.policyType}
            onChange={(v) => v && set("policyType", v as InsuranceInput["policyType"])}
          />
        </Field>

        {/* Policy holder name */}
        <Field label="Policy holder name" htmlFor="ins-holder" error={errors.policyHolderName}>
          <Input
            id="ins-holder"
            value={f.policyHolderName}
            onChange={(e) => set("policyHolderName", e.target.value)}
            placeholder="Name as on card"
          />
        </Field>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {/* Policy number */}
          <Field label="Policy / card number" htmlFor="ins-pol" error={errors.policyNumber}>
            <Input
              id="ins-pol"
              className="num"
              value={f.policyNumber}
              onChange={(e) => set("policyNumber", e.target.value.trim())}
              placeholder="e.g. P/191113/01/…"
            />
          </Field>
          {/* Member / Employee ID */}
          <Field label="Member / employee ID" htmlFor="ins-mid" optional error={errors.memberIdNo}>
            <Input
              id="ins-mid"
              className="num"
              value={f.memberIdNo ?? ""}
              onChange={(e) => set("memberIdNo", e.target.value.trim())}
              placeholder="For floater / corporate"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Valid from" htmlFor="ins-from" error={errors.validFrom}>
            <Input
              id="ins-from"
              type="date"
              className="num"
              value={f.validFrom}
              onChange={(e) => set("validFrom", e.target.value)}
            />
          </Field>
          <Field label="Valid to" htmlFor="ins-to" error={errors.validTo}>
            <Input
              id="ins-to"
              type="date"
              className="num"
              value={f.validTo}
              onChange={(e) => set("validTo", e.target.value)}
            />
          </Field>
        </div>

        {/* Sum insured */}
        <Field label="Sum insured (₹)" htmlFor="ins-sum" error={errors.sumInsured}>
          <Input
            id="ins-sum"
            inputMode="numeric"
            className="num"
            value={f.sumInsured === undefined || f.sumInsured === 0 ? "" : String(f.sumInsured)}
            onChange={(e) => set("sumInsured", Number(e.target.value.replace(/\D/g, "")) as unknown as number)}
            placeholder="e.g. 500000"
          />
        </Field>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {/* Room rent limit */}
          <Field label="Room rent limit / day (₹)" htmlFor="ins-room" optional error={errors.roomRentLimit}>
            <Input
              id="ins-room"
              inputMode="numeric"
              className="num"
              value={f.roomRentLimit === undefined ? "" : String(f.roomRentLimit)}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "");
                set("roomRentLimit", v ? Number(v) : undefined);
              }}
              placeholder="e.g. 3000"
            />
          </Field>
          {/* Co-pay */}
          <Field label="Co-pay (%)" htmlFor="ins-copay" optional error={errors.copayPct}>
            <Input
              id="ins-copay"
              inputMode="numeric"
              className="num"
              maxLength={3}
              value={f.copayPct === undefined ? "" : String(f.copayPct)}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "");
                set("copayPct", v ? Math.min(100, Number(v)) : undefined);
              }}
              placeholder="e.g. 10"
            />
          </Field>
        </div>

        {/* Notes */}
        <Field label="Notes" htmlFor="ins-notes" optional>
          <Textarea
            id="ins-notes"
            rows={2}
            className="min-h-0"
            value={f.notes ?? ""}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="e.g. pre-auth required for surgery"
          />
        </Field>
      </div>
    </ResponsiveDialog>
  );
}

// ── InsuranceSection ──────────────────────────────────────────────────────────

export function InsuranceSection({
  patientId,
  patientName,
  policies,
  canEdit,
}: {
  patientId: string;
  patientName: string;
  policies: InsurancePolicy[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<InsurancePolicy | null>(null);
  const [deletePending, startDelete] = useTransition();

  const openAdd  = () => { setEditing(null); setDialogOpen(true); };
  const openEdit = (p: InsurancePolicy) => { setEditing(p); setDialogOpen(true); };

  const remove = (id: string) => {
    startDelete(async () => {
      const res = await deleteInsurance(id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Policy removed");
      router.refresh();
    });
  };

  const active  = policies.filter((p) => p.isActive);
  const expired = policies.filter((p) => !p.isActive);

  return (
    <>
      <SectionCard
        title="Insurance"
        count={policies.length || undefined}
        action={
          canEdit ? (
            <Button variant="ghost" size="sm" onClick={openAdd}>
              <Plus className="size-4" /> Add policy
            </Button>
          ) : undefined
        }
      >
        {policies.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center md:px-5">
            <ShieldOff className="size-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No insurance on file</p>
            {canEdit && (
              <Button variant="outline" size="sm" onClick={openAdd} className="mt-1">
                <Plus /> Add policy
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y">
            {[...active, ...expired].map((pol) => (
              <li key={pol.id} className="px-4 py-3 md:px-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {/* Insurer name + status */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Shield className={`size-3.5 shrink-0 ${pol.isActive ? "text-success" : "text-muted-foreground"}`} strokeWidth={2} />
                      <span className="text-sm font-semibold leading-snug">
                        {INSURER_LABEL[pol.insurer] ?? pol.insurer}
                      </span>
                      <Pill tone={pol.isActive ? POLICY_TONE[pol.policyType] : "neutral"} dot>
                        {POLICY_TYPE_LABEL[pol.policyType]}
                      </Pill>
                      {!pol.isActive && (
                        <Pill tone="danger">Expired</Pill>
                      )}
                    </div>

                    {/* Policy number */}
                    <p className="num mt-1 text-sm text-muted-foreground">
                      {pol.policyNumber}
                      {pol.memberIdNo ? <span className="ml-2 text-subtle-foreground">· ID {pol.memberIdNo}</span> : null}
                    </p>

                    {/* Holder (if differs from patient) */}
                    {pol.policyHolderName.trim().toLowerCase() !== patientName.trim().toLowerCase() && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Holder: {pol.policyHolderName}
                      </p>
                    )}

                    {/* Validity + sum insured */}
                    <div className="num mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>
                        {pol.validFrom.slice(0, 7).replace("-", "/")} – {pol.validTo.slice(0, 7).replace("-", "/")}
                      </span>
                      <span className="font-semibold text-foreground">{fmt(pol.sumInsured)}</span>
                      {pol.copayPct ? <span>Co-pay {pol.copayPct}%</span> : null}
                      {pol.roomRentLimit ? <span>Room ₹{pol.roomRentLimit}/day</span> : null}
                    </div>

                    {/* TPA */}
                    {pol.tpa && pol.tpa !== "DIRECT" && (
                      <p className="mt-0.5 text-xs text-subtle-foreground">
                        TPA: {TPA_LABEL[pol.tpa] ?? pol.tpa}
                      </p>
                    )}

                    {/* Notes */}
                    {pol.notes && (
                      <p className="mt-1 text-xs italic text-muted-foreground">{pol.notes}</p>
                    )}
                  </div>

                  {/* Edit / delete */}
                  {canEdit && (
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => openEdit(pol)} aria-label="Edit policy">
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => remove(pol.id)}
                        disabled={deletePending}
                        aria-label="Remove policy"
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <InsurancePolicyDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        patientId={patientId}
        patientName={patientName}
        editing={editing}
      />
    </>
  );
}
