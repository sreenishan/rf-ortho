"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordStrength } from "@/components/auth/password-strength";
import { FieldError, FormNotice } from "@/components/auth/auth-card";
import { registerDoctor, type FormState } from "@/features/auth/password-actions";
import { doctorSignUpSchema, USERNAME_HELP } from "@/features/auth/password-schema";
import { MEDICAL_COUNCILS, QUALIFICATIONS, SPECIALIZATIONS } from "@/features/auth/doctor-options";
import { passwordProblems } from "@/lib/auth/password-rules";
import { cn } from "@/lib/utils";

const EMPTY = {
  name: "", username: "", email: "", mobile: "", password: "", confirm: "",
  registrationNo: "", medicalCouncil: "", specialization: "", experienceYears: "", clinicName: "", city: "",
};
type Key = keyof typeof EMPTY;

const selectClass =
  "h-10 coarse:h-11 w-full rounded-md border border-input bg-card px-3 text-base fine:text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30";

export function DoctorRegistrationForm() {
  const router = useRouter();
  const [f, setF] = useState(EMPTY);
  const [quals, setQuals] = useState<string[]>([]);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [state, setState] = useState<FormState>({ ok: false });
  const [pending, start] = useTransition();
  const fe = state.fieldErrors ?? {};
  const set = (k: Key) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const aria = (k: string, help?: string) => ({
    "aria-invalid": !!fe[k],
    "aria-describedby": [fe[k] ? `${k}-error` : "", help ?? ""].filter(Boolean).join(" ") || undefined,
  });

  // After a successful registration, go to sign-in on our own after a short pause.
  useEffect(() => {
    if (!state.ok) return;
    const t = setTimeout(() => router.push("/login?registered=1"), 8000);
    return () => clearTimeout(t);
  }, [state.ok, router]);

  const submit = () =>
    start(async () => {
      const input = { ...f, qualifications: quals, acceptTerms, acceptPrivacy };
      const v = doctorSignUpSchema.safeParse(input);
      const fieldErrors: Record<string, string> = {};
      if (!v.success) for (const i of v.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
      const weak = passwordProblems(f.password, [f.name, f.username, f.email, f.mobile])[0];
      if (weak) fieldErrors.password ??= weak;
      if (Object.keys(fieldErrors).length) {
        setState({ ok: false, fieldErrors });
        // Move focus to the first field that needs attention.
        requestAnimationFrame(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
        return;
      }
      const res = await registerDoctor(input);
      setState(res);
      if (!res.ok) requestAnimationFrame(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
    });

  if (state.ok && state.message) {
    return (
      <div className="grid gap-5 text-center">
        <MailCheck className="mx-auto size-12 text-brand" aria-hidden />
        <div role="status">
          <p className="text-base font-semibold">{state.message}</p>
          <ol className="mx-auto mt-3 grid max-w-md gap-1 text-left text-sm text-muted-foreground">
            <li>1. Open the email sent to <span className="font-medium text-foreground">{f.email.trim().toLowerCase()}</span> and click “Confirm email” (valid for 24 hours).</li>
            <li>2. Our team verifies your medical registration.</li>
            <li>3. We email you when your account is approved. Then sign in as <span className="font-medium text-foreground">{f.username.trim().toLowerCase()}</span>.</li>
          </ol>
        </div>
        <Button asChild size="lg">
          <Link href="/login?registered=1">Go to sign in</Link>
        </Button>
        <p className="text-caption text-muted-foreground">Taking you to sign in shortly…</p>
      </div>
    );
  }

  const field = (k: Key, label: string, props: React.ComponentProps<typeof Input> = {}, help?: string) => (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={f[k]} onChange={set(k)} {...aria(k, help ? `${k}-help` : undefined)} {...props} />
      <FieldError id={`${k}-error`}>{fe[k]}</FieldError>
      {help && !fe[k] && (
        <p id={`${k}-help`} className="text-caption text-muted-foreground">
          {help}
        </p>
      )}
    </div>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid gap-6"
    >
      <fieldset className="grid gap-3.5 sm:grid-cols-2">
        <legend className="eyebrow mb-3">Personal information</legend>
        <div className="sm:col-span-2">{field("name", "Doctor full name", { autoComplete: "name", placeholder: "e.g. Dr. S. Kumar", autoFocus: true })}</div>
        {field("username", "Username", { autoComplete: "username", autoCapitalize: "none", spellCheck: false, placeholder: "e.g. dr.kumar" }, USERNAME_HELP)}
        {field("email", "Email address", { type: "email", inputMode: "email", autoComplete: "email", placeholder: "name@clinic.in" })}
        <div className="grid content-start gap-1.5">
          <Label htmlFor="mobile">Mobile number</Label>
          <div className="flex">
            <span className="flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">+91</span>
            <Input
              id="mobile"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98XXXXXXXX"
              maxLength={10}
              value={f.mobile}
              onChange={(e) => setF((p) => ({ ...p, mobile: e.target.value.replace(/\D/g, "") }))}
              className="num rounded-l-none"
              {...aria("mobile")}
            />
          </div>
          <FieldError id="mobile-error">{fe.mobile}</FieldError>
        </div>
        <div className="hidden sm:block" aria-hidden />
        <div className="grid content-start gap-1.5">
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" autoComplete="new-password" value={f.password} onChange={set("password")} {...aria("password", "password-help")} />
          <FieldError id="password-error">{fe.password}</FieldError>
        </div>
        <div className="grid content-start gap-1.5 max-sm:order-last max-sm:mt-1">
          <Label htmlFor="confirm">Confirm password</Label>
          <PasswordInput id="confirm" autoComplete="new-password" value={f.confirm} onChange={set("confirm")} {...aria("confirm")} />
          <FieldError id="confirm-error">{fe.confirm}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <PasswordStrength id="password-help" password={f.password} context={[f.name, f.username, f.email, f.mobile]} />
        </div>
      </fieldset>

      <fieldset className="grid gap-3.5 sm:grid-cols-2">
        <legend className="eyebrow mb-3">Professional information</legend>
        {field("registrationNo", "Medical registration number", { autoComplete: "off", placeholder: "e.g. 123456" })}
        <div className="grid content-start gap-1.5">
          <Label htmlFor="medicalCouncil">Medical council / registration authority</Label>
          <select id="medicalCouncil" className={selectClass} value={f.medicalCouncil} onChange={set("medicalCouncil")} {...aria("medicalCouncil")}>
            <option value="">Choose…</option>
            {MEDICAL_COUNCILS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <FieldError id="medicalCouncil-error">{fe.medicalCouncil}</FieldError>
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <span id="quals-label" className="text-sm font-medium">Qualifications</span>
          <div role="group" aria-labelledby="quals-label" aria-describedby={fe.qualifications ? "qualifications-error" : undefined} className="flex flex-wrap gap-2">
            {QUALIFICATIONS.map((q) => {
              const on = quals.includes(q);
              return (
                <button
                  key={q}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setQuals((p) => (on ? p.filter((x) => x !== q) : [...p, q]))}
                  className={cn(
                    "min-h-11 rounded-full border px-3.5 text-sm transition-colors coarse:min-h-11 sm:min-h-9",
                    on ? "border-brand bg-brand-subtle font-medium text-brand" : "border-input bg-card hover:border-border-strong hover:bg-muted",
                  )}
                >
                  {q}
                </button>
              );
            })}
          </div>
          <FieldError id="qualifications-error">{fe.qualifications}</FieldError>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="specialization">Specialization</Label>
          <select id="specialization" className={selectClass} value={f.specialization} onChange={set("specialization")} {...aria("specialization")}>
            <option value="">Choose…</option>
            {SPECIALIZATIONS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <FieldError id="specialization-error">{fe.specialization}</FieldError>
        </div>
        {field("experienceYears", "Years of experience", { inputMode: "numeric", maxLength: 2, placeholder: "e.g. 8" })}
        {field("clinicName", "Hospital / clinic name", { autoComplete: "organization", placeholder: "e.g. Sree Ortho Clinic" })}
        {field("city", "City", { autoComplete: "address-level2", placeholder: "e.g. Chennai" })}
      </fieldset>

      <div className="grid gap-1 border-t pt-5">
        <label className="flex cursor-pointer items-start gap-3 py-1 text-sm">
          <Checkbox className="mt-0.5" checked={acceptTerms} onCheckedChange={(v) => setAcceptTerms(v === true)} {...aria("acceptTerms")} aria-label="I accept the Terms and Conditions" />
          <span>
            I accept the{" "}
            <Link href="/terms" target="_blank" className="text-brand underline underline-offset-4">
              Terms and Conditions
            </Link>
          </span>
        </label>
        <FieldError id="acceptTerms-error">{fe.acceptTerms}</FieldError>
        <label className="flex cursor-pointer items-start gap-3 py-1 text-sm">
          <Checkbox className="mt-0.5" checked={acceptPrivacy} onCheckedChange={(v) => setAcceptPrivacy(v === true)} {...aria("acceptPrivacy")} aria-label="I accept the Privacy Policy" />
          <span>
            I accept the{" "}
            <Link href="/privacy" target="_blank" className="text-brand underline underline-offset-4">
              Privacy Policy
            </Link>
          </span>
        </label>
        <FieldError id="acceptPrivacy-error">{fe.acceptPrivacy}</FieldError>
      </div>

      {state.error && <FormNotice tone="error">{state.error}</FormNotice>}

      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Register as Orthopaedic Doctor
      </Button>
    </form>
  );
}
