'use client'

import { useRef, useState } from 'react'
import { motion, useMotionValueEvent, useScroll, useSpring } from 'framer-motion'
import { CalendarPlus, ClipboardCheck, ClipboardPlus, FileText, ReceiptIndianRupee, RefreshCcw, Stethoscope } from 'lucide-react'
import { useLandingMotion } from './motion-provider'
import { SectionHeading } from './section-heading'

const STEPS = [
  { name: 'Registration', Icon: ClipboardPlus, text: 'Add the patient once. They get a clinic ID that follows every visit.' },
  { name: 'Appointment', Icon: CalendarPlus, text: 'Book a day and the token is reserved, or add a walk-in to the queue.' },
  { name: 'Consultation', Icon: Stethoscope, text: 'Tap the joint on the body chart and its examination template opens.' },
  { name: 'Diagnosis', Icon: ClipboardCheck, text: 'The doctor records the diagnosis from an orthopaedic ICD-10 list.' },
  { name: 'Prescription', Icon: FileText, text: 'Add medicines from saved sets and print it on your letterhead.' },
  { name: 'Billing', Icon: ReceiptIndianRupee, text: 'Record the fee and how it was paid, then print the receipt.' },
  { name: 'Follow-up', Icon: RefreshCcw, text: 'Due follow-ups show up on Today, so no patient is forgotten.' },
]

export default function PatientJourney() {
  const { motionOn } = useLandingMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 45%'] })
  const line = useSpring(scrollYProgress, { stiffness: 90, damping: 24 })
  const [reached, setReached] = useState(-1)
  const [picked, setPicked] = useState<number | null>(null)
  useMotionValueEvent(scrollYProgress, 'change', (v) => setReached(Math.floor(v * STEPS.length + 0.02) - (v < 0.02 ? 1 : 0)))

  const lit = (i: number) => !motionOn || i <= reached
  return (
    <section id="journey" className="relative px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <SectionHeading title="One patient, start to finish">Each step picks up where the last one left off.</SectionHeading>
        <div ref={ref} className="relative">
          <div aria-hidden className="absolute top-7 bottom-7 left-7 w-px -translate-x-1/2 bg-white/10 lg:inset-x-[7.14%] lg:top-7 lg:bottom-auto lg:h-px lg:w-auto lg:translate-x-0">
            <motion.div className="h-full w-full origin-top bg-cyan-300 shadow-[0_0_12px_#22d3ee] lg:hidden" style={{ scaleY: motionOn ? line : 1 }} />
            <motion.div className="hidden h-full w-full origin-left bg-cyan-300 shadow-[0_0_12px_#22d3ee] lg:block" style={{ scaleX: motionOn ? line : 1 }} />
          </div>
          <ol className="relative grid grid-cols-1 gap-7 lg:grid-cols-7 lg:gap-3">
            {STEPS.map(({ name, Icon, text }, i) => (
              <li key={name}>
                <button type="button" aria-pressed={picked === i} onClick={() => setPicked(picked === i ? null : i)} className="group flex w-full items-start gap-5 text-left lg:flex-col lg:items-center lg:gap-4 lg:text-center">
                  <span className={`flex size-14 shrink-0 items-center justify-center rounded-full border-2 bg-[#071a33] transition-all duration-500 group-hover:scale-110 ${picked === i ? 'border-orange-300 text-orange-200 shadow-[0_0_26px_rgb(251_146_60/0.5)]' : lit(i) ? 'border-cyan-300 text-cyan-200 shadow-[0_0_24px_rgb(34_211_238/0.4)]' : 'border-slate-600 text-slate-400'}`}>
                    <Icon className="size-6" strokeWidth={1.75} />
                  </span>
                  <span className={`transition-opacity duration-500 ${lit(i) || picked === i ? 'opacity-100' : 'opacity-60'}`}>
                    <span className="block font-semibold text-white">{i + 1}. {name}</span>
                    <span className={`mt-1.5 block text-sm leading-relaxed ${picked === i ? 'text-white' : 'text-slate-300'}`}>{text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
