import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList, CalendarDays, BarChart3, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { loginMethods } from "@/lib/integrations";
import { homePath } from "@/lib/rbac";
import { demoAccounts } from "@/features/auth/actions";
import { FormNotice } from "@/components/auth/auth-card";
import { Logo } from "@/components/shell/logo";
import { LoginForm } from "./login-form";
import { PasswordLoginForm } from "./password-login-form";

export const metadata: Metadata = { title: "Sign in" };

const FEATURES = [
  { icon: ClipboardList, title: "Patient Records",        desc: "Complete clinical history" },
  { icon: CalendarDays,  title: "Appointments",           desc: "Smart scheduling" },
  { icon: BarChart3,     title: "EMR & Analytics",        desc: "Data-driven insights" },
  { icon: ShieldCheck,   title: "Secure & Compliant",     desc: "DPDP ready" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(homePath[user.role]);

  const sp = await searchParams;
  const methods = loginMethods();
  const mobile = methods.mobile && (sp.mode === "mobile" || !methods.email);
  const demos = await demoAccounts();

  const notice =
    sp.registered === "1"
      ? "Registration received. Confirm your email using the link we sent; we'll email you once your account is approved."
      : sp.verified === "1"
        ? "Email confirmed. Our team will now verify your registration; we'll email you when your account is approved."
        : sp.reset === "1"
          ? "Password updated. Sign in with your new password."
          : null;

  const isDev = process.env.NODE_ENV !== "production";

  const passwordDemos = demos
    .filter((d) => d.username)
    .map((d) => ({ name: d.name, username: d.username!, role: d.role }));

  return (
    <main className="login-bg relative h-dvh overflow-hidden lg:flex">

      {/* ── Background decorative layer: orbs + scan lines + particles + spine ── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Layer A — drifting teal/cyan/indigo mesh gradient orbs */}
        <div className="login-orb-layer" />

        {/* Layer C — spine silhouette watermark */}
        <svg
          className="login-spine-svg bottom-0 right-[6%] top-0 h-full w-auto"
          viewBox="0 0 100 520"
          fill="white"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* 10 vertebrae; each row: body + left wing + right wing; connected by disc */}
          {[0,1,2,3,4,5,6,7,8,9].map((i) => {
            const y = 15 + i * 50;
            return (
              <g key={i}>
                <rect x="20" y={y}   width="60" height="26" rx="5" />
                <rect x="2"  y={y+6} width="20" height="14" rx="4" />
                <rect x="78" y={y+6} width="20" height="14" rx="4" />
                <rect x="44" y={y-7} width="12" height="10" rx="3" />
                {i < 9 && <rect x="43" y={y+26} width="14" height="10" rx="3" opacity="0.5" />}
              </g>
            );
          })}
        </svg>

        {/* Layer B — scanning glow lines */}
        <div className="login-scan-line" />
        <div className="login-scan-line login-scan-line-2" />

        {/* Layer B — floating teal/cyan/indigo particles */}
        <span className="login-particle" style={{"--p-dur":"7s","--p-delay":"0s",top:"18%",left:"8%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"9s","--p-delay":"1.5s",top:"42%",left:"22%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"6s","--p-delay":"3s",top:"70%",left:"14%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"8s","--p-delay":"4.5s",top:"30%",left:"40%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"10s","--p-delay":"2s",top:"55%",left:"52%",background:"rgb(99 102 241)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"7.5s","--p-delay":"6s",top:"80%",left:"35%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"11s","--p-delay":"0.8s",top:"12%",left:"62%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"8.5s","--p-delay":"3.5s",top:"65%",left:"72%",background:"rgb(99 102 241)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"6.5s","--p-delay":"5s",top:"38%",left:"80%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"9.5s","--p-delay":"7s",top:"88%",left:"58%",background:"rgb(56 189 248)"} as React.CSSProperties} />
      </div>

      {/* ── Left brand panel (lg+) ───────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[55%] flex-col justify-between p-12 relative overflow-hidden h-full">
        {/* Gradient overlay — darkens the left side so text is readable */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/75 via-slate-800/60 to-slate-900/50" />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <Logo className="size-10" />
          <div>
            <span className="block text-xl font-bold tracking-wide text-white">RF HEALTH ORTHO</span>
            <span className="block text-sm font-medium text-teal-300">by RAPDFLY</span>
          </div>
        </div>

        {/* Hero text + features */}
        <div className="relative z-10">
          <h1 className="mb-4 text-4xl font-bold leading-tight text-white">
            Transforming Orthopaedic Care
            <br />
            Through{" "}
            <span className="text-teal-300">Smart Digital Solutions</span>
          </h1>
          <p className="mb-2 text-lg font-medium text-slate-300">Secure. Scalable. Intelligent.</p>
          <p className="mb-10 leading-relaxed text-slate-400">
            A next-generation orthopaedic platform for better care
            <br />
            and healthier lives.
          </p>

          <div className="grid grid-cols-2 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="shrink-0 rounded-xl border border-teal-700/40 bg-teal-800/50 p-2.5">
                  <Icon className="size-5 text-teal-300" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="text-xs text-slate-400">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 flex items-center justify-between text-sm text-slate-500">
          <a
            href="https://www.rapdfly.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 transition-colors hover:text-teal-300"
          >
            🌐 www.rapdfly.com
          </a>
          <span>A Product of RAPDFLY</span>
        </div>
      </div>

      {/* ── Right login panel ─────────────────────────────────────────────── */}
      <div className="flex flex-1 justify-center overflow-y-auto px-6 lg:bg-black/20">
        <div className="my-auto w-full max-w-md py-10">
          {/* Mobile logo */}
          <Link
            href="/login"
            className="lg:hidden mx-auto mb-6 flex w-fit items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <Logo className="size-10" />
            <span className="text-left leading-tight">
              <span className="block text-base font-semibold">RF Health Ortho</span>
              <span className="block text-caption text-muted-foreground">
                Orthopaedic care, consult to follow-up
              </span>
            </span>
          </Link>

          {/* Card */}
          <section className="surface relative p-6 sm:p-8">
            {isDev && (
              <span className="absolute right-4 top-4 rounded border border-brand/40 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-brand">
                DEMO
              </span>
            )}

            {/* Desktop logo */}
            <div className="mb-6 hidden items-center gap-3 lg:flex">
              <Logo className="size-10" />
              <div>
                <span className="block text-base font-bold">RF HEALTH</span>
                <span className="block text-xs text-muted-foreground">Hospital Management System</span>
              </div>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
            <p className="mt-1 text-sm text-muted-foreground">Sign in to your account to continue.</p>

            <div className="mt-6">
              {notice && (
                <div className="mb-5">
                  <FormNotice>{notice}</FormNotice>
                </div>
              )}

              {mobile ? (
                <>
                  <LoginForm demos={demos.map((d) => ({ name: d.name, mobile: d.mobile, role: d.role }))} />
                  {methods.email && (
                    <p className="mt-6 text-center text-sm">
                      <Link href="/login" className="text-brand underline-offset-4 hover:underline">
                        Use email and password instead
                      </Link>
                    </p>
                  )}
                </>
              ) : methods.email ? (
                <PasswordLoginForm mobileAvailable={methods.mobile} demos={passwordDemos} />
              ) : (
                <FormNotice tone="error">
                  Sign-in isn&apos;t configured on this server yet. Please contact your administrator.
                </FormNotice>
              )}
            </div>

            {isDev && (
              <p className="mt-6 border-t pt-4 text-center text-xs text-muted-foreground">
                Demo environment with fictional patients · Sessions end after 12 hours
              </p>
            )}
          </section>

          {methods.email && (
            <div className="mt-4 text-center text-sm text-muted-foreground">
              Orthopaedic surgeon?{" "}
              <Link href="/signup" className="font-medium text-brand underline-offset-4 hover:underline">
                Register as a doctor
              </Link>
            </div>
          )}

          <p className="mt-3 text-center text-caption text-subtle-foreground">
            Data hosted in India · DPDP consent built in
          </p>
          <p className="mt-1 text-center text-caption text-subtle-foreground">
            <a
              href="https://www.rapdfly.com"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-foreground"
            >
              RF Health by RAPDFLY
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
