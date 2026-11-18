"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, ShieldPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { CONSENT_ITEMS, CONSENT_NOTICE_VERSION } from "@/clinical/consent-notice";
import { updateConsent } from "@/features/patients/actions";
import { formatDay } from "@/lib/dates";
import type { PatientProfile } from "@/features/patients/queries";
import { useIntegrations } from "@/components/integrations";

type P = PatientProfile["patient"];

export function ConsentDialog({
  open, onOpenChange, patient, onLinkAbha,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patient: P;
  onLinkAbha: () => void;
}) {
  const live = useIntegrations();
  const router = useRouter();
  const [whatsApp, setWhatsApp] = useState(patient.consent.whatsApp);
  const [abdm, setAbdm] = useState(patient.consent.abdmSharing);
  const [pending, start] = useTransition();
  const lang = patient.preferredLanguage;
  const changed = whatsApp !== patient.consent.whatsApp || abdm !== patient.consent.abdmSharing;

  const save = () =>
    start(async () => {
      const res = await updateConsent(patient.id, { consentWhatsApp: whatsApp, consentAbdmSharing: abdm });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Consent updated and recorded");
      onOpenChange(false);
      router.refresh();
    });

  const label = (key: (typeof CONSENT_ITEMS)[number]["key"]) => {
    const c = CONSENT_ITEMS.find((x) => x.key === key)!;
    return lang === "hi" ? c.hi : c.en;
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (o) {
          setWhatsApp(patient.consent.whatsApp);
          setAbdm(patient.consent.abdmSharing);
        }
      }}
      title="Consent & privacy"
      description={
        patient.consent.capturedAt
          ? `Last recorded ${formatDay(new Date(patient.consent.capturedAt))}${patient.consent.capturedBy ? ` by ${patient.consent.capturedBy}` : ""} · notice ${patient.consent.version ?? "—"}`
          : "No consent on record"
      }
      footer={
        <Button size="lg" className="w-full md:w-auto" onClick={save} disabled={!changed || pending}>
          {pending && <Loader2 className="animate-spin" />} Save consent
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <div className="grid gap-1 rounded-[10px] border p-3">
          <p className="eyebrow">Required for care</p>
          {(["consentTreatment", "consentDataProcessing"] as const).map((k) => {
            const given = patient.consent[k === "consentTreatment" ? "treatment" : "dataProcessing"];
            return (
              <div key={k} className="flex min-h-11 items-center justify-between gap-3">
                <span lang={lang}>{label(k)}</span>
                <span className={given ? "text-sm font-medium text-success" : "text-sm font-medium text-danger"}>
                  {given ? "Given" : "Missing"}
                </span>
              </div>
            );
          })}
        </div>

        <div className="grid gap-1">
          <p className="eyebrow">Optional · can be withdrawn any time</p>
          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3">
            <span id="c-wa" lang={lang}>{label("consentWhatsApp")}</span>
            <Switch checked={whatsApp} onCheckedChange={setWhatsApp} aria-labelledby="c-wa" />
          </label>
          {patient.abhaNumber ? (
            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3">
              <span id="c-abdm" lang={lang}>{label("consentAbdmSharing")}</span>
              <Switch checked={abdm} onCheckedChange={setAbdm} aria-labelledby="c-abdm" />
            </label>
          ) : live.abdm ? (
            <Button type="button" variant="outline" size="sm" className="w-fit" onClick={onLinkAbha}>
              <ShieldPlus /> Link ABHA to enable ABDM sharing
            </Button>
          ) : null}
        </div>

        <div className="rounded-[10px] bg-muted/50 p-3 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Requests to correct or erase data</p>
          <p className="mt-1">
            Use <span className="font-medium">Edit details</span> to correct demographics. Clinical records are kept for at least 3 years under
            medical regulations, so erasure requests go to the clinic’s grievance officer. Saving here records the current notice
            version ({CONSENT_NOTICE_VERSION}).
          </p>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
