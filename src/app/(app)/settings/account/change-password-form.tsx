"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordStrength } from "@/components/auth/password-strength";
import { FieldError, FormNotice } from "@/components/auth/auth-card";
import { changePassword, type ChangePasswordState } from "@/features/auth/account-actions";

export function ChangePasswordForm({ context }: { context: string[] }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<ChangePasswordState>({ ok: false });
  const [pending, start] = useTransition();
  const fe = state.fieldErrors ?? {};

  return (
    <form
      noValidate
      className="mt-4 grid max-w-md gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await changePassword({ current, password, confirm });
          setState(res);
          if (res.ok) {
            setCurrent("");
            setPassword("");
            setConfirm("");
          }
        });
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="current-password">Current password</Label>
        <PasswordInput id="current-password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} aria-invalid={!!fe.current} aria-describedby={fe.current ? "current-error" : undefined} />
        <FieldError id="current-error">{fe.current}</FieldError>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="new-password">New password</Label>
        <PasswordInput id="new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!fe.password} aria-describedby={fe.password ? "new-error new-help" : "new-help"} />
        <FieldError id="new-error">{fe.password}</FieldError>
        <PasswordStrength id="new-help" password={password} context={context} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirm-password">Confirm new password</Label>
        <PasswordInput id="confirm-password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={!!fe.confirm} aria-describedby={fe.confirm ? "confirm-error" : undefined} />
        <FieldError id="confirm-error">{fe.confirm}</FieldError>
      </div>
      {state.error && <FormNotice tone="error">{state.error}</FormNotice>}
      {state.ok && state.message && <FormNotice>{state.message}</FormNotice>}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending && <Loader2 className="animate-spin" />} Change password
      </Button>
    </form>
  );
}
