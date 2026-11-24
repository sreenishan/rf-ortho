import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export type Tone = "neutral" | "brand" | "success" | "warning" | "danger";

const TONE: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  brand: "bg-brand-subtle text-brand",
  success: "bg-success-subtle text-success",
  warning: "bg-warning-subtle text-warning",
  danger: "bg-danger-subtle text-danger",
};

const DOT: Record<Tone, string> = {
  neutral: "bg-subtle-foreground",
  brand: "bg-brand",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/** Status label. `dot` adds a small leading marker so status reads at a glance (the text always carries the meaning). */
export function Pill({ tone = "neutral", dot, children, className }: { tone?: Tone; dot?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-caption font-medium whitespace-nowrap", TONE[tone], className)}>
      {dot && <span aria-hidden className={cn("size-1.5 rounded-full", DOT[tone])} />}
      {children}
    </span>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon?: LucideIcon;
  tone?: Tone;
}) {
  return (
    <div className="surface-soft p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="kv-label">{label}</span>
        {Icon && (
          <span className={cn("flex size-8 items-center justify-center rounded-[10px]", TONE[tone])}>
            <Icon className="size-4" strokeWidth={1.75} />
          </span>
        )}
      </div>
      <div className="num mt-2 text-3xl font-semibold tracking-tight text-foreground">{value}</div>
      {hint && <div className="mt-1 truncate text-sm text-subtle-foreground">{hint}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, className }: { icon?: LucideIcon; title: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      {Icon && (
        <span className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
      )}
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function Progress({ value, tone = "brand", className, label }: { value: number; tone?: Tone; className?: string; label?: string }) {
  const bar: Record<Tone, string> = {
    neutral: "bg-muted-foreground", brand: "bg-brand", success: "bg-success", warning: "bg-warning", danger: "bg-danger",
  };
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-200", bar[tone])} style={{ width: `${value}%` }} />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground md:text-base">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const SEX_SHORT: Record<string, string> = { MALE: "M", FEMALE: "F", OTHER: "O" };
export const SIDE_SHORT: Record<string, string> = { LEFT: "Left", RIGHT: "Right", BILATERAL: "Bilateral", NOT_APPLICABLE: "" };

export function ageSex(age: number | null, sex: string) {
  return `${age ?? "—"}${SEX_SHORT[sex] ?? ""}`;
}
