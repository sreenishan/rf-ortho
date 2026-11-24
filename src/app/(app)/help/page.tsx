import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen, CalendarCheck2, ClipboardList, Keyboard, LifeBuoy, Receipt, ScanLine, Settings, ShieldCheck, Stethoscope, UserPlus,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth/session";
import { roleLabel } from "@/lib/rbac";
import { PageHeader, Pill } from "@/components/patterns/misc";

export const metadata: Metadata = { title: "Help & guide" };

type Guide = {
  id: string;
  title: string;
  icon: LucideIcon;
  /** Roles this workflow is for; everyone can still read every section. */
  roles: Role[];
  steps: React.ReactNode[];
  tip?: React.ReactNode;
};

const ALL: Role[] = ["DOCTOR", "ASSISTANT", "FRONT_DESK"];

const GUIDES: Guide[] = [
  {
    id: "setup",
    title: "First day: set up the clinic",
    icon: Settings,
    roles: ["DOCTOR"],
    steps: [
      <>Open <L href="/settings/clinic">Settings → Clinic &amp; letterhead</L>: add the full address, phone and logo. They print on every prescription and receipt.</>,
      <>Add your consultation fees on the same page; the front desk picks from them when issuing a receipt.</>,
      <>Add your team in <L href="/settings/users">Settings → Users &amp; roles</L>. Each person gets their own sign-in and sees only what their role allows.</>,
      <>Optional: pin frequent diagnoses and medicine sets in <L href="/settings/favourites">My favourites</L> to fill a consult in a few taps.</>,
    ],
    tip: <>The “Set up your clinic” checklist on Today ticks itself off as you go.</>,
  },
  {
    id: "register",
    title: "Register a patient and give a token",
    icon: UserPlus,
    roles: ALL,
    steps: [
      <>Press <K>N</K> or <L href="/patients/new">New patient</L>. Name, age or date of birth, sex and mobile are enough to start.</>,
      <>Record consent for treatment and data processing (required by the DPDP Act) and register.</>,
      <>Add the patient to today’s queue to issue a token. Returning patients: search by name, mobile or UHID with <K>Ctrl K</K> and use <b>Add to queue</b> on Today.</>,
    ],
    tip: <>The UHID (for example RFO-000123) is the patient’s permanent ID: write it on files and X-ray envelopes.</>,
  },
  {
    id: "queue",
    title: "Run today’s queue",
    icon: CalendarCheck2,
    roles: ALL,
    steps: [
      <><L href="/today">Today</L> shows who is waiting, in consult and seen, with waiting times.</>,
      <>Doctors press <b>Start consult</b> on the next token; the waiting-room screen updates by itself.</>,
      <>Put the <L href="/display">Clinic display</L> on a TV in the waiting room to show the current and next tokens.</>,
    ],
  },
  {
    id: "consult",
    title: "Consult and prescribe",
    icon: Stethoscope,
    roles: ["DOCTOR", "ASSISTANT"],
    steps: [
      <>Pick the region and side, the chief complaint, and tap the body diagram to mark the site.</>,
      <>Fill the examination (pain score, range of movement, special tests), then add the diagnosis: search ICD-10 or tap a favourite.</>,
      <>Add medicines, investigations, advice and the review date. Exercise handouts are suggested from the diagnosis.</>,
      <>Everything saves as you type. The live preview on the right is exactly what prints.</>,
      <>Doctor: <b>Sign &amp; finish</b>, then <b>Print</b> the prescription, or send it on <b>WhatsApp</b> once WhatsApp is connected for your clinic. Signed visits are locked; use <b>Amend</b> to correct one.</>,
    ],
    tip: <>Assistants can prepare the consult; only the doctor can sign it or advise surgery.</>,
  },
  {
    id: "imaging",
    title: "X-rays: upload, compare, measure",
    icon: ScanLine,
    roles: ["DOCTOR", "ASSISTANT"],
    steps: [
      <>On the patient record open <b>Imaging</b> and use <b>Add imaging</b>: photograph the film with the phone camera or pick files. Location data is removed from photos automatically.</>,
      <>Tap two images to compare side by side; pinch or scroll to zoom. With link on, both images zoom together.</>,
      <>Measure lines and angles; use the two-line angle for Cobb or limb alignment, and calibrate on a marker of known size to read millimetres. Measurements are saved with the study.</>,
    ],
  },
  {
    id: "surgery",
    title: "Surgery: from advice to follow-up",
    icon: ClipboardList,
    roles: ["DOCTOR", "ASSISTANT"],
    steps: [
      <>In a consult, the doctor uses <b>Advise surgery</b>. The case appears on the <L href="/surgeries">Surgeries</L> board under Advised.</>,
      <>Work through the pre-op checklist, print the consent form (English or Hindi) and mark it signed.</>,
      <>Drag the card to Scheduled, then Done. Marking it done creates the follow-up visits automatically.</>,
      <>Write the op note from a template, log implants (photograph the sticker), then record outcomes and any complications.</>,
    ],
    tip: <>Outcome questionnaires can be filled on a clinic tablet, or sent to the patient on WhatsApp once it is connected. Results feed the <L href="/dashboard">Dashboard</L>.</>,
  },
  {
    id: "billing",
    title: "Receipts and follow-up bookings",
    icon: Receipt,
    roles: ALL,
    steps: [
      <>Issue a fee receipt from Today or the patient record (<b>Receipt</b>). Choose the fee and payment mode (cash, UPI or card); it prints as a PDF.</>,
      <>Book the next visit with <b>Book</b> on the patient record, or <b>Book appointment</b> on the <L href="/appointments">Appointments</L> calendar. Once WhatsApp is connected, a reminder goes out the day before.</>,
      <>A wrong receipt is voided, never deleted, so the day’s totals stay auditable.</>,
    ],
  },
];

