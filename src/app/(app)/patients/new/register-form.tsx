"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, ChevronDown, Loader2, ShieldPlus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field, FormSection } from "@/components/patterns/field";
import { Pill, ageSex } from "@/components/patterns/misc";
import { cn } from "@/lib/utils";
import { registerSchema, type RegisterInput } from "@/features/patients/schema";
import { findByMobile, registerPatient, type FamilyMatch } from "@/features/patients/actions";
import { addToQueue } from "@/features/appointments/actions";
import { CONSENT_ITEMS, CONSENT_NOTICE } from "@/clinical/consent-notice";
import type { AbhaLinked } from "@/features/abha/actions";
import { AbhaCard, AbhaDialog } from "./abha-dialog";
import { useIntegrations } from "@/components/integrations";

type Doctor = { id: string; name: string };

const SEX = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "OTHER", label: "Other" },
];
const LANG = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
];
const KINDS = [
  { value: "WALK_IN", label: "Walk-in" },
  { value: "SCHEDULED", label: "Appointment" },
  { value: "FOLLOW_UP", label: "Follow-up" },
];
const QUICK_REASONS = ["Knee pain", "Back pain", "Neck pain", "Shoulder pain", "Injury / fall", "Fracture review", "Post-op review"];

type Form = {
  mobile: string;
  name: string;
  sex: "" | "MALE" | "FEMALE" | "OTHER";
  ageMode: "age" | "dob";
  ageYears: string;
  dob: string;
  altMobile: string;
  address: string;
  city: string;
  pincode: string;
  preferredLanguage: "en" | "hi";
  consentTreatment: boolean;
  consentDataProcessing: boolean;
  consentWhatsApp: boolean;
  consentAbdmSharing: boolean;
  addToQueue: boolean;
  doctorId: string;
  kind: string;
  reason: string;
};

type Done = { id: string; uhid: string; name: string; tokenNo: number | null };

