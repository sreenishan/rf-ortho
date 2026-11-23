import type { Metadata } from "next";
import Link from "next/link";
import { basePrisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/admin-session";
import type { AccountStatus } from "@/generated/prisma/client";
import { STATUS_LABEL, StatusBadge } from "./status";
import { cn } from "@/lib/utils";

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

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Doctors</h1>
      <p className="mt-1 text-muted-foreground">Check each medical registration with the council before approving.</p>
      <nav aria-label="Filter by status" className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin?status=${t}`}
            aria-current={t === status ? "page" : undefined}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm",
              t === status ? "border-brand bg-brand text-brand-foreground" : "bg-card hover:border-border-strong",
            )}
          >
            {STATUS_LABEL[t]} <span className="num font-semibold">{count(t)}</span>
          </Link>
        ))}
      </nav>

      <section className="mt-4 overflow-hidden rounded-2xl border bg-card">
        {doctors.length === 0 ? (
          <p className="p-8 text-center text-muted-foreground">No doctors with this status.</p>
        ) : (
          <ul className="divide-y" aria-label={`${STATUS_LABEL[status]} doctors`}>
            {doctors.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/doctors/${d.id}`} className="grid gap-1 px-5 py-4 hover:bg-muted/60 sm:grid-cols-[1fr_auto] sm:items-center">
                  <span>
                    <span className="block font-medium">{d.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {d.username ? `@${d.username} · ` : ""}
                      {d.clinic.name}
                      {d.clinic.city ? `, ${d.clinic.city}` : ""}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      Reg. {d.registrationNo ?? "—"} · {d.medicalCouncil ?? "Council not given"}
                      {d.specialization ? ` · ${d.specialization}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 sm:flex-col sm:items-end">
                    <StatusBadge status={d.accountStatus} />
                    <span className="text-xs text-muted-foreground">Registered {d.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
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
