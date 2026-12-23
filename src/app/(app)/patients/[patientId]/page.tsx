import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Phone, ShieldCheck, ShieldAlert, Shield, FileImage } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getPatientProfile, type PatientProfile } from "@/features/patients/queries";
import { getPatientAlerts } from "@/features/patients/alerts";
import { PatientBanner } from "@/components/patient/patient-banner";
import { formatDay, formatDayShort, relativeDays } from "@/lib/dates";
import { SectionCard } from "@/components/patterns/section-card";
import { EmptyState, Pill, Progress, SEX_SHORT, SIDE_SHORT } from "@/components/patterns/misc";
import { FOLLOW_UP_LABEL, SURGERY_STATUS_LABEL } from "@/clinical/procedures";
import { Timeline } from "./timeline";
import { ProfileActions } from "./profile-actions";
import { BillingCard, BillingProvider } from "./billing-provider";
import { getFees, listReceipts, upcomingAppointments } from "@/features/billing/queries";
import { listInsurance } from "@/features/patients/insurance-queries";
import { InsuranceSection } from "./insurance-section";

// Title stays generic: patient names must not leak into browser history, tab titles or screenshots of the tab bar.
export const metadata: Metadata = { title: "Patient" };

const maskMobile = (m: string) => `${m.slice(0, 2)}••• ••${m.slice(-3)}`;
const maskAbha = (a: string) => `••-••••-••••-${a.slice(-4)}`;

