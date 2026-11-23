import type { Metadata } from "next";
import Link from "next/link";
import { checkToken } from "@/lib/auth/tokens";
import { basePrisma } from "@/lib/db";
import { AuthCard, FormNotice } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

const PROBLEM = {
  invalid: { title: "This link isn’t valid", body: "Check you opened the whole link from the email, or ask for a new one." },
  expired: { title: "This link has expired", body: "Reset links work for 30 minutes. Ask for a new one below." },
  used: { title: "This link has already been used", body: "Each link works once. Sign in with your new password, or ask for a new link." },
} as const;

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const token = String((await searchParams).token ?? "");
  // Checked, not used: the token is only spent when the new password is saved.
  const check = await checkToken(token, "RESET_PASSWORD");
  if (check.state !== "valid") {
    const p = PROBLEM[check.state];
    return (
      <AuthCard title={p.title}>
        <FormNotice tone="error">{p.body}</FormNotice>
        <div className="mt-5 grid gap-3">
          <Button asChild size="lg">
            <Link href="/forgot-password">Ask for a new link</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/login">Back to sign in</Link>
          </Button>
        </div>
      </AuthCard>
    );
  }
  const owner = await basePrisma.user.findUnique({ where: { id: check.userId }, select: { name: true, email: true, mobile: true } });
  return (
    <AuthCard title="Choose a new password" subtitle="This signs you out on every other device.">
      <ResetPasswordForm token={token} context={[owner?.name ?? "", owner?.email ?? "", owner?.mobile ?? ""]} />
    </AuthCard>
  );
}
