'use client'

import { CalendarClock, Dumbbell, FileText, ScanLine, Scissors, ShieldCheck, Smartphone, UsersRound, type LucideIcon } from 'lucide-react'
import { Reveal, SectionHeading } from './section-heading'

const FEATURES: { icon: LucideIcon; title: string; desc: string; wide?: boolean }[] = [
  { icon: Scissors, title: 'Surgery tracker', desc: 'Move each case from advised to pre-op, scheduled, done and follow-up. Checklists, consent, implants and op notes stay with the case.', wide: true },
  { icon: FileText, title: 'Digital prescriptions', desc: 'Branded PDFs with your letterhead, saved medicine sets and follow-up notes.' },
  { icon: CalendarClock, title: 'Queue and billing', desc: 'Tokens, bookings and walk-ins, with receipts for cash, UPI, debit and credit card payments.' },
  { icon: ScanLine, title: 'Imaging', desc: 'Keep X-rays and scans with the patient. Zoom in and mark up what you see.' },
  { icon: ShieldCheck, title: 'Insurance records', desc: 'Save the insurer, TPA, policy number, cover and expiry on the patient’s profile.' },
  { icon: Dumbbell, title: 'Exercise handouts', desc: 'Print illustrated home exercises with the prescription.' },
  { icon: UsersRound, title: 'Roles for your team', desc: 'Doctors, assistants and front desk each see what they need.' },
  { icon: Smartphone, title: 'Works on every screen', desc: 'Consult on a tablet, run the desk on a PC, check the day on your phone. There is a waiting-room TV display too.', wide: true },
]

export default function LandingFeatures() {
  return (
    <section id="features" className="relative px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <SectionHeading title="Made for how orthopaedic clinics work">From the first consultation to the one-year follow-up after surgery.</SectionHeading>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-5">
          {FEATURES.map(({ icon: Icon, title, desc, wide }, i) => (
            <Reveal key={title} delay={(i % 3) * 0.08} className={wide ? 'md:col-span-2' : ''}>
              <div className="lp-glass lp-card group h-full rounded-2xl p-6 hover:-translate-y-1.5">
                <span className="mb-5 flex size-12 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                  <Icon className="size-6" strokeWidth={1.75} />
                </span>
                <h3 className="text-lg font-semibold text-white">{title}</h3>
                <p className="mt-2 leading-relaxed text-slate-300">{desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
