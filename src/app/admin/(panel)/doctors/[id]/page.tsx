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
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden /> All doctors
      </Link>
      <header className="surface-soft mt-2 px-4 py-4 md:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{d.name}</h1>
          <StatusBadge status={d.accountStatus} />
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
          {d.username && <span className="num rounded-md bg-navy-subtle px-2 py-0.5 text-caption font-semibold tracking-wide text-navy">@{d.username}</span>}
          <span>{d.clinic.name}{d.clinic.city ? `, ${d.clinic.city}` : ""}</span>
        </p>
        {d.statusReason && <p className="mt-2 text-sm text-muted-foreground">Reason: {d.statusReason}</p>}
      </header>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="surface min-w-0 p-4 md:p-5">
          <h2 className="text-base font-semibold tracking-tight md:text-[1.0625rem]">Registration details</h2>
          <dl className="mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-y-3">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="kv-label max-sm:mt-2 sm:self-center">{k}</dt>
                <dd className="kv-value break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="grid content-start gap-6">
          <DoctorDecisions userId={d.id} status={d.accountStatus} username={d.username ?? ""} />
          <section className="surface p-4 md:p-5">
            <h2 className="text-base font-semibold tracking-tight md:text-[1.0625rem]">History</h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No decisions yet.</p>
            ) : (
              <ol className="mt-3 grid gap-3 border-l pl-4 text-sm">
                {history.map((h) => {
                  const detail = (h.detail ?? {}) as { reason?: string | null; to?: string };
                  return (
                    <li key={String(h.id)} className="relative before:absolute before:top-1.5 before:-left-[21px] before:size-2 before:rounded-full before:bg-navy before:content-['']">
                      <span className="font-medium">{ACTION_LABEL[h.action] ?? h.action}</span>
                      {h.adminId ? ` by ${admins.get(h.adminId) ?? "admin"}` : ""}
                      <span className="num block text-caption text-muted-foreground">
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
