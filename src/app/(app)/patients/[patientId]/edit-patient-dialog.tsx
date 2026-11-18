"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { updatePatient } from "@/features/patients/actions";
import { updateSchema } from "@/features/patients/schema";
import type { PatientProfile } from "@/features/patients/queries";

const SEX = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "OTHER", label: "Other" },
];
const LANG = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
];

type P = PatientProfile["patient"];

export function EditPatientDialog({ open, onOpenChange, patient }: { open: boolean; onOpenChange: (o: boolean) => void; patient: P }) {
  const router = useRouter();
  const init = () => ({
    name: patient.name,
    sex: patient.sex,
    mobile: patient.mobile,
    altMobile: patient.altMobile ?? "",
    address: patient.address ?? "",
    city: patient.city ?? "",
    pincode: patient.pincode ?? "",
    preferredLanguage: patient.preferredLanguage,
    ageMode: (patient.dobIsEstimated ? "age" : "dob") as "age" | "dob",
    ageYears: patient.age !== null ? String(patient.age) : "",
    dob: patient.dob ?? "",
    ageChanged: false,
  });
  const [f, setF] = useState(init);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = <K extends keyof ReturnType<typeof init>>(k: K, v: ReturnType<typeof init>[K]) => setF((p) => ({ ...p, [k]: v }));

  const save = () => {
    const input = { ...f, ageYears: f.ageYears === "" ? undefined : Number(f.ageYears) };
    const parsed = updateSchema.safeParse(input);
    if (!parsed.success) {
      const e: Record<string, string> = {};
      for (const i of parsed.error.issues) e[String(i.path[0])] ??= i.message;
      return setErrors(e);
    }
    start(async () => {
      const res = await updatePatient(patient.id, input);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Details updated");
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (o) {
          setF(init());
          setErrors({});
        }
      }}
      title="Edit details"
      description={`${patient.uhid} · changes are recorded in the audit log.`}
      footer={
        <Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Save changes
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="Full name" htmlFor="e-name" error={errors.name}>
          <Input id="e-name" value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Sex" error={errors.sex}>
          <ChipGroup options={SEX} value={f.sex} onChange={(v) => v && set("sex", v as P["sex"])} />
        </Field>
        <Field label={f.ageMode === "age" ? "Age (years)" : "Date of birth"} htmlFor="e-age" error={errors.ageYears || errors.dob}>
          <div className="flex gap-2">
            {f.ageMode === "age" ? (
              <Input id="e-age" inputMode="numeric" className="num w-28" value={f.ageYears}
                onChange={(e) => { set("ageYears", e.target.value.replace(/\D/g, "").slice(0, 3)); set("ageChanged", true); }} />
            ) : (
              <Input id="e-age" type="date" className="num w-48" value={f.dob} max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => { set("dob", e.target.value); set("ageChanged", true); }} />
            )}
            <Button type="button" variant="ghost" size="sm" className="h-10 coarse:h-11"
              onClick={() => { set("ageMode", f.ageMode === "age" ? "dob" : "age"); set("ageChanged", true); }}>
              {f.ageMode === "age" ? "Use date of birth" : "Use age"}
            </Button>
          </div>
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Mobile" htmlFor="e-mobile" error={errors.mobile}>
            <Input id="e-mobile" inputMode="numeric" maxLength={10} className="num" value={f.mobile}
              onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label="Alternate mobile" htmlFor="e-alt" optional error={errors.altMobile}>
            <Input id="e-alt" inputMode="numeric" maxLength={10} className="num" value={f.altMobile}
              onChange={(e) => set("altMobile", e.target.value.replace(/\D/g, ""))} />
          </Field>
        </div>
        <Field label="Address" htmlFor="e-address" optional>
          <Textarea id="e-address" rows={2} className="min-h-0" value={f.address} onChange={(e) => set("address", e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="City" htmlFor="e-city" optional>
            <Input id="e-city" value={f.city} onChange={(e) => set("city", e.target.value)} />
          </Field>
          <Field label="PIN code" htmlFor="e-pin" optional error={errors.pincode}>
            <Input id="e-pin" inputMode="numeric" maxLength={6} className="num" value={f.pincode}
              onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))} />
          </Field>
        </div>
        <Field label="Preferred language">
          <ChipGroup options={LANG} value={f.preferredLanguage} onChange={(v) => v && set("preferredLanguage", v as "en" | "hi")} />
        </Field>
      </div>
    </ResponsiveDialog>
  );
}
