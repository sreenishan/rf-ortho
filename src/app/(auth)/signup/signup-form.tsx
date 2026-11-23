"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordStrength } from "@/components/auth/password-strength";
import { FieldError, FormNotice } from "@/components/auth/auth-card";
import { signUp, type FormState } from "@/features/auth/password-actions";
import { signUpSchema } from "@/features/auth/password-schema";
import { passwordProblems } from "@/lib/auth/password-rules";

const EMPTY = { clinicName: "", name: "", email: "", mobile: "", password: "", confirm: "" };

export function SignUpForm() {
  const [f, setF] = useState(EMPTY);
  const [accept, setAccept] = useState(false);
  const [state, setState] = useState<FormState>({ ok: false });
  const [pending, start] = useTransition();
  const fe = state.fieldErrors ?? {};
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const invalid = (k: string) => ({ "aria-invalid": !!fe[k], "aria-describedby": fe[k] ? `${k}-error` : undefined });

  const submit = () =>
    start(async () => {
      const input = { ...f, accept };
      const v = signUpSchema.safeParse(input);
      const fieldErrors: Record<string, string> = {};
      if (!v.success) for (const i of v.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
      const weak = passwordProblems(f.password, [f.name, f.email, f.mobile])[0];
      if (weak) fieldErrors.password ??= weak;
      if (Object.keys(fieldErrors).length) return setState({ ok: false, fieldErrors });
      setState(await signUp(input));
    });

  if (state.ok && state.message) {
    return (
      <div className="grid gap-5 text-center">
        <MailCheck className="mx-auto size-12 text-brand" aria-hidden />
        <div role="status">
          <p className="font-medium">{state.message}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Open the email we sent to <span className="font-medium text-foreground">{f.email.trim().toLowerCase()}</span> and click
            “Confirm email”. The link expires in 24 hours. Check spam if it doesn’t arrive in a few minutes.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/login">Go to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid gap-3.5"
    >
      <div className="grid gap-1.5">
        <Label htmlFor="clinicName">Clinic name</Label>
        <Input id="clinicName" autoComplete="organization" placeholder="e.g. Sree Ortho Clinic" value={f.clinicName} onChange={set("clinicName")} {...invalid("clinicName")} autoFocus />
        <FieldError id="clinicName-error">{fe.clinicName}</FieldError>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="name">Full name</Label>
        <Input id="name" autoComplete="name" placeholder="e.g. Dr. S. Kumar" value={f.name} onChange={set("name")} {...invalid("name")} />
        <FieldError id="name-error">{fe.name}</FieldError>
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="grid content-start gap-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input id="email" type="email" inputMode="email" autoComplete="email" placeholder="name@clinic.in" value={f.email} onChange={set("email")} {...invalid("email")} />
          <FieldError id="email-error">{fe.email}</FieldError>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="mobile">Mobile number</Label>
          <div className="flex">
            <span className="flex items-center rounded-l-[10px] border border-r-0 border-input bg-muted px-3 text-muted-foreground">+91</span>
            <Input
              id="mobile"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98XXXXXXXX"
              maxLength={10}
              value={f.mobile}
              onChange={(e) => setF((p) => ({ ...p, mobile: e.target.value.replace(/\D/g, "") }))}
              className="num rounded-l-none"
              {...invalid("mobile")}
            />
          </div>
          <FieldError id="mobile-error">{fe.mobile}</FieldError>
        </div>
      </div>
      <div className="grid gap-x-3.5 gap-y-1.5 sm:grid-cols-2">
        <div className="grid content-start gap-1.5">
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" autoComplete="new-password" value={f.password} onChange={set("password")} aria-invalid={!!fe.password} aria-describedby={fe.password ? "password-error password-help" : "password-help"} />
          <FieldError id="password-error">{fe.password}</FieldError>
        </div>
        <div className="grid content-start gap-1.5 max-sm:order-last max-sm:mt-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <PasswordInput id="confirm" autoComplete="new-password" value={f.confirm} onChange={set("confirm")} {...invalid("confirm")} />
          <FieldError id="confirm-error">{fe.confirm}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <PasswordStrength id="password-help" password={f.password} context={[f.name, f.email, f.mobile]} />
        </div>
      </div>
      <div className="grid gap-1">
        <label className="flex cursor-pointer items-start gap-3 py-1 text-sm">
          <Checkbox className="mt-0.5" checked={accept} onCheckedChange={(v) => setAccept(v === true)} {...invalid("accept")} aria-label="I agree to the Terms of Service and Privacy Policy" />
          <span>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="text-brand underline underline-offset-4">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="text-brand underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        <FieldError id="accept-error">{fe.accept}</FieldError>
      </div>

      {state.error && <FormNotice tone="error">{state.error}</FormNotice>}

      <Button type="submit" size="lg" className="mt-1" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Create account
      </Button>
    </form>
  );
}
