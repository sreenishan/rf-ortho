import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { demoAccounts } from "@/features/auth/actions";
import { Logo } from "@/components/shell/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/today");
  const demos = await demoAccounts();
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_minmax(480px,40%)]">
      <section className="relative hidden overflow-hidden bg-brand text-brand-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="flex items-center gap-3">
          <Logo className="bg-brand-foreground/15" />
          <span className="text-lg font-semibold">RF Health Ortho</span>
        </div>
        <div className="max-w-lg">
          <h1 className="text-3xl font-semibold">From first consult to one-year follow-up, in one place.</h1>
          <p className="mt-4 text-lg">
            Ortho templates, X-ray compare, prescriptions on your letterhead, and every surgical patient tracked from
            “advised” to outcome.
          </p>
        </div>
        <p className="text-sm">ABDM-ready · DPDP consent built in · Data hosted in India</p>
        <svg className="pointer-events-none absolute -right-24 -bottom-24 size-[520px] opacity-10" viewBox="0 0 200 200" aria-hidden>
          <circle cx="100" cy="100" r="90" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="100" cy="100" r="60" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="100" cy="100" r="30" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
      </section>
      <section className="flex flex-col justify-center px-gutter py-10 pt-safe pb-safe">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo />
            <span className="text-lg font-semibold">RF Health Ortho</span>
          </div>
          <h2 className="text-2xl font-semibold">Sign in</h2>
          <p className="mt-1 text-muted-foreground">We’ll send a one-time code to your registered mobile.</p>
          <LoginForm demos={demos} />
        </div>
      </section>
    </main>
  );
}