const SHORTCUTS: [string, string][] = [
  ["Ctrl K", "Search patients and actions"],
  ["N", "New patient"],
  ["G then T", "Today"],
  ["G then P", "Patients"],
  ["G then A", "Appointments"],
  ["G then S", "Surgeries"],
  ["G then D", "Dashboard (doctors)"],
  ["G then O", "WhatsApp outbox"],
  ["[", "Collapse or expand the sidebar"],
];

export default async function HelpPage() {
  const { user } = await requireUser();
  const mine = GUIDES.filter((g) => g.roles.includes(user.role));
  const others = GUIDES.filter((g) => !g.roles.includes(user.role));

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title="Help & guide"
        subtitle={<>How RF Health Ortho works for your role ({roleLabel[user.role]}). Each section is a few minutes’ read.</>}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid min-w-0 gap-4">
          {[...mine, ...others].map((g) => (
            <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className="surface scroll-mt-24 p-4 md:p-5">
              <header className="flex flex-wrap items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-brand" aria-hidden>
                  <g.icon className="size-[18px]" strokeWidth={1.75} />
                </span>
                <h2 id={`${g.id}-title`} className="min-w-0 flex-1 text-base font-semibold tracking-tight">{g.title}</h2>
                {g.roles.length < ALL.length && <Pill>{g.roles.map((r) => roleLabel[r]).join(" · ")}</Pill>}
              </header>
              <ol className="mt-4 grid gap-2.5">
                {g.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-caption font-semibold text-foreground" aria-hidden>
                      {i + 1}
                    </span>
                    <p className="min-w-0 pt-0.5">{s}</p>
                  </li>
                ))}
              </ol>
              {g.tip && <p className="mt-4 rounded-lg bg-surface-sunken px-3 py-2 text-caption text-muted-foreground">{g.tip}</p>}
            </section>
          ))}
        </div>

        <aside className="grid content-start gap-4">
          <nav aria-label="Guide sections" className="surface p-4 lg:sticky lg:top-[calc(var(--header-h)+1rem)]">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><BookOpen className="size-4 text-brand" aria-hidden /> In this guide</h2>
            <ul className="mt-2 grid gap-0.5">
              {[...mine, ...others].map((g) => (
                <li key={g.id}>
                  <a href={`#${g.id}`} className="flex min-h-9 items-center rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground coarse:min-h-11">
                    {g.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <section aria-labelledby="keys-title" className="surface hidden p-4 md:block">
            <h2 id="keys-title" className="flex items-center gap-2 text-sm font-semibold"><Keyboard className="size-4 text-brand" aria-hidden /> Keyboard shortcuts</h2>
            <dl className="mt-3 grid gap-2">
              {SHORTCUTS.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3 text-sm">
                  <dt><K>{k}</K></dt>
                  <dd className="text-right text-muted-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="privacy-title" className="surface p-4">
            <h2 id="privacy-title" className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-brand" aria-hidden /> Patient data</h2>
            <ul className="mt-2 grid gap-1.5 text-caption text-muted-foreground">
              <li>Stored in India (Mumbai) and encrypted.</li>
              <li>Views and changes are logged; doctors can see who opened a record in its access log.</li>
              <li>Nothing is ever hard-deleted; mistakes are corrected or voided.</li>
              <li>Sign out on shared computers; sessions end when the browser closes unless “Remember me” is on.</li>
            </ul>
          </section>

          <section aria-labelledby="support-title" className="surface p-4">
            <h2 id="support-title" className="flex items-center gap-2 text-sm font-semibold"><LifeBuoy className="size-4 text-brand" aria-hidden /> Need help?</h2>
            <p className="mt-2 text-caption text-muted-foreground">
              Questions or something not working? Reply to your account-approval email with a screenshot. Please don’t include patient names or details.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function L({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="font-medium text-brand underline-offset-4 hover:underline">{children}</Link>;
}

function K({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-meta text-foreground">{children}</kbd>;
}
