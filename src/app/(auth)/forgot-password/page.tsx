import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { loginMethods } from "@/lib/integrations";
import { homePath } from "@/lib/rbac";
import { AuthCard, FormNotice } from "@/components/auth/auth-card";
import { EmailRequestForm } from "./email-request-form";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePath[user.role]);
  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your username and the email address you registered with. We’ll email you a link to choose a new password."
      footer={
        <Link href="/login" className="font-medium text-brand underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      }
    >
      {loginMethods().email ? (
        <EmailRequestForm />
      ) : (
        <FormNotice tone="error">Password reset by email isn’t available on this server yet. Sign in with a mobile code instead.</FormNotice>
      )}
    </AuthCard>
  );
}
