"use client";

import { useState, useTransition } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormNotice } from "@/components/auth/auth-card";
import { confirmEmail } from "@/features/auth/password-actions";

export function ConfirmEmailButton({ token }: { token: string }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-4">
      <MailCheck className="mx-auto size-12 text-brand" aria-hidden />
      {error && <FormNotice tone="error">{error}</FormNotice>}
      <Button
        size="lg"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await confirmEmail(token);
            if (res && !res.ok) setError(res.error); // on success the action redirects to sign-in
          })
        }
      >
        {pending && <Loader2 className="animate-spin" />} Confirm email
      </Button>
    </div>
  );
}
