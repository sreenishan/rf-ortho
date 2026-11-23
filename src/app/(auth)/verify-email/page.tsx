import type { Metadata } from "next";
import Link from "next/link";
import { checkToken } from "@/lib/auth/tokens";
import { AuthCard, FormNotice } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { ConfirmEmailButton } from "./confirm-email-button";
import { EmailRequestForm } from "../forgot-password/email-request-form";

export const metadata: Metadata = { title: "Confirm your email", referrer: "no-referrer" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const token = String((await searchParams).token ?? "");
  const check = await checkToken(token, "VERIFY_EMAIL");

  if (check.state === "valid") {
    // A button, not an automatic confirm on page load: mail apps that pre-open links can't use the token up.
    return (
      <AuthCard title="Confirm your email" subtitle="One click and your account is ready.">
        <ConfirmEmailButton token={token} />
      </AuthCard>
    );
  }
  if (check.state === "used") {
    return (
      <AuthCard title="Email already confirmed">
        <FormNotice>This link has already been used, so your email is confirmed. You can sign in once your account is approved.</FormNotice>
        <Button asChild size="lg" className="mt-5 w-full">
          <Link href="/login">Go to sign in</Link>
        </Button>
      </AuthCard>
    );
  }
  return (
    <AuthCard
      title={check.state === "expired" ? "This link has expired" : "This link isn’t valid"}
      subtitle="Enter your username and we’ll send a new confirmation link to your registered email (it works for 24 hours)."
      footer={
        <Link href="/login" className="font-medium text-brand underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      }
    >
      <EmailRequestForm kind="verify" />
    </AuthCard>
  );
}
