import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { loginMethods } from "@/lib/integrations";
import { homePath } from "@/lib/rbac";
import { AuthCard, FormNotice } from "@/components/auth/auth-card";
import { DoctorRegistrationForm } from "./signup-form";

export const metadata: Metadata = { title: "Register as an Orthopaedic doctor" };

export default async function SignUpPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePath[user.role]);
  const { email } = loginMethods();
  return (
    <AuthCard
      wide="xl"
      title="Register as an Orthopaedic doctor"
      subtitle="For orthopaedic surgeons setting up their practice. We verify every medical registration before the account is activated."
      footer={
        <>
          Already registered?{" "}
          <Link href="/login" className="font-medium text-brand underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {email ? <DoctorRegistrationForm /> : <FormNotice tone="error">Registration isn’t available on this server yet.</FormNotice>}
    </AuthCard>
  );
}
