'use client'

import { BadgeCheck, Settings2, Stethoscope, UserPlus } from 'lucide-react'
import { Reveal, SectionHeading } from './section-heading'

const STEPS = [
  { Icon: UserPlus, title: 'Register', desc: 'Fill in your details and medical registration number, then confirm your email.' },
  { Icon: BadgeCheck, title: 'Get verified', desc: 'We check every doctor’s registration and email you when your account is approved.' },
  { Icon: Settings2, title: 'Set up your clinic', desc: 'Add your letterhead, consultation fees and staff. A checklist walks you through it.' },
  { Icon: Stethoscope, title: 'See patients', desc: 'Add the first patient to the queue and start the consult.' },
]

export default function LandingSteps() {
  return (
    <section id="how-it-works" className="relative px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <SectionHeading title="How to get started">Four steps from sign-up to your first consult.</SectionHeading>
        <ol className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ Icon, title, desc }, i) => (
            <li key={title}>
              <Reveal delay={i * 0.1} className="h-full">
                <div className="lp-card group h-full rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <div className="mb-6 flex items-center justify-between">
                    <span className="text-4xl font-bold text-cyan-300/80">{i + 1}</span>
                    <Icon className="size-6 text-teal-300 transition-transform duration-300 group-hover:scale-125" strokeWidth={1.75} />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{title}</h3>
                  <p className="mt-2 leading-relaxed text-slate-300">{desc}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
