import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/admin-session";
import { AuthCard } from "@/components/auth/auth-card";
import { AdminLoginForm } from "./admin-login-form";

export const metadata: Metadata = { title: "Platform admin sign-in", robots: { index: false } };

export default async function AdminLoginPage() {
  if (await getCurrentAdmin()) redirect("/admin");
  return (
    <AuthCard title="Platform admin" subtitle="For the RF Health Ortho team: review and approve doctor registrations.">
      <AdminLoginForm />
    </AuthCard>
  );
}
