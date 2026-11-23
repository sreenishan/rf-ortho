import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { loginMethods } from "@/lib/integrations";
import { homePath } from "@/lib/rbac";
import { AuthCard, FormNotice } from "@/components/auth/auth-card";
import { SignUpForm } from "./signup-form";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePath[user.role]);
  const { email } = loginMethods();
  return (
    <AuthCard
      wide
      title="Create your clinic account"
      subtitle="Set up a new clinic. You’ll be its doctor and can add your staff afterwards."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {email ? <SignUpForm /> : <FormNotice tone="error">Creating accounts isn’t available on this server yet.</FormNotice>}
    </AuthCard>
  );
}