export function RegisterForm({ doctors, defaultDoctorId, defaultCity }: { doctors: Doctor[]; defaultDoctorId: string; defaultCity: string }) {
  const live = useIntegrations();
  const router = useRouter();
  const blank: Form = {
    mobile: "", name: "", sex: "", ageMode: "age", ageYears: "", dob: "", altMobile: "", address: "", city: defaultCity,
    pincode: "", preferredLanguage: "en", consentTreatment: false, consentDataProcessing: false, consentWhatsApp: true,
    consentAbdmSharing: false, addToQueue: true, doctorId: defaultDoctorId, kind: "WALK_IN", reason: "",
  };
  const [f, setF] = useState<Form>(blank);
  const [abha, setAbha] = useState<AbhaLinked | null>(null);
  const [abhaOpen, setAbhaOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // The notice follows the patient’s language unless staff switch it.
  const [noticeOverride, setNoticeLang] = useState<"en" | "hi" | null>(null);
  const noticeLang = noticeOverride ?? f.preferredLanguage;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [family, setFamily] = useState<FamilyMatch[]>([]);
  const [done, setDone] = useState<Done | null>(null);
  const [saving, startSave] = useTransition();
  const [, startLookup] = useTransition();
  const mobileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: "" }));
  };

  // Family members on the same mobile
  useEffect(() => {
    if (f.mobile.length !== 10) return;
    startLookup(async () => setFamily(await findByMobile(f.mobile)));
  }, [f.mobile]);

  const yearOfBirth = useMemo(() => {
    if (f.ageMode === "dob" && f.dob) return Number(f.dob.slice(0, 4));
    if (f.ageMode === "age" && f.ageYears) return new Date().getFullYear() - Number(f.ageYears);
    return null;
  }, [f.ageMode, f.ageYears, f.dob]);

  const payload = (): RegisterInput => ({
    mobile: f.mobile,
    name: f.name,
    sex: (f.sex || undefined) as RegisterInput["sex"],
    ageMode: f.ageMode,
    ageYears: f.ageMode === "age" && f.ageYears !== "" ? Number(f.ageYears) : undefined,
    dob: f.ageMode === "dob" ? f.dob : undefined,
    altMobile: f.altMobile,
    address: f.address,
    city: f.city,
    pincode: f.pincode,
    preferredLanguage: f.preferredLanguage,
    abha: abha ? { abhaNumber: abha.abhaNumber, abhaAddress: abha.abhaAddress, linkToken: abha.linkToken } : null,
    consentTreatment: f.consentTreatment as true,
    consentDataProcessing: f.consentDataProcessing as true,
    consentWhatsApp: f.consentWhatsApp,
    consentAbdmSharing: !!abha && f.consentAbdmSharing,
    queue: f.addToQueue ? { doctorId: f.doctorId, kind: f.kind as "WALK_IN", reason: f.reason } : null,
  });

  const submit = () => {
    const input = payload();
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      const first = document.querySelector<HTMLElement>(`[data-field="${String(parsed.error.issues[0].path[0])}"]`);
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      first?.querySelector<HTMLElement>("input,button")?.focus({ preventScroll: true });
      return;
    }
    startSave(async () => {
      const res = await registerPatient(input);
      if (!res.ok) {
        if (res.fieldErrors) setErrors(Object.fromEntries(Object.entries(res.fieldErrors).map(([k, v]) => [k.split(".")[0], v])));
        toast.error(res.error);
        return;
      }
      setDone(res.data);
      window.scrollTo({ top: 0, behavior: "smooth" });
      router.refresh();
    });
  };

  if (done) {
    return (
      <Success
        done={done}
        onAnother={() => {
          setDone(null);
          setF(blank);
          setAbha(null);
          setFamily([]);
          setErrors({});
          setTimeout(() => mobileRef.current?.focus(), 50);
        }}
      />
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid grid-cols-1 gap-4 md:gap-5"
      noValidate
    >
      <FormSection title="Patient">
        <div data-field="mobile">
          <Field label="Mobile number" htmlFor="mobile" error={errors.mobile} hint="Used to find the patient next time and for WhatsApp.">
            <div className="flex">
              <span className="flex items-center rounded-l-[10px] border border-r-0 border-input bg-muted px-3 text-muted-foreground">+91</span>
              <Input
                ref={mobileRef}
                id="mobile"
                inputMode="numeric"
                autoComplete="off"
                maxLength={10}
                value={f.mobile}
                onChange={(e) => {
                  set("mobile", e.target.value.replace(/\D/g, "").slice(0, 10));
                  if (e.target.value.replace(/\D/g, "").length < 10) setFamily([]);
                }}
                className="num rounded-l-none"
                aria-invalid={!!errors.mobile}
                autoFocus
              />
            </div>
          </Field>
          {family.length > 0 && <FamilyMatches matches={family} doctorId={f.doctorId} />}
        </div>

        <div data-field="name">
          <Field label="Full name" htmlFor="name" error={errors.name}>
            <Input
              id="name"
              value={f.name}
              onChange={(e) => set("name", e.target.value)}
              autoComplete="off"
              autoCapitalize="words"
              aria-invalid={!!errors.name}
            />
          </Field>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div data-field="sex">
            <Field label="Sex" error={errors.sex}>
              <ChipGroup options={SEX} value={f.sex} onChange={(v) => set("sex", (v ?? "") as Form["sex"])} aria-label="Sex" />
            </Field>
          </div>
          <div data-field={f.ageMode === "age" ? "ageYears" : "dob"}>
            <Field
              label={f.ageMode === "age" ? "Age" : "Date of birth"}
              htmlFor="age"
              error={errors.ageYears || errors.dob}
            >
              <div className="flex gap-2">
                {f.ageMode === "age" ? (
                  <div className="relative w-32">
                    <Input
                      id="age"
                      inputMode="numeric"
                      maxLength={3}
                      value={f.ageYears}
                      onChange={(e) => set("ageYears", e.target.value.replace(/\D/g, "").slice(0, 3))}
                      className="num pr-14"
                      aria-invalid={!!errors.ageYears}
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">years</span>
                  </div>
                ) : (
                  <Input
                    id="age"
                    type="date"
                    value={f.dob}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => set("dob", e.target.value)}
                    className="num w-48"
                    aria-invalid={!!errors.dob}
                  />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-10 coarse:h-11"
                  onClick={() => set("ageMode", f.ageMode === "age" ? "dob" : "age")}
                >
                  {f.ageMode === "age" ? "Use date of birth" : "Use age"}
                </Button>
              </div>
            </Field>
          </div>
        </div>

        <Field label="Preferred language" hint="Used for consent forms and WhatsApp messages.">
          <ChipGroup options={LANG} value={f.preferredLanguage} onChange={(v) => v && set("preferredLanguage", v as "en" | "hi")} />
        </Field>

        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          className="-mx-1 flex min-h-11 w-fit items-center gap-1 rounded-md px-1 text-sm font-medium text-brand"
          aria-expanded={moreOpen}
        >
          <ChevronDown className={cn("size-4 transition-transform", !moreOpen && "-rotate-90")} />
          Address and alternate number
        </button>
        {moreOpen && (
          <div className="grid gap-5 md:grid-cols-2">
            <div data-field="altMobile">
              <Field label="Alternate mobile" htmlFor="altMobile" optional error={errors.altMobile}>
                <Input id="altMobile" inputMode="numeric" maxLength={10} value={f.altMobile}
                  onChange={(e) => set("altMobile", e.target.value.replace(/\D/g, ""))} className="num" />
              </Field>
            </div>
            <div data-field="pincode">
              <Field label="PIN code" htmlFor="pincode" optional error={errors.pincode}>
                <Input id="pincode" inputMode="numeric" maxLength={6} value={f.pincode}
                  onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))} className="num" />
              </Field>
            </div>
            <Field label="Address" htmlFor="address" optional className="md:col-span-2">
              <Textarea id="address" rows={2} value={f.address} onChange={(e) => set("address", e.target.value)} className="min-h-0" />
            </Field>
            <Field label="City" htmlFor="city" optional>
              <Input id="city" value={f.city} onChange={(e) => set("city", e.target.value)} />
            </Field>
          </div>
        )}
      </FormSection>

      {live.abdm && (
      <FormSection
        title="ABHA"
        description="Optional. Links the patient’s records to their national health ID."
        aside={abha ? <Pill tone="success">Linked</Pill> : undefined}
      >
        {abha ? (
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1"><AbhaCard profile={abha} /></div>
            <Button type="button" variant="ghost" size="icon" aria-label="Remove ABHA" onClick={() => { setAbha(null); set("consentAbdmSharing", false); }}>
              <X />
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outline" className="w-full md:w-fit" onClick={() => setAbhaOpen(true)}>
            <ShieldPlus /> Verify or create ABHA
          </Button>
        )}
      </FormSection>
      )}

      <ConsentSection
        f={f}
        set={set}
        errors={errors}
        hasAbha={!!abha}
        lang={noticeLang}
        setLang={setNoticeLang}
      />

      <FormSection title="Today’s visit">
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="block font-medium">Add to today’s queue</span>
            <span className="block text-sm text-muted-foreground">Gives the next token for the chosen doctor.</span>
          </span>
          <Switch checked={f.addToQueue} onCheckedChange={(c) => set("addToQueue", c)} aria-label="Add to today’s queue" />
        </label>
        {f.addToQueue && (
          <>
            <Field label="Doctor">
              <ChipGroup options={doctors.map((d) => ({ value: d.id, label: d.name }))} value={f.doctorId} onChange={(v) => v && set("doctorId", v)} />
            </Field>
            <Field label="Visit type">
              <ChipGroup options={KINDS} value={f.kind} onChange={(v) => v && set("kind", v)} />
            </Field>
            <Field label="Reason for visit" optional>
              <ChipGroup options={QUICK_REASONS} value={f.reason} onChange={(v) => set("reason", v ?? "")} size="sm" />
            </Field>
          </>
        )}
      </FormSection>

      {/* Sticky action bar: above the tab bar on phones, bottom of the viewport elsewhere */}
      <div className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-20 -mx-[var(--gutter)] border-t bg-background/90 px-gutter py-3 backdrop-blur md:bottom-0 md:mx-0 md:rounded-xl md:border md:px-4">
        <div className="flex items-center gap-3">
          <p className="hidden flex-1 text-sm text-muted-foreground md:block">
            {f.consentTreatment && f.consentDataProcessing ? "Ready to register." : "Consent is required before registering."}
          </p>
          <Button type="submit" size="lg" className="w-full md:w-auto" disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {f.addToQueue ? "Register & give token" : "Register patient"}
          </Button>
        </div>
      </div>

      <AbhaDialog
        open={abhaOpen}
        onOpenChange={setAbhaOpen}
        demographics={{ name: f.name, sex: f.sex, yearOfBirth, mobile: f.mobile }}
        onLinked={(l) => {
          setAbha(l);
          set("consentAbdmSharing", true);
          toast.success("ABHA verified. It links when you register.");
        }}
      />
    </form>
  );
}

