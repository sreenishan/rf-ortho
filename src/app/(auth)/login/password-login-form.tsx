"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ChevronDown, Loader2, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { PasswordInput } from "@/components/auth/password-input";
import { FieldError, FormNotice } from "@/components/auth/auth-card";
import { resendVerification, signInWithPassword, type FormState } from "@/features/auth/password-actions";
import { signInSchema } from "@/features/auth/password-schema";
import { roleLabel } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import type { Role } from "@/generated/prisma/enums";

type DemoUser = { name: string; username: string; role: Role };

export function PasswordLoginForm({
  mobileAvailable,
  demos = [],
}: {
  mobileAvailable: boolean;
  demos?: DemoUser[];
}) {
  const [username, setUsername]       = useState("");
  const [password, setPassword]       = useState("");
  const [remember, setRemember]       = useState(false);
  const [state, setState]             = useState<FormState>({ ok: true });
  const [resent, setResent]           = useState<string>();
  const [pending, start]              = useTransition();
  const [activeRole, setActiveRole]   = useState<Role | null>(null);
  const fe = state.fieldErrors ?? {};

  // Group demo users by role
  const roleGroups = demos.reduce<{ role: Role; label: string; users: DemoUser[] }[]>((acc, d) => {
    const g = acc.find((x) => x.role === d.role);
    if (g) g.users.push(d);
    else acc.push({ role: d.role, label: roleLabel[d.role] ?? d.role, users: [d] });
    return acc;
  }, []);

  const pickUser = (u: string) => {
    setUsername(u);
    setActiveRole(null);
    setTimeout(() => document.getElementById("password")?.focus(), 50);
  };

  const submit = () =>
    start(async () => {
      setResent(undefined);
      const v = signInSchema.safeParse({ username, password, remember });
      if (!v.success) {
        const fieldErrors: Record<string, string> = {};
        for (const i of v.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
        return setState({ ok: false, fieldErrors });
      }
      const res = await signInWithPassword({ username, password, remember });
      if (res) setState(res);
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
      {/* ── Role quick-login chips (dev / demo only) ── */}
      {roleGroups.length > 0 && (
        <div className="mb-1">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Quick sign-in · Pick a role
          </p>

          <div className="flex flex-wrap gap-2">
            {roleGroups.map(({ role, label, users }) => (
              <button
                key={role}
                type="button"
                onClick={() => setActiveRole(activeRole === role ? null : role)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors",
                  activeRole === role
                    ? "border-brand bg-brand/10 text-brand"
                    : "border-border bg-muted/30 hover:border-brand/50 hover:bg-muted/50",
                )}
              >
                {label}
                <span className="text-xs font-bold opacity-60">{users.length}</span>
                <ChevronDown
                  className={cn(
                    "size-3 transition-transform",
                    activeRole === role && "rotate-180",
                  )}
                />
              </button>
            ))}
          </div>

          {activeRole && (
            <div className="mt-2 overflow-hidden rounded-lg border">
              {roleGroups
                .find((g) => g.role === activeRole)
                ?.users.map((u) => (
                  <button
                    key={u.username}
                    type="button"
                    onClick={() => pickUser(u.username)}
                    className="flex w-full items-center justify-between border-b px-3 py-2.5 text-left text-sm transition-colors last:border-0 hover:bg-muted/50"
                  >
                    <span className="font-medium">{u.name}</span>
                    <span className="text-xs text-muted-foreground">{u.username}</span>
                  </button>
                ))}
            </div>
          )}

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-3 text-[11px] uppercase tracking-widest text-muted-foreground">
                or use your username and password
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── Username ── */}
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
          autoFocus={roleGroups.length === 0}
        />
        <FieldError id="username-error">{fe.username}</FieldError>
      </div>

      {/* ── Password ── */}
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
        <Checkbox
          checked={remember}
          onCheckedChange={(v) => setRemember(v === true)}
          aria-label="Remember me on this device"
        />
        Remember me on this device
      </label>

      {state.error && (
        <FormNotice tone="error" id="login-error">
          {state.error}
          {state.status === "PENDING_VERIFICATION" && (
            <button
              type="button"
              onClick={resend}
              disabled={pending}
              className="mt-1 block font-medium text-brand underline underline-offset-4"
            >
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
