import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { basePrisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/admin-session";
import { StatusBadge } from "../../status";
import { DoctorDecisions } from "./decisions";

export const metadata: Metadata = { title: "Doctor · Platform admin" };

const ACTION_LABEL: Record<string, string> = {
  APPROVE: "Approved", REJECT: "Rejected", SUSPEND: "Suspended", REACTIVATE: "Reactivated", USERNAME_CHANGE: "Username changed",
};

export default async function AdminDoctorPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const d = await basePrisma.user.findFirst({
    where: { id, role: "DOCTOR", deletedAt: null },
    include: { clinic: { select: { name: true, city: true, createdAt: true } } },
  });
  if (!d) notFound();
  const history = await basePrisma.platformAudit.findMany({ where: { targetId: id }, orderBy: { createdAt: "desc" }, take: 20 });
  const admins = new Map((await basePrisma.platformAdmin.findMany({ select: { id: true, name: true } })).map((a) => [a.id, a.name]));

  const rows: [string, React.ReactNode][] = [
    ["Username", d.username ? `@${d.username}` : "—"],
    ["Email", <>{d.email ?? "—"} {d.emailVerifiedAt ? <span className="text-brand">(confirmed)</span> : <span className="text-muted-foreground">(not confirmed)</span>}</>],
    ["Mobile", `+91 ${d.mobile}`],
    ["Medical registration no.", d.registrationNo ?? "—"],
    ["Medical council", d.medicalCouncil ?? "—"],
    ["Qualifications", d.qualifications ?? "—"],
    ["Specialization", d.specialization ?? "—"],
    ["Experience", d.experienceYears != null ? `${d.experienceYears} years` : "—"],
    ["Hospital / clinic", `${d.clinic.name}${d.clinic.city ? `, ${d.clinic.city}` : ""}`],
    ["Registered", d.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })],
  ];

  return (
    <>
      <Link href={`/admin?status=${d.accountStatus}`} className="flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> All doctors
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{d.name}</h1>
        <StatusBadge status={d.accountStatus} />
      </div>
      {d.statusReason && <p className="mt-1 text-sm text-muted-foreground">Reason: {d.statusReason}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">Registration details</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-[200px_1fr]">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd className="break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="grid content-start gap-6">
          <DoctorDecisions userId={d.id} status={d.accountStatus} username={d.username ?? ""} />
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">History</h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No decisions yet.</p>
            ) : (
              <ol className="mt-3 grid gap-3 text-sm">
                {history.map((h) => {
                  const detail = (h.detail ?? {}) as { reason?: string | null; to?: string };
                  return (
                    <li key={String(h.id)}>
                      <span className="font-medium">{ACTION_LABEL[h.action] ?? h.action}</span>
                      {h.adminId ? ` by ${admins.get(h.adminId) ?? "admin"}` : ""}
                      <span className="block text-muted-foreground">
                        {h.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}
                        {detail.reason ? ` · ${detail.reason}` : ""}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
