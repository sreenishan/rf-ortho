"use client";

import { useState, useTransition } from "react";
import { BadgeCheck, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import {
  abhaChooseAddress, abhaFinishCreate, abhaFinishVerify, abhaStartCreate, abhaStartVerify, type AbhaLinked,
} from "@/features/abha/actions";
import type { AbhaProfile } from "@/adapters/abdm/abha";

type Demographics = { name: string; sex: "MALE" | "FEMALE" | "OTHER" | ""; yearOfBirth: number | null; mobile: string };

type Step =
  | { name: "start" }
  | { name: "otp"; txnId: string; sentTo: string; devHint?: string }
  | { name: "address"; profile: AbhaProfile; suggestions: string[] }
  | { name: "done"; linked: AbhaLinked };

const fmtAadhaar = (v: string) => v.replace(/\D/g, "").slice(0, 12).replace(/(\d{4})(?=\d)/g, "$1 ");
const fmtAbha = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 14);
  return [d.slice(0, 2), d.slice(2, 6), d.slice(6, 10), d.slice(10, 14)].filter(Boolean).join("-");
};

export function AbhaDialog({
  open,
  onOpenChange,
  demographics,
  onLinked,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  demographics: Demographics;
  onLinked: (l: AbhaLinked) => void;
}) {
  const [mode, setMode] = useState<"verify" | "create">("verify");
  const [step, setStep] = useState<Step>({ name: "start" });
  const [identifier, setIdentifier] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [aadhaarConsent, setAadhaarConsent] = useState(false);
  const [otp, setOtp] = useState("");
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const reset = () => {
    setStep({ name: "start" });
    setOtp("");
    setError(undefined);
    setAadhaar(""); // never keep Aadhaar around longer than needed
    setAadhaarConsent(false);
    setAddress(null);
  };

  const sendOtp = () =>
    start(async () => {
      setError(undefined);
      const res = mode === "verify"
        ? await abhaStartVerify(identifier.includes("@") ? identifier : identifier.replace(/\D/g, ""))
        : await abhaStartCreate(aadhaar, aadhaarConsent);
      if (!res.ok) return setError(res.error);
      setAadhaar("");
      setStep({ name: "otp", ...res.data });
    });

  const verifyOtp = () =>
    start(async () => {
      if (step.name !== "otp") return;
      setError(undefined);
      if (mode === "verify") {
        const res = await abhaFinishVerify(step.txnId, otp);
        if (!res.ok) return setError(res.error);
        setStep({ name: "done", linked: res.data });
      } else {
        if (!demographics.sex) return setError("Select the patient’s sex on the form first");
        const res = await abhaFinishCreate(step.txnId, otp, { ...demographics, sex: demographics.sex });
        if (!res.ok) return setError(res.error);
        setAddress(res.data.addressSuggestions[0] ?? null);
        setStep({ name: "address", profile: res.data.profile, suggestions: res.data.addressSuggestions });
      }
    });

  const chooseAddress = () =>
    start(async () => {
      if (step.name !== "address") return;
      const res = await abhaChooseAddress(step.profile.abhaNumber, address, step.profile);
      if (!res.ok) return setError(res.error);
      setStep({ name: "done", linked: res.data });
    });

  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) reset();
  };

  const footer =
    step.name === "start" ? (
      <Button
        size="lg"
        className="w-full md:w-auto"
        disabled={pending || (mode === "verify" ? identifier.length < 6 : aadhaar.replace(/\D/g, "").length !== 12 || !aadhaarConsent)}
        onClick={sendOtp}
      >
        {pending && <Loader2 className="animate-spin" />} Send OTP
      </Button>
    ) : step.name === "otp" ? (
      <Button size="lg" className="w-full md:w-auto" disabled={pending || otp.length !== 6} onClick={verifyOtp}>
        {pending && <Loader2 className="animate-spin" />} Verify OTP
      </Button>
    ) : step.name === "address" ? (
      <Button size="lg" className="w-full md:w-auto" disabled={pending} onClick={chooseAddress}>
        {pending && <Loader2 className="animate-spin" />} {address ? "Create ABHA address" : "Continue without address"}
      </Button>
    ) : (
      <Button
        size="lg"
        className="w-full md:w-auto"
        onClick={() => {
          onLinked(step.linked);
          close(false);
        }}
      >
        <BadgeCheck /> Link to this patient
      </Button>
    );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={close}
      title="Link ABHA"
      description="Ayushman Bharat Health Account (ABDM). Patients can share records across hospitals with it."
      footer={footer}
    >
      <div className="grid grid-cols-1 gap-5">
        {step.name === "start" && (
          <>
            <ToggleGroup
              type="single"
              variant="outline"
              value={mode}
              onValueChange={(v) => {
                if (!v) return;
                setMode(v as "verify" | "create");
                setError(undefined);
              }}
              className="w-full"
              aria-label="ABHA option"
            >
              <ToggleGroupItem value="verify" className="h-11 flex-1">Patient has ABHA</ToggleGroupItem>
              <ToggleGroupItem value="create" className="h-11 flex-1">Create new ABHA</ToggleGroupItem>
            </ToggleGroup>

            {mode === "verify" ? (
              <Field label="ABHA number or ABHA address" htmlFor="abha-id" hint="An OTP goes to the mobile linked with the ABHA.">
                <Input
                  id="abha-id"
                  value={identifier}
                  onChange={(e) => {
                    const v = e.target.value;
                    setIdentifier(/[a-z@._]/i.test(v) ? v.trim().toLowerCase() : fmtAbha(v));
                  }}
                  placeholder="91-1234-5678-9012 or name@abdm"
                  autoComplete="off"
                  className="num"
                  autoFocus
                />
              </Field>
            ) : (
              <>
                <Field
                  label="Patient’s Aadhaar number"
                  htmlFor="aadhaar"
                  hint="Used only to send the OTP. It is never stored by the clinic."
                >
                  <Input
                    id="aadhaar"
                    inputMode="numeric"
                    value={fmtAadhaar(aadhaar)}
                    onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, "").slice(0, 12))}
                    placeholder="XXXX XXXX XXXX"
                    autoComplete="off"
                    className="num tracking-wider"
                    autoFocus
                  />
                </Field>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-surface-sunken p-3 text-sm">
                  <Checkbox checked={aadhaarConsent} onCheckedChange={(c) => setAadhaarConsent(c === true)} className="mt-0.5 size-5" aria-labelledby="aadhaar-consent" />
                  <span id="aadhaar-consent">
                    The patient agrees to use their Aadhaar for ABHA creation through ABDM (eKYC), and the OTP will go to
                    their Aadhaar-linked mobile.
                  </span>
                </label>
              </>
            )}
          </>
        )}

        {step.name === "otp" && (
          <Field
            label="OTP"
            htmlFor="abha-otp"
            hint={
              <>
                Sent to {step.sentTo}.
                {step.devHint && <> Mock sandbox OTP: <span className="num font-semibold text-foreground">{step.devHint}</span></>}
              </>
            }
          >
            <Input
              id="abha-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className="num h-14! text-center text-2xl font-semibold tracking-[0.5em]"
              autoFocus
            />
          </Field>
        )}

        {step.name === "address" && (
          <>
            <AbhaCard profile={step.profile} />
            <Field label="Choose an ABHA address" hint="Like an email ID for health records. Patients can use it to log in to ABHA apps.">
              <ChipGroup options={step.suggestions} value={address} onChange={setAddress} aria-label="ABHA address" />
            </Field>
          </>
        )}

        {step.name === "done" && (
          <>
            <AbhaCard profile={step.linked} />
            {mode === "verify" && demographics.name && (
              <div className="flex items-start gap-2 rounded-lg bg-warning-subtle p-3 text-sm text-warning">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <span>Check that the ABHA belongs to {demographics.name} before linking.</span>
              </div>
            )}
          </>
        )}

        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      </div>
    </ResponsiveDialog>
  );
}

export function AbhaCard({ profile }: { profile: Pick<AbhaProfile, "abhaNumber" | "abhaAddress" | "name" | "mobileMasked"> }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-success/30 bg-success-subtle p-4">
      <ShieldCheck className="size-6 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0">
        <div className="num font-semibold">{profile.abhaNumber}</div>
        <div className="text-sm break-words text-muted-foreground">
          {profile.abhaAddress ?? "No ABHA address"} · {profile.name}
          {profile.mobileMasked && ` · ${profile.mobileMasked}`}
        </div>
      </div>
    </div>
  );
}
