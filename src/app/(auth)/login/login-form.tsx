"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestOtp, verifyOtp } from "@/features/auth/actions";
import { roleLabel } from "@/lib/rbac";
import type { Role } from "@/generated/prisma/enums";

type Demo = { name: string; mobile: string; role: Role };

export function LoginForm({ demos }: { demos: Demo[] }) {
  const [step, setStep] = useState<"mobile" | "code">("mobile");
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [requestId, setRequestId] = useState("");
  const [devHint, setDevHint] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const codeRef = useRef<HTMLInputElement>(null);

  const send = (m = mobile) =>
    start(async () => {
      setError(undefined);
      const res = await requestOtp(m);
      if (!res.ok) return setError(res.error);
      setRequestId(res.requestId!);
      setDevHint(res.devHint);
      setCode("");
      setStep("code");
      setTimeout(() => codeRef.current?.focus(), 50);
    });

  const verify = (c = code) =>
    start(async () => {
      setError(undefined);
      const res = await verifyOtp(mobile, requestId, c);
      if (res && !res.ok) setError(res.error);
    });

  return (
    <div>
      {step === "mobile" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="grid gap-4"
        >
          <div className="grid gap-2">
            <Label htmlFor="mobile">Mobile number</Label>
            <div className="flex">
              <span className="flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                +91
              </span>
              <Input
                id="mobile"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98XXXXXXXX"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                className="num rounded-l-none"
                aria-invalid={!!error}
                aria-describedby={error ? "login-error" : undefined}
                autoFocus
              />
            </div>
          </div>
          {error && (
            <p id="login-error" className="text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={pending || mobile.length !== 10}>
            {pending && <Loader2 className="animate-spin" />} Send code
          </Button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
          className="grid gap-4"
        >
          <button
            type="button"
            onClick={() => setStep("mobile")}
            className="flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> +91 {mobile}
          </button>
          <div className="grid gap-2">
            <Label htmlFor="code">6-digit code</Label>
            <Input
              ref={codeRef}
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "");
                setCode(v);
                if (v.length === 6) verify(v);
              }}
              className="num h-14! text-center text-2xl tracking-[0.5em]"
              aria-invalid={!!error}
            />
            {devHint && (
              <p className="text-sm text-muted-foreground">
                Dev mode: the code is <span className="num font-semibold text-foreground">{devHint}</span>
              </p>
            )}
          </div>
          {error && (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={pending || code.length !== 6}>
            {pending && <Loader2 className="animate-spin" />} Verify &amp; sign in
          </Button>
        </form>
      )}

      {demos.length > 0 && step === "mobile" && (
        <div className="mt-10">
          <p className="eyebrow">Demo accounts</p>
          <div className="mt-3 grid gap-2">
            {demos.map((d) => (
              <button
                key={d.mobile}
                type="button"
                onClick={() => {
                  setMobile(d.mobile);
                  send(d.mobile);
                }}
                className="flex min-h-12 items-center justify-between rounded-md border bg-card px-4 py-2 text-left text-sm hover:border-border-strong hover:bg-muted/50"
              >
                <span>
                  <span className="block font-medium">{d.name}</span>
                  <span className="block text-caption text-muted-foreground">{roleLabel[d.role]}</span>
                </span>
                <span className="num text-caption text-subtle-foreground">{d.mobile}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
