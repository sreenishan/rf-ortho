"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordStrength } from "@/components/auth/password-strength";
import { FieldError, FormNotice } from "@/components/auth/auth-card";
import { resetPassword, type FormState } from "@/features/auth/password-actions";
import { resetSchema } from "@/features/auth/password-schema";
import { passwordProblems } from "@/lib/auth/password-rules";

export function ResetPasswordForm({ token, context }: { token: string; context: string[] }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<FormState>({ ok: true });
  const [pending, start] = useTransition();
  const fe = state.fieldErrors ?? {};

  const submit = () =>
    start(async () => {
      const v = resetSchema.safeParse({ token, password, confirm });
      const fieldErrors: Record<string, string> = {};
      if (!v.success) for (const i of v.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
      const weak = passwordProblems(password, context)[0];
      if (weak) fieldErrors.password ??= weak;
      if (Object.keys(fieldErrors).length) return setState({ ok: false, fieldErrors });
      const res = await resetPassword({ token, password, confirm });
      if (res) setState(res); // on success the action redirects to sign-in
    });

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
        <Label htmlFor="password">New password</Label>
        <PasswordInput
          id="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!fe.password}
          aria-describedby={fe.password ? "password-error password-help" : "password-help"}
          autoFocus
        />
        <FieldError id="password-error">{fe.password}</FieldError>
        <PasswordStrength id="password-help" password={password} context={context} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirm">Confirm new password</Label>
        <PasswordInput
          id="confirm"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={!!fe.confirm}
          aria-describedby={fe.confirm ? "confirm-error" : undefined}
        />
        <FieldError id="confirm-error">{fe.confirm}</FieldError>
      </div>
      {state.error && (
        <FormNotice tone="error">
          {state.error}{" "}
          <Link href="/forgot-password" className="font-medium text-brand underline underline-offset-4">
            Get a new link
          </Link>
        </FormNotice>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Save new password
      </Button>
    </form>
  );
}
