import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Phone, ShieldCheck, ShieldAlert, MessageCircleOff, FileImage } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getPatientProfile, type PatientProfile } from "@/features/patients/queries";
import { formatDay, formatDayShort, relativeDays } from "@/lib/dates";
import { SectionCard } from "@/components/patterns/section-card";
import { EmptyState, Pill, Progress, SEX_SHORT, SIDE_SHORT } from "@/components/patterns/misc";
import { FOLLOW_UP_LABEL, SURGERY_STATUS_LABEL } from "@/clinical/procedures";
import { Timeline } from "./timeline";
import { ProfileActions } from "./profile-actions";
import { BillingCard, BillingProvider } from "./billing-provider";
import { getFees, listReceipts, upcomingAppointments } from "@/features/billing/queries";

// Title stays generic: patient names must not leak into browser history, tab titles or screenshots of the tab bar.
export const metadata: Metadata = { title: "Patient" };

export default async function PatientPage({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  const { user, ctx } = await requireUser();
  const profile = await getPatientProfile(ctx, patientId);
  const { patient } = profile;
  const [fees, receipts, upcoming] = await Promise.all([getFees(ctx), listReceipts(ctx, patient.id), upcomingAppointments(ctx, patient.id)]);
  const billing = {
    patient: { id: patient.id, name: patient.name, consentWhatsApp: patient.consent.whatsApp },
    doctors: profile.doctors,
    defaultDoctorId: user.role === "DOCTOR" ? user.id : undefined,
    suggestedFollowUp: profile.suggestedFollowUp,
    fees,
    todayAppt: profile.todayAppt ? { id: profile.todayAppt.id, kind: profile.todayAppt.kind } : null,
    upcoming,
    receipts,
  };
  const initials = patient.name.split(" ").map((w) => w[0]).slice(0, 2).join("");

  return (
    <BillingProvider data={billing}>
      <div className="pb-16 md:pb-0">
        <Link href="/patients" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" /> Patients
        </Link>

        {/* Header */}
        <header className="mb-5 flex flex-col gap-4 rounded-xl border bg-card p-4 md:mb-6 md:p-6 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-lg font-semibold text-brand" aria-hidden>
              {initials}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-semibold">{patient.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                <span className="num">
                  {patient.age ?? "—"} y · {SEX_SHORT[patient.sex]}
                </span>
                <span className="num font-mono text-sm">{patient.uhid}</span>
                <a href={`tel:+91${patient.mobile}`} className="num inline-flex min-h-8 items-center gap-1 hover:text-foreground coarse:min-h-11">
                  <Phone className="size-3.5" /> {patient.mobile.replace(/(\d{5})(\d{5})/, "$1 $2")}
                </a>
                {patient.abhaNumber ? (
                  <Pill tone="success"><ShieldCheck className="size-3.5" /> ABHA</Pill>
                ) : (
                  <Pill><ShieldAlert className="size-3.5" /> No ABHA</Pill>
                )}
                {!patient.consent.whatsApp && <Pill tone="warning"><MessageCircleOff className="size-3.5" /> No WhatsApp</Pill>}
                {patient.preferredLanguage === "hi" && <Pill>हिन्दी</Pill>}
              </div>
            </div>
          </div>
          <ProfileActions profile={profile} role={user.role} userId={user.id} />
        </header>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[320px_minmax(0,1fr)_360px]">
          {/* Summary column: first on phones, right on laptops, left on big monitors */}
          <aside className="grid min-w-0 grid-cols-1 gap-4 lg:col-start-2 lg:row-start-1 xl:col-start-1">
            {profile.clinical && <Problems profile={profile} />}
            <Surgeries profile={profile} />
            <BillingCard data={billing} />
            <Details profile={profile} />
          </aside>

          <div className="min-w-0 lg:col-start-1 lg:row-start-1 xl:col-start-2">
            <Timeline events={profile.events} patientId={patient.id} />
          </div>

          {profile.clinical && (
            <aside className="hidden min-w-0 xl:col-start-3 xl:row-start-1 xl:block">
              <ImagingStrip profile={profile} />
            </aside>
          )}
        </div>
      </div>
    </BillingProvider>
  );
}

function Problems({ profile }: { profile: PatientProfile }) {
  return (
    <SectionCard title="Last diagnosis" count={profile.activeProblems.length || undefined}>
      {profile.activeProblems.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted-foreground md:px-5">No signed consult yet.</p>
      ) : (
        <ul className="grid gap-2 px-4 py-4 md:px-5">
          {profile.activeProblems.map((p) => (
            <li key={p.code} className="flex items-baseline gap-2">
              <span className="font-mono text-sm text-brand">{p.code}</span>
              <span>{p.label}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-4 border-t px-4 py-3 text-sm text-muted-foreground md:px-5">
        <span><span className="num font-semibold text-foreground">{profile.visitCount}</span> visits</span>
        <span><span className="num font-semibold text-foreground">{profile.imagingCount}</span> images</span>
      </div>
    </SectionCard>
  );
}

function Surgeries({ profile }: { profile: PatientProfile }) {
  if (!profile.surgeries.length) return null;
  return (
    <SectionCard title="Surgical cases" count={profile.surgeries.length}>
      <ul className="divide-y">
        {profile.surgeries.map((s) => (
          <li key={s.id}>
            <Link href={`/surgeries/${s.id}`} className="block px-4 py-3 hover:bg-muted/50 md:px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{s.procedureName}{SIDE_SHORT[s.side] ? ` · ${SIDE_SHORT[s.side]}` : ""}</span>
                <Pill tone={s.status === "DONE" || s.status === "FOLLOW_UP" ? "success" : "brand"}>{SURGERY_STATUS_LABEL[s.status]}</Pill>
              </div>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                {s.hospital}
                {s.actualDate ? ` · operated ${formatDay(new Date(s.actualDate))}` : s.plannedDate ? ` · planned ${formatDay(new Date(s.plannedDate))}` : ""}
              </p>
              {["ADVISED", "PRE_OP", "SCHEDULED"].includes(s.status) && (
                <div className="mt-2 flex items-center gap-2">
                  <Progress value={s.checklistPct} tone={s.checklistPct === 100 ? "success" : "warning"} label="Pre-op checklist" />
                  <span className="num text-caption text-muted-foreground">{s.checklistPct}%</span>
                </div>
              )}
              {s.nextFollowUp && (
                <p className="mt-1 text-sm">
                  Next: {FOLLOW_UP_LABEL[s.nextFollowUp.kind]} · <span className="font-medium">{relativeDays(new Date(s.nextFollowUp.dueOn))}</span>
                </p>
              )}
              {s.implants > 0 && <p className="mt-1 text-sm text-subtle-foreground">{s.implants} implants logged</p>}
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

function Details({ profile }: { profile: PatientProfile }) {
  const p = profile.patient;
  const rows: [string, React.ReactNode][] = [
    ["Date of birth", p.dob ? `${formatDay(new Date(p.dob))}${p.dobIsEstimated ? " (estimated)" : ""}` : "—"],
    ["Alternate mobile", p.altMobile ?? "—"],
    ["Address", [p.address, p.city, p.pincode].filter(Boolean).join(", ") || "—"],
    ["ABHA", p.abhaNumber ? <span key="abha" className="num">{p.abhaNumber}<br />{p.abhaAddress}</span> : "Not linked"],
    ["Language", p.preferredLanguage === "hi" ? "हिन्दी (Hindi)" : "English"],
    ["Consent", p.consent.capturedAt ? `${formatDay(new Date(p.consent.capturedAt))} · ${p.consent.version}` : "Not recorded"],
    ["Registered", formatDay(new Date(p.createdAt))],
  ];
  return (
    <SectionCard title="Details" defaultOpen={false}>
      <dl className="grid gap-3 px-4 py-4 text-sm md:px-5">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[120px_minmax(0,1fr)] gap-2">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
    </SectionCard>
  );
}

function ImagingStrip({ profile }: { profile: PatientProfile }) {
  const imgs = profile.events.flatMap((e) => (e.type === "imaging" ? e.thumbs.filter((t) => t.mime.startsWith("image/")).map((t) => ({ ...t, id: e.id, at: e.at, phase: e.phase })) : []));
  return (
    <SectionCard
      title="Imaging"
      count={profile.imagingCount}
      action={<Link href={`/patients/${profile.patient.id}/imaging`} className="text-sm font-medium text-brand hover:underline">Compare</Link>}
    >
      {imgs.length === 0 ? (
        <EmptyState icon={FileImage} title="No images yet" />
      ) : (
        <ul className="grid grid-cols-3 gap-2 p-3">
          {imgs.slice(0, 12).map((t, i) => (
            <li key={`${t.id}-${i}`}>
              <Link href={`/patients/${profile.patient.id}/imaging?study=${t.id}`} className="block">
                {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL */}
                <img src={t.url} alt="" loading="lazy" className="aspect-[9/11] w-full rounded-lg bg-black object-cover" />
                <span className="num mt-1 block text-center text-caption text-subtle-foreground">{formatDayShort(new Date(t.at))}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
