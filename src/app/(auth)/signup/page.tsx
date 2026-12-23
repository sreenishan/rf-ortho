import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { UserCheck, ShieldCheck, Clock, Globe } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { loginMethods } from "@/lib/integrations";
import { homePath } from "@/lib/rbac";
import { FormNotice } from "@/components/auth/auth-card";
import { Logo } from "@/components/shell/logo";
import { DoctorRegistrationForm } from "./signup-form";

export const metadata: Metadata = { title: "Register as an Orthopaedic doctor" };

const STEPS = [
  { icon: UserCheck, title: "Fill in your details",   desc: "Name, contact, MCI registration" },
  { icon: ShieldCheck, title: "We verify your credentials", desc: "Medical council check, 24–48 hrs" },
  { icon: Clock,      title: "Account activated",     desc: "Email confirmation when approved" },
  { icon: Globe,      title: "Start your practice",   desc: "Patients, prescriptions, billing" },
];

export default async function SignUpPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePath[user.role]);
  const { email } = loginMethods();

  return (
    <main className="login-bg relative min-h-dvh overflow-x-hidden lg:flex">

      {/* ── Animated background layers ── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="login-orb-layer" />
        <svg
          className="login-spine-svg bottom-0 right-[3%] top-0 h-full w-auto"
          viewBox="0 0 100 520" fill="white"
          xmlns="http://www.w3.org/2000/svg"
        >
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
        <div className="login-scan-line" />
        <div className="login-scan-line login-scan-line-2" />
        <span className="login-particle" style={{"--p-dur":"7s","--p-delay":"0s",top:"18%",left:"6%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"9s","--p-delay":"1.5s",top:"42%",left:"20%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"6s","--p-delay":"3s",top:"70%",left:"12%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"8s","--p-delay":"4.5s",top:"30%",left:"38%",background:"rgb(99 102 241)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"10s","--p-delay":"2s",top:"58%",left:"55%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"7.5s","--p-delay":"6s",top:"82%",left:"32%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"11s","--p-delay":"0.8s",top:"12%",left:"65%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"8.5s","--p-delay":"3.5s",top:"65%",left:"75%",background:"rgb(99 102 241)"} as React.CSSProperties} />
      </div>

      {/* ── Left brand panel (lg+) ── */}
      <div className="hidden lg:flex lg:w-[42%] flex-col justify-between p-12 relative overflow-hidden h-auto min-h-dvh">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/75 via-slate-800/60 to-slate-900/50" />

        <div className="relative z-10 flex items-center gap-3">
          <Logo className="size-10" />
          <div>
            <span className="block text-xl font-bold tracking-wide text-white">RF HEALTH ORTHO</span>
            <span className="block text-sm font-medium text-teal-300">by RAPDFLY</span>
          </div>
        </div>

        <div className="relative z-10">
          <h2 className="mb-3 text-3xl font-bold leading-tight text-white">
            Join India&apos;s Modern<br />
            <span className="text-teal-300">Orthopaedic Network</span>
          </h2>
          <p className="mb-8 text-slate-300">
            Register your practice and start managing patients,<br />
            prescriptions and surgeries from day one.
          </p>

          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-teal-400">How it works</p>
          <div className="space-y-5">
            {STEPS.map(({ icon: Icon, title, desc }, i) => (
              <div key={title} className="flex items-start gap-4">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-teal-700/50 bg-teal-800/40 text-xs font-bold text-teal-300">
                  {i + 1}
                </div>
                <div className="flex items-start gap-2.5">
                  <Icon className="mt-0.5 size-4 shrink-0 text-teal-400" />
                  <div>
                    <p className="text-sm font-semibold text-white">{title}</p>
                    <p className="text-xs text-slate-400">{desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-sm text-slate-500">
          <a href="https://www.rapdfly.com" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1.5 transition-colors hover:text-teal-300">
            🌐 www.rapdfly.com
          </a>
          <span>A Product of RAPDFLY</span>
        </div>
      </div>

      {/* ── Right: registration form ── */}
      <div className="relative z-10 flex flex-1 justify-center overflow-y-auto px-6 lg:bg-black/20">
        <div className="my-auto w-full max-w-xl py-10">

          {/* Mobile logo */}
          <Link href="/login"
            className="lg:hidden mx-auto mb-6 flex w-fit items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4">
            <Logo className="size-10" />
            <span className="text-left leading-tight">
              <span className="block text-base font-semibold text-white">RF Health Ortho</span>
              <span className="block text-caption text-teal-300/80">Orthopaedic care, consult to follow-up</span>
            </span>
          </Link>

          {/* Card */}
          <section className="surface relative p-6 sm:p-8">
            <div className="mb-6 hidden items-center gap-3 lg:flex">
              <Logo className="size-10" />
              <div>
                <span className="block text-base font-bold">RF HEALTH</span>
                <span className="block text-xs text-muted-foreground">Doctor Registration</span>
              </div>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight">Register as an Orthopaedic doctor</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              For orthopaedic surgeons setting up their practice. We verify every medical registration before the account is activated.
            </p>

            <div className="mt-6">
              {email
                ? <DoctorRegistrationForm />
                : <FormNotice tone="error">Registration isn&apos;t available on this server yet.</FormNotice>
              }
            </div>
          </section>

          <div className="mt-4 text-center text-sm text-white/60">
            Already registered?{" "}
            <Link href="/login" className="font-medium text-teal-300 underline-offset-4 hover:underline">
              Sign in
            </Link>
          </div>
          <p className="mt-3 text-center text-caption text-white/40">
            Data hosted in India · DPDP consent built in
          </p>
        </div>
      </div>
    </main>
  );
}
