import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { loginMethods } from "@/lib/integrations";
import { homePath } from "@/lib/rbac";
import { demoAccounts } from "@/features/auth/actions";
import { AuthCard, FormNotice } from "@/components/auth/auth-card";
import { LoginForm } from "./login-form";
import { PasswordLoginForm } from "./password-login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  if (user) redirect(homePath[user.role]);
  const sp = await searchParams;
  const methods = loginMethods();
  // Mobile code when asked for (or when it's the only method); email + password otherwise.
  const mobile = methods.mobile && (sp.mode === "mobile" || !methods.email);
  const demos = mobile ? await demoAccounts() : [];

  const notice =
    sp.registered === "1"
      ? "Registration received. Confirm your email using the link we sent; we’ll email you once your account is approved."
      : sp.verified === "1" ? "Email confirmed. Our team will now verify your registration; we’ll email you when your account is approved." : sp.reset === "1" ? "Password updated. Sign in with your new password." : null;

  return (
    <AuthCard
      title="Sign in"
      subtitle={mobile ? "We’ll send a one-time code to your registered mobile." : "Welcome back, doctor. Sign in with your username."}
      footer={
        methods.email ? (
          <>
            Orthopaedic surgeon?{" "}
            <Link href="/signup" className="font-medium text-brand underline-offset-4 hover:underline">
              Register as a doctor
            </Link>
          </>
        ) : undefined
      }
    >
      {notice && (
        <div className="mb-5">
          <FormNotice>{notice}</FormNotice>
        </div>
      )}
      {mobile ? (
        <>
          <LoginForm demos={demos} />
          {methods.email && (
            <p className="mt-6 text-center text-sm">
              <Link href="/login" className="text-brand underline-offset-4 hover:underline">
                Use email and password instead
              </Link>
            </p>
          )}
        </>
      ) : methods.email ? (
        <PasswordLoginForm mobileAvailable={methods.mobile} />
      ) : (
        <FormNotice tone="error">Sign-in isn’t configured on this server yet. Please contact your administrator.</FormNotice>
      )}
    </AuthCard>
  );
}