function FamilyMatches({ matches, doctorId }: { matches: FamilyMatch[]; doctorId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="mt-3 rounded-[10px] border border-brand/30 bg-brand-subtle/60 p-3">
      <div className="flex items-center gap-2 text-sm font-medium text-brand">
        <Users className="size-4" /> Already registered on this number
      </div>
      <ul className="mt-2 grid gap-1">
        {matches.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-md bg-card px-3 py-2">
            <span className="font-medium">{m.name}</span>
            <span className="num text-sm text-muted-foreground">{ageSex(m.age, m.sex)} · {m.uhid}</span>
            <span className="ml-auto flex gap-1">
              <Button asChild size="sm" variant="ghost"><Link href={`/patients/${m.id}`}>Open</Link></Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await addToQueue({ patientId: m.id, doctorId });
                    if (!res.ok) return void toast.error(res.error);
                    toast.success(`Token ${res.data.tokenNo} · ${m.name}`);
                    router.push("/today");
                  })
                }
              >
                Give token
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-muted-foreground">Registering a family member on the same number? Continue below.</p>
    </div>
  );
}

function ConsentSection({
  f, set, errors, hasAbha, lang, setLang,
}: {
  f: Form;
  set: <K extends keyof Form>(k: K, v: Form[K]) => void;
  errors: Record<string, string>;
  hasAbha: boolean;
  lang: "en" | "hi";
  setLang: (l: "en" | "hi") => void;
}) {
  const [full, setFull] = useState(false);
  const notice = CONSENT_NOTICE[lang];
  const required = CONSENT_ITEMS.filter((c) => c.required);
  return (
    <FormSection
      title="Consent"
      description="Read this to the patient or let them read it. Required under the DPDP Act."
      aside={
        <ChipGroup options={LANG} value={lang} onChange={(v) => v && setLang(v as "en" | "hi")} size="sm" aria-label="Notice language" />
      }
    >
      <div className="rounded-[10px] bg-muted/50 p-4" lang={lang}>
        <p className="font-medium">{notice.title}</p>
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-[0.9375rem] text-muted-foreground">
          {(full ? notice.points : notice.points.slice(0, 2)).map((p) => <li key={p}>{p}</li>)}
        </ul>
        <button type="button" onClick={() => setFull((v) => !v)} className="mt-2 min-h-11 text-sm font-medium text-brand">
          {full ? "Show less" : lang === "hi" ? "पूरी सूचना पढ़ें" : "Read the full notice"}
        </button>
      </div>
      <div className="grid gap-1">
        {CONSENT_ITEMS.filter((c) => !c.needsAbha || hasAbha).map((c) => (
          <label
            key={c.key}
            data-field={c.key}
            className={cn(
              "flex min-h-12 cursor-pointer items-start gap-3 rounded-[10px] px-2 py-2.5 hover:bg-muted/50",
              errors[c.key] && "bg-danger-subtle/60",
            )}
          >
            <Checkbox
              checked={f[c.key]}
              onCheckedChange={(v) => set(c.key, v === true)}
              className="mt-0.5 size-5"
              aria-invalid={!!errors[c.key]}
              aria-labelledby={`${c.key}-label`}
            />
            <span className="flex-1">
              <span id={`${c.key}-label`} className="block" lang={lang}>{lang === "hi" ? c.hi : c.en}</span>
              <span className={cn("text-sm", c.required ? "text-subtle-foreground" : "text-subtle-foreground")}>
                {c.required ? "Required" : "Optional · can be withdrawn any time"}
              </span>
              {errors[c.key] && <span className="block text-sm text-danger">{errors[c.key]}</span>}
            </span>
          </label>
        ))}
      </div>
      {!(f.consentTreatment && f.consentDataProcessing) && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => required.forEach((c) => set(c.key, true))}
        >
          Patient agrees to required consents
        </Button>
      )}
    </FormSection>
  );
}

function Success({ done, onAnother }: { done: Done; onAnother: () => void }) {
  return (
    <div className="rounded-xl border bg-card p-6 text-center md:p-10">
      <CheckCircle2 className="mx-auto size-12 text-success" />
      <h2 className="mt-4 text-2xl font-semibold">{done.name} is registered</h2>
      <p className="num mt-1 text-muted-foreground">UHID {done.uhid}</p>
      {done.tokenNo !== null && (
        <div className="mx-auto mt-6 w-fit rounded-2xl bg-brand-subtle px-8 py-4 text-brand">
          <div className="eyebrow text-brand">Token</div>
          <div className="num text-display font-semibold leading-none">{done.tokenNo}</div>
        </div>
      )}
      <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
        <Button size="lg" onClick={onAnother}>Register another</Button>
        <Button asChild size="lg" variant="outline"><Link href={`/patients/${done.id}`}>Open profile</Link></Button>
        <Button asChild size="lg" variant="ghost"><Link href="/today">Back to Today</Link></Button>
      </div>
    </div>
  );
}
