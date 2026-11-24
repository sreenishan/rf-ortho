"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormNotice } from "@/components/auth/auth-card";
import { changeDoctorUsername, decideDoctor, type AdminState } from "@/features/admin/actions";
import type { AccountStatus } from "@/generated/prisma/client";

type Decision = "APPROVE" | "REJECT" | "SUSPEND" | "REACTIVATE";

const OPTIONS: Record<AccountStatus, Decision[]> = {
  PENDING_VERIFICATION: ["REJECT"],
  PENDING_APPROVAL: ["APPROVE", "REJECT"],
  APPROVED: ["SUSPEND"],
  REJECTED: ["APPROVE"],
  SUSPENDED: ["REACTIVATE"],
};
const LABEL: Record<Decision, string> = { APPROVE: "Approve", REJECT: "Reject", SUSPEND: "Suspend", REACTIVATE: "Reactivate" };
const NEEDS_REASON: Decision[] = ["REJECT", "SUSPEND"];

export function DoctorDecisions({ userId, status, username }: { userId: string; status: AccountStatus; username: string }) {
  const [reason, setReason] = useState("");
  const [name, setName] = useState(username);
  const [state, setState] = useState<AdminState>();
  const [pending, start] = useTransition();
  const options = OPTIONS[status];
  const askReason = options.some((o) => NEEDS_REASON.includes(o));

  const decide = (decision: Decision) =>
    start(async () => {
      if (NEEDS_REASON.includes(decision) && !reason.trim()) return setState({ ok: false, error: "Please give a reason. The doctor will see it." });
      setState(await decideDoctor({ userId, decision, reason }));
      setReason("");
    });

  return (
    <section className="surface p-4 md:p-5">
      <h2 className="text-base font-semibold tracking-tight md:text-[1.0625rem]">Decision</h2>
      {status === "PENDING_VERIFICATION" && <p className="mt-1 text-sm text-muted-foreground">Waiting for the doctor to confirm their email. You can approve after that.</p>}
      {askReason && (
        <div className="mt-3 grid gap-2">
          <Label htmlFor="reason">Reason (needed to reject or suspend; the doctor sees it)</Label>
          <Textarea id="reason" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {options.map((o) => (
          <Button key={o} type="button" disabled={pending} variant={o === "APPROVE" || o === "REACTIVATE" ? "default" : "outline"} className={o === "REJECT" || o === "SUSPEND" ? "text-danger" : undefined} onClick={() => decide(o)}>
            {pending && <Loader2 className="animate-spin" />} {LABEL[o]}
          </Button>
        ))}
      </div>
      {state && <div className="mt-4">{state.ok ? <FormNotice>{state.message}</FormNotice> : <FormNotice tone="error">{state.error}</FormNotice>}</div>}

      <form
        className="mt-6 grid gap-2 border-t pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => setState(await changeDoctorUsername({ userId, username: name })));
        }}
      >
        <Label htmlFor="new-username">Username</Label>
        <div className="flex gap-2">
          <Input id="new-username" autoCapitalize="none" spellCheck={false} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="outline" disabled={pending || !name || name === username}>
            Change
          </Button>
        </div>
        <p className="text-caption text-subtle-foreground">Only admins can change a doctor’s username. Tell the doctor the new one.</p>
      </form>
    </section>
  );
}
