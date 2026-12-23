import React from "react";
import Link from "next/link";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { Logo } from "@/components/shell/logo";
import { cn } from "@/lib/utils";

/** The one layout for every sign-in screen: a centred card with the product mark, title and a short line under it. */
export function AuthCard({
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean | "xl";
}) {
  return (
    <main className="login-bg relative flex min-h-dvh flex-col items-center justify-center px-6 py-8">

      {/* ── Animated background layers (same as login page) ── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="login-orb-layer" />
        <svg
          className="login-spine-svg bottom-0 right-[4%] top-0 h-full w-auto"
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
        <span className="login-particle" style={{"--p-dur":"7s","--p-delay":"0s",top:"15%",left:"6%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"9s","--p-delay":"1.5s",top:"40%",left:"18%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"6s","--p-delay":"3s",top:"68%",left:"10%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"8s","--p-delay":"4.5s",top:"25%",left:"78%",background:"rgb(99 102 241)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"10s","--p-delay":"2s",top:"55%",left:"85%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"7.5s","--p-delay":"6s",top:"82%",left:"72%",background:"rgb(20 184 166)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"11s","--p-delay":"0.8s",top:"10%",left:"50%",background:"rgb(56 189 248)"} as React.CSSProperties} />
        <span className="login-particle" style={{"--p-dur":"8.5s","--p-delay":"3.5s",top:"75%",left:"40%",background:"rgb(99 102 241)"} as React.CSSProperties} />
      </div>

      {/* ── Card content ── */}
      <div className={cn("relative z-10 w-full", wide === "xl" ? "max-w-2xl" : wide ? "max-w-lg" : "max-w-md")}>
        <Link href="/login" className="mx-auto mb-6 flex w-fit items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4">
          <Logo className="size-10" />
          <span className="text-left leading-tight">
            <span className="block text-base font-semibold text-white">RF Health Ortho</span>
            <span className="block text-caption text-balance text-teal-300/80">Orthopaedic care, consult to follow-up</span>
          </span>
        </Link>
        <section className="surface p-6 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </section>
        {footer && <div className="mt-4 text-center text-sm text-white/60">{footer}</div>}
        <p className="mt-4 text-center text-caption text-white/40">Data hosted in India · DPDP consent built in</p>
      </div>
    </main>
  );
}

export function FormNotice({ tone = "success", children, id }: { tone?: "success" | "error"; children: React.ReactNode; id?: string }) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      id={id}
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm",
        tone === "success" ? "border-success/30 bg-success-subtle text-foreground" : "border-danger/30 bg-danger-subtle text-danger",
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "success" ? "text-success" : "text-danger")} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

/** Inline message under one field (linked to the input with aria-describedby). */
export function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="text-sm text-danger">
      {children}
    </p>
  );
}
