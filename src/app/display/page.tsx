import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ClipboardList, MonitorPlay, Stethoscope } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { Logo } from "@/components/shell/logo";

export const metadata: Metadata = { title: "Clinic display" };

const MODES = [
  {
    href: "/display/queue",
    title: "Waiting-room queue",
    body: "Now serving and next tokens for each doctor, in English and Hindi. Shows first name and initial only.",
    icon: MonitorPlay,
  },
  {
    href: "/display/ot",
    title: "Staff surgery board",
    body: "Today’s operations with checklist, consent and implants, the next 7 days, and pre-op alerts. For staff areas only.",
    icon: Stethoscope,
  },
];

export default async function DisplayHome() {
  await requireUser();
  return (
    <main className="tv flex flex-col items-center justify-center gap-[3vw] px-6 py-12">
      <div className="flex items-center gap-4">
        <Logo className="size-14 [&_svg]:size-8" />
        <div>
          <h1 className="tv-h1">Clinic display</h1>
          <p className="tv-body text-[var(--tv-muted)]">Open on the TV browser, then choose full screen.</p>
        </div>
      </div>
      <ul className="grid w-full max-w-[1800px] gap-[2vw] md:grid-cols-2">
        {MODES.map((m) => (
          <li key={m.href}>
            <Link
              href={m.href}
              className="flex h-full flex-col gap-[1vw] rounded-[1.4vw] border border-[var(--tv-line)] bg-[var(--tv-panel)] p-[2.4vw] transition-colors hover:border-[var(--tv-accent)] focus-visible:border-[var(--tv-accent)]"
            >
              <m.icon className="size-[clamp(2.5rem,3vw,6rem)] text-[var(--tv-accent)]" />
              <span className="tv-h2">{m.title}</span>
              <span className="tv-body text-[var(--tv-muted)]">{m.body}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-6">
        <Link href="/today" className="tv-small flex min-h-11 items-center gap-2 text-[var(--tv-muted)] hover:text-[var(--tv-text)]">
          <ArrowLeft className="size-[1.2em]" /> Back to the app
        </Link>
        <span className="tv-small flex items-center gap-2 text-[var(--tv-muted)]">
          <ClipboardList className="size-[1.2em]" /> Tip: sign in on the TV once with a front-desk account; the session lasts the OPD day.
        </span>
      </div>
    </main>
  );
}
