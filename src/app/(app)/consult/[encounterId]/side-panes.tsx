"use client";

import Link from "next/link";
import { History } from "lucide-react";
import { EmptyState, Pill, SIDE_SHORT } from "@/components/patterns/misc";
import { REGION_LABEL } from "@/clinical/templates";
import { formatClassification } from "@/clinical/fractures";
import type { Finding } from "@/clinical/summary";
import type { ConsultDraft } from "@/features/encounters/schema";
import type { ConsultData } from "@/features/encounters/queries";

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** Live preview of what will print — doubles as the consult summary. */
export function RxPreview({
  draft, findings, patient, clinicLine, doctorName, date,
}: {
  draft: ConsultDraft;
  findings: Finding[];
  patient: ConsultData["patient"];
  clinicLine: string;
  doctorName: string;
  date: string;
}) {
  const followUp = draft.rx.followUpDays
    ? dayFmt.format(new Date(new Date(date).getTime() + draft.rx.followUpDays * 86_400_000))
    : null;
  const abnormal = findings.filter((f) => f.abnormal || f.label.startsWith("Pain"));
  return (
    <article aria-label="Prescription preview" className="rounded-xl border bg-card p-4 text-[0.9375rem] shadow-sm md:p-5">
      <header className="flex items-start justify-between gap-2 border-b-2 border-brand pb-2">
        <div>
          <div className="font-semibold text-brand">{clinicLine}</div>
          <div className="text-caption text-subtle-foreground">{doctorName}</div>
        </div>
        <span className="num text-caption text-subtle-foreground">{dayFmt.format(new Date(date))}</span>
      </header>
      <p className="mt-2 text-sm">
        <span className="font-semibold">{patient.name}</span>{" "}
        <span className="num text-muted-foreground">{patient.age ?? "—"}/{patient.sex[0]} · {patient.uhid}</span>
      </p>

      <Block title="Complaint">
        {[REGION_LABEL[draft.region], draft.side && SIDE_SHORT[draft.side], draft.chiefComplaint].filter(Boolean).join(" · ") || <Empty />}
      </Block>
      {abnormal.length > 0 && (
        <Block title="Examination">
          <ul className="flex flex-wrap gap-1">
            {abnormal.slice(0, 8).map((f, i) => (
              <li key={i} className="rounded bg-warning-subtle px-1.5 py-0.5 text-sm text-warning">
                {f.label}: <span className="num">{f.value}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}
      <Block title="Diagnosis">
        {draft.diagnoses.length ? (
          <ul className="grid gap-0.5">
            {draft.diagnoses.map((d) => (
              <li key={d.icd10Code}>
                <span className="font-mono text-sm text-brand">{d.icd10Code}</span> {d.icd10Label}
                {d.classificationSystem && <span className="font-semibold"> · {formatClassification(d.classificationSystem, d.classificationCode)}</span>}
              </li>
            ))}
          </ul>
        ) : <Empty text="Add a diagnosis" />}
      </Block>
      <Block title="℞">
        {draft.rx.items.length ? (
          <ol className="grid gap-1.5">
            {draft.rx.items.map((it, i) => (
              <li key={`${it.drug}-${i}`} className="grid grid-cols-[18px_minmax(0,1fr)] gap-1">
                <span className="num text-subtle-foreground">{i + 1}.</span>
                <span>
                  <span className="font-medium">{it.form} {it.drug}</span> {it.strength && <span className="text-muted-foreground">{it.strength}</span>}
                  <span className="num block text-sm text-muted-foreground">
                    {it.dose} · <span className="font-semibold text-foreground">{it.frequency}</span> · {it.timing} · {it.durationDays} d
                  </span>
                </span>
              </li>
            ))}
          </ol>
        ) : <Empty text="No medicines" />}
      </Block>
      {draft.rx.investigations.length > 0 && (
        <Block title="Investigations">{draft.rx.investigations.map((i) => i.name).join(" · ")}</Block>
      )}
      {draft.rx.advice && <Block title="Advice"><p className="whitespace-pre-line text-sm">{draft.rx.advice}</p></Block>}
      {followUp && <Block title="Review"><span className="font-semibold">{followUp}</span></Block>}
    </article>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-3">
      <h3 className="eyebrow mb-1">{title}</h3>
      {children}
    </section>
  );
}

function Empty({ text = "—" }: { text?: string }) {
  return <span className="text-sm text-subtle-foreground">{text}</span>;
}

/** Left pane on big screens: earlier visits and imaging for context. */
export function PastVisits({ data }: { data: ConsultData }) {
  return (
    <div className="grid gap-4">
      {data.activeCases.length > 0 && (
        <section className="rounded-xl border bg-card p-4">
          <h2 className="eyebrow mb-2">Surgical cases</h2>
          <ul className="grid gap-1.5">
            {data.activeCases.map((c) => (
              <li key={c.id}>
                <Link href={`/surgeries/${c.id}`} className="flex items-center justify-between gap-2 hover:underline">
                  <span className="truncate font-medium">{c.procedureName}{SIDE_SHORT[c.side] ? ` · ${SIDE_SHORT[c.side]}` : ""}</span>
                  <Pill tone="brand">{c.status.replace("_", "-").toLowerCase()}</Pill>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {data.imaging.length > 0 && (
        <section className="rounded-xl border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="eyebrow">Imaging</h2>
            <Link href={`/patients/${data.patient.id}/imaging`} className="text-sm font-medium text-brand hover:underline">Compare</Link>
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {data.imaging.map((im) => (
              <li key={im.id}>
                <Link href={`/patients/${data.patient.id}/imaging?study=${im.id}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL */}
                  <img src={im.url} alt="" className="aspect-[9/11] w-full rounded-md bg-black object-cover" loading="lazy" />
                </Link>
                <span className="num block text-center text-caption text-subtle-foreground">{dayFmt.format(new Date(im.takenOn)).replace(/ \d{4}$/, "")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="rounded-xl border bg-card">
        <h2 className="eyebrow px-4 pt-4">Previous visits</h2>
        {data.pastVisits.length === 0 ? (
          <EmptyState icon={History} title="First visit" className="py-6" />
        ) : (
          <ol className="divide-y">
            {data.pastVisits.map((v) => (
              <li key={v.id} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{v.region ? REGION_LABEL[v.region] : "Visit"}{v.side && SIDE_SHORT[v.side] ? ` · ${SIDE_SHORT[v.side]}` : ""}</span>
                  <span className="num shrink-0 text-caption text-subtle-foreground">{dayFmt.format(new Date(v.at))}</span>
                </div>
                {v.diagnoses.map((d, i) => <p key={i} className="text-sm">{d}</p>)}
                {v.findings.length > 0 && (
                  <p className="mt-1 text-sm text-warning">{v.findings.map((f) => `${f.label} ${f.value}`).join(" · ")}</p>
                )}
                {v.rx.length > 0 && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">℞ {v.rx.join(", ")}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
