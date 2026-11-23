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
    <main className="flex min-h-dvh flex-col items-center justify-center bg-muted/60 px-gutter py-6 pt-safe pb-safe sm:py-8">
      <div className={cn("w-full", wide === "xl" ? "max-w-2xl" : wide ? "max-w-lg" : "max-w-md")}>
        <Link href="/login" className="mx-auto mb-4 flex w-fit items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4">
          <Logo className="size-10" />
          <span className="text-left leading-tight">
            <span className="block text-lg font-semibold">RF Health Ortho</span>
            <span className="block text-sm text-balance text-muted-foreground">Orthopaedic care, consult to follow-up</span>
          </span>
        </Link>
        <section className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </section>
        {footer && <div className="mt-4 text-center text-sm text-muted-foreground">{footer}</div>}
        <p className="mt-4 text-center text-xs text-subtle-foreground">Data hosted in India · DPDP consent built in</p>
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
        "flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-sm",
        tone === "success" ? "border-brand/30 bg-brand/5 text-foreground" : "border-danger/30 bg-danger/5 text-danger",
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "success" ? "text-brand" : "text-danger")} aria-hidden />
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
