import type { Metadata } from "next";
import Link from "next/link";
import { basePrisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/admin-session";
import type { AccountStatus } from "@/generated/prisma/client";
import { STATUS_LABEL, StatusBadge } from "./status";
import { cn } from "@/lib/utils";
import { measureUsage, type Usage } from "@/features/ops/usage";

export const metadata: Metadata = { title: "Doctors · Platform admin" };

const TABS: AccountStatus[] = ["PENDING_APPROVAL", "PENDING_VERIFICATION", "APPROVED", "SUSPENDED", "REJECTED"];

export default async function AdminDoctorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const raw = String((await searchParams).status ?? "PENDING_APPROVAL");
  const status = (TABS as string[]).includes(raw) ? (raw as AccountStatus) : "PENDING_APPROVAL";
  const [counts, doctors] = await Promise.all([
    basePrisma.user.groupBy({ by: ["accountStatus"], where: { role: "DOCTOR", deletedAt: null }, _count: true }),
    basePrisma.user.findMany({
      where: { role: "DOCTOR", deletedAt: null, accountStatus: status },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: {
        id: true, name: true, username: true, registrationNo: true, medicalCouncil: true, specialization: true,
        createdAt: true, accountStatus: true, clinic: { select: { name: true, city: true } },
      },
    }),
  ]);
  const count = (s: AccountStatus) => counts.find((c) => c.accountStatus === s)?._count ?? 0;
  // Free-plan headroom: never let a failed measurement break the admin page.
  const usage = await measureUsage().catch((e) => (console.error("[usage] measure failed:", e instanceof Error ? e.message : e), [] as Usage[]));

  return (
    <>
      {usage.length > 0 && <UsagePanel usage={usage} />}
      <h1 className="text-2xl font-semibold tracking-tight">Doctors</h1>
      <p className="mt-1 text-sm text-muted-foreground md:text-base">Check each medical registration with the council before approving.</p>
      <nav aria-label="Filter by status" className="mt-5 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin?status=${t}`}
            aria-current={t === status ? "page" : undefined}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
              t === status ? "border-brand/50 bg-brand-subtle text-brand" : "bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
            )}
          >
            {STATUS_LABEL[t]}{" "}
            <span className={cn("num rounded-full px-1.5 text-caption font-semibold", t === status ? "bg-card text-brand" : "bg-navy-subtle text-navy")}>{count(t)}</span>
          </Link>
        ))}
      </nav>

      <section className="surface mt-4 overflow-hidden">
        {doctors.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No doctors with this status.</p>
        ) : (
          <ul className="divide-y" aria-label={`${STATUS_LABEL[status]} doctors`}>
            {doctors.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/doctors/${d.id}`} className="grid gap-1 px-4 py-3.5 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:grid-cols-[1fr_auto] sm:items-center md:px-5">
                  <span>
                    <span className="block font-semibold">{d.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {d.username ? `@${d.username} · ` : ""}
                      {d.clinic.name}
                      {d.clinic.city ? `, ${d.clinic.city}` : ""}
                    </span>
                    <span className="num block text-sm text-muted-foreground">
                      Reg. {d.registrationNo ?? "—"} · {d.medicalCouncil ?? "Council not given"}
                      {d.specialization ? ` · ${d.specialization}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 sm:flex-col sm:items-end">
                    <StatusBadge status={d.accountStatus} />
                    <span className="num text-caption text-subtle-foreground">Registered {d.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function UsagePanel({ usage }: { usage: Usage[] }) {
  return (
    <section aria-labelledby="usage-heading" className="surface-soft mb-6 px-4 py-4 md:px-5">
      <h2 id="usage-heading" className="eyebrow">Free-plan usage</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {usage.map((u) => {
          const state = u.pct >= 90 ? "Nearly full" : u.pct >= 70 ? "Filling up" : null;
          return (
            <li key={u.name}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{u.name}</span>
                <span className="num text-muted-foreground">
                  {u.usedMb} MB of {u.limitMb} MB · {u.pct}%{state ? ` · ${state}` : ""}
                </span>
              </div>
              <div
                role="meter"
                aria-label={`${u.name} used`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(u.pct, 100)}
                aria-valuetext={`${u.usedMb} MB of ${u.limitMb} MB (${u.pct}%)${state ? `, ${state.toLowerCase()}` : ""}`}
                className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-sunken"
              >
                <div
                  className={cn("h-full rounded-full", u.pct >= 90 ? "bg-danger" : u.pct >= 70 ? "bg-warning" : "bg-brand")}
                  style={{ width: `${Math.min(u.pct, 100)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-caption text-subtle-foreground">
        Supabase Free: the project pauses after about a week with no activity; watch for Supabase&apos;s warning email.
      </p>
    </section>
  );
}