export default async function PatientPage({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  const { user, ctx } = await requireUser();
  const profile = await getPatientProfile(ctx, patientId);
  const { patient } = profile;
  const [fees, receipts, upcoming, alerts, insurance] = await Promise.all([
    getFees(ctx),
    listReceipts(ctx, patient.id),
    upcomingAppointments(ctx, patient.id),
    getPatientAlerts(ctx, profile),
    listInsurance(ctx, patient.id),
  ]);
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

  return (
    <BillingProvider data={billing}>
      <div className="pb-16 md:pb-0">
        <Link href="/patients" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" strokeWidth={1.75} /> Patients
        </Link>

        <PatientBanner
          name={patient.name}
          ageSex={`${patient.age ?? "—"} y · ${SEX_SHORT[patient.sex] ?? ""}`}
          uhid={patient.uhid}
          className="mb-5 md:mb-6"
          meta={[
            <a
              key="tel"
              href={`tel:+91${patient.mobile}`}
              title="Call patient"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md hover:text-foreground coarse:min-h-11"
            >
              <Phone className="size-3.5" strokeWidth={1.75} aria-hidden /> {maskMobile(patient.mobile)}
            </a>,
            patient.abhaNumber ? (
              <span key="abha" className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-success" strokeWidth={1.75} aria-hidden /> ABHA {maskAbha(patient.abhaNumber)}
              </span>
            ) : (
              <span key="abha" className="inline-flex items-center gap-1.5">
                <ShieldAlert className="size-3.5" strokeWidth={1.75} aria-hidden /> No ABHA
              </span>
            ),
            ...(insurance.some((p) => p.isActive)
            ? [<span key="ins" className="inline-flex items-center gap-1.5 text-success"><Shield className="size-3.5" strokeWidth={2} aria-hidden /> Insured</span>]
            : []),
          ...(patient.preferredLanguage === "hi" ? [<span key="lang" lang="hi">हिन्दी</span>] : []),
          ]}
          alerts={alerts}
          actions={<ProfileActions profile={profile} role={user.role} userId={user.id} />}
        />

        <div className="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] xl:grid-cols-[320px_minmax(0,1fr)_360px]">
          {/* Summary column: first on phones, right on laptops, left on big monitors */}
          <aside aria-label="Patient summary" className="grid min-w-0 grid-cols-1 gap-4 lg:col-start-2 lg:row-start-1 xl:col-start-1">
            {profile.clinical && <Problems profile={profile} />}
            <Surgeries profile={profile} />
            <BillingCard data={billing} />
            <InsuranceSection
              patientId={patient.id}
              patientName={patient.name}
              policies={insurance}
              canEdit
            />
            <Details profile={profile} />
          </aside>

          <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 xl:col-start-2">
            <Timeline events={profile.events} patientId={patient.id} />
          </div>

          {profile.clinical && (
            /* Imaging: after the timeline on phones, under the summary on laptops, its own column on big monitors */
            <aside aria-label="Imaging" className="min-w-0 lg:col-start-2 lg:row-start-2 xl:col-start-3 xl:row-span-2 xl:row-start-1">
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
            <li key={p.code} className="flex items-baseline gap-2.5">
              <span className="num w-14 shrink-0 text-caption font-semibold text-ink">{p.code}</span>
              <span className="min-w-0 text-sm font-medium">{p.label}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-4 border-t bg-surface-sunken px-4 py-2.5 text-sm text-muted-foreground md:px-5">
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
                <span className="min-w-0 text-sm font-semibold">{s.procedureName}{SIDE_SHORT[s.side] ? ` · ${SIDE_SHORT[s.side]}` : ""}</span>
                <Pill dot tone={s.status === "DONE" || s.status === "FOLLOW_UP" ? "success" : s.status === "CANCELLED" || s.status === "CLOSED" ? "neutral" : "brand"}>
                  {SURGERY_STATUS_LABEL[s.status]}
                </Pill>
              </div>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                {s.hospital}
                {s.actualDate ? (
                  <> · operated <span className="num">{formatDay(new Date(s.actualDate))}</span></>
                ) : s.plannedDate ? (
                  <> · planned <span className="num">{formatDay(new Date(s.plannedDate))}</span></>
                ) : null}
              </p>
              {["ADVISED", "PRE_OP", "SCHEDULED"].includes(s.status) && (
                <div className="mt-2 flex items-center gap-2">
                  <Progress value={s.checklistPct} tone={s.checklistPct === 100 ? "success" : "warning"} label="Pre-op checklist" />
                  <span className="num text-caption text-muted-foreground">{s.checklistPct}%</span>
                </div>
              )}
              {s.nextFollowUp && (
                <p className="mt-1 text-sm">
                  <span className="text-muted-foreground">Next:</span> {FOLLOW_UP_LABEL[s.nextFollowUp.kind]} · <span className="num font-medium">{relativeDays(new Date(s.nextFollowUp.dueOn))}</span>
                </p>
              )}
              {s.implants > 0 && <p className="mt-1 text-sm text-subtle-foreground"><span className="num">{s.implants}</span> implants logged</p>}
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
    ["Mobile", <a key="mobile" href={`tel:+91${p.mobile}`} className="num inline-flex items-center hover:underline coarse:min-h-11">{p.mobile.replace(/(\d{5})(\d{5})/, "$1 $2")}</a>],
    ["Date of birth", p.dob ? `${formatDay(new Date(p.dob))}${p.dobIsEstimated ? " (estimated)" : ""}` : "—"],
    ["Alternate mobile", p.altMobile ?? "—"],
    ["Address", [p.address, p.city, p.pincode].filter(Boolean).join(", ") || "—"],
    ["ABHA", p.abhaNumber ? <span key="abha" className="num">{p.abhaNumber}<br />{p.abhaAddress}</span> : "Not linked"],
    ["Language", p.preferredLanguage === "hi" ? "हिन्दी (Hindi)" : "English"],
    ["Consent", p.consent.capturedAt ? `${formatDay(new Date(p.consent.capturedAt))} · ${p.consent.version}` : "Not recorded"],
    ["Registered", formatDay(new Date(p.createdAt))],
  ];
  return (
    <SectionCard title="Details">
      <dl className="grid gap-3 px-4 py-4 md:px-5">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-baseline gap-3">
            <dt className="kv-label">{k}</dt>
            <dd className="kv-value break-words">{v}</dd>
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
      action={<Link href={`/patients/${profile.patient.id}/imaging`} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">Compare</Link>}
    >
      {imgs.length === 0 ? (
        <EmptyState icon={FileImage} title="No images yet" />
      ) : (
        <ul className="grid grid-cols-3 gap-2 p-3 md:grid-cols-4 lg:grid-cols-3">
          {imgs.slice(0, 12).map((t, i) => (
            <li key={`${t.id}-${i}`}>
              <Link href={`/patients/${profile.patient.id}/imaging?study=${t.id}`} className="block">
                {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL */}
                <img src={t.url} alt="" loading="lazy" className="aspect-[9/11] w-full rounded-md border bg-black object-cover" />
                <span className="num mt-1 block text-center text-caption text-subtle-foreground">{formatDayShort(new Date(t.at))}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
