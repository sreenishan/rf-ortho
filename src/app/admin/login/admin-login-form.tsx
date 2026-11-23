"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/auth/password-input";
import { FormNotice } from "@/components/auth/auth-card";
import { adminSignIn } from "@/features/admin/actions";

export function AdminLoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await adminSignIn({ username, password });
          if (res && !res.ok) {
            setError(res.error);
            setPassword("");
          }
        });
      }}
      className="grid gap-4"
    >
      <div className="grid gap-2">
        <Label htmlFor="admin-username">Admin username</Label>
        <Input id="admin-username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="admin-password">Password</Label>
        <PasswordInput id="admin-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && (
        <FormNotice tone="error" id="login-error">
          {error}
        </FormNotice>
      )}
      <Button type="submit" size="lg" disabled={pending || !username || !password}>
        {pending && <Loader2 className="animate-spin" />} Sign in
      </Button>
    </form>
  );
}
