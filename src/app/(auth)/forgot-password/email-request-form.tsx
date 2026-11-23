"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormNotice } from "@/components/auth/auth-card";
import { requestPasswordReset, resendVerification, type FormState } from "@/features/auth/password-actions";
import { forgotSchema, usernameOnlySchema } from "@/features/auth/password-schema";

/**
 * "Send me a link" form. Password reset asks for the username AND the registered email (both must match one account);
 * a fresh confirmation link needs only the username. Either way the reply is the same whether or not the account exists.
 */
export function EmailRequestForm({ kind = "reset" }: { kind?: "reset" | "verify" }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<FormState>({ ok: false });
  const [pending, start] = useTransition();
  const fe = state.fieldErrors ?? {};

  const submit = () =>
    start(async () => {
      const v = kind === "reset" ? forgotSchema.safeParse({ username, email }) : usernameOnlySchema.safeParse({ username });
      if (!v.success) {
        const fieldErrors: Record<string, string> = {};
        for (const i of v.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
        return setState({ ok: false, fieldErrors });
      }
      setState(kind === "reset" ? await requestPasswordReset({ username, email }) : await resendVerification({ username }));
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
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="e.g. dr.kumar"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          aria-invalid={!!fe.username}
          aria-describedby={fe.username ? "username-error" : undefined}
          autoFocus
        />
        <FieldError id="username-error">{fe.username}</FieldError>
      </div>
      {kind === "reset" && (
        <div className="grid gap-2">
          <Label htmlFor="email">Registered email address</Label>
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
          />
          <FieldError id="email-error">{fe.email}</FieldError>
        </div>
      )}
      {state.error && <FormNotice tone="error">{state.error}</FormNotice>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {kind === "reset" ? "Send reset link" : "Send a new link"}
      </Button>
    </form>
  );
}
