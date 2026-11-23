"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormNotice } from "@/components/auth/auth-card";
import { requestPasswordReset, resendVerification, type FormState } from "@/features/auth/password-actions";
import { emailSchema } from "@/features/auth/password-schema";

/** "Send me a link" form: password reset (default) or a fresh email-confirmation link. */
export function EmailRequestForm({ kind = "reset", initialEmail = "" }: { kind?: "reset" | "verify"; initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [state, setState] = useState<FormState>({ ok: false });
  const [pending, start] = useTransition();
  const fe = state.fieldErrors ?? {};

  const submit = () =>
    start(async () => {
      const v = emailSchema.safeParse({ email });
      if (!v.success) return setState({ ok: false, fieldErrors: { email: v.error.issues[0].message } });
      setState(kind === "reset" ? await requestPasswordReset({ email }) : await resendVerification({ email }));
    });

  if (state.ok && state.message) {
    return (
      <div className="grid gap-5 text-center">
        <MailCheck className="mx-auto size-12 text-brand" aria-hidden />
        <p role="status">{state.message}</p>
        <p className="text-sm text-muted-foreground">Didn’t get it after a few minutes? Check spam, or try again.</p>
        <Button asChild size="lg" variant="outline">
          <Link href="/login">Back to sign in</Link>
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
      className="grid gap-4"
    >
      <div className="grid gap-2">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="name@clinic.in"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!fe.email}
          aria-describedby={fe.email ? "email-error" : undefined}
          autoFocus
        />
        <FieldError id="email-error">{fe.email}</FieldError>
      </div>
      {state.error && <FormNotice tone="error">{state.error}</FormNotice>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {kind === "reset" ? "Send reset link" : "Send a new link"}
      </Button>
    </form>
  );
}
