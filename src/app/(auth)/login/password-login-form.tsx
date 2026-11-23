"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { PasswordInput } from "@/components/auth/password-input";
import { FieldError, FormNotice } from "@/components/auth/auth-card";
import { resendVerification, signInWithPassword, type FormState } from "@/features/auth/password-actions";
import { signInSchema } from "@/features/auth/password-schema";

export function PasswordLoginForm({ mobileAvailable }: { mobileAvailable: boolean }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [state, setState] = useState<FormState>({ ok: true });
  const [resent, setResent] = useState<string>();
  const [pending, start] = useTransition();
  const fe = state.fieldErrors ?? {};

  const submit = () =>
    start(async () => {
      setResent(undefined);
      // Same rules as the server, for instant feedback; the server checks again.
      const v = signInSchema.safeParse({ username, password, remember });
      if (!v.success) {
        const fieldErrors: Record<string, string> = {};
        for (const i of v.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
        return setState({ ok: false, fieldErrors });
      }
      const res = await signInWithPassword({ username, password, remember });
      if (res) setState(res); // on success the action redirects to the dashboard
      if (res && !res.ok && !res.status) setPassword("");
    });

  const resend = () =>
    start(async () => {
      const res = await resendVerification({ username });
      setResent(res.ok ? res.message : res.error);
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
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="text-sm text-brand underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!fe.password}
          aria-describedby={fe.password ? "password-error" : undefined}
        />
        <FieldError id="password-error">{fe.password}</FieldError>
      </div>
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm">
        <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} aria-label="Remember me on this device" />
        Remember me on this device
      </label>

      {state.error && (
        <FormNotice tone="error" id="login-error">
          {state.error}
          {state.status === "PENDING_VERIFICATION" && (
            <button type="button" onClick={resend} disabled={pending} className="mt-1 block font-medium text-brand underline underline-offset-4">
              Send a new confirmation link
            </button>
          )}
        </FormNotice>
      )}
      {resent && <FormNotice>{resent}</FormNotice>}

      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Sign in
      </Button>

      {mobileAvailable && (
        <Button asChild variant="outline" size="lg">
          <Link href="/login?mode=mobile">
            <Smartphone /> Sign in with a mobile code
          </Link>
        </Button>
      )}
    </form>
  );
}
