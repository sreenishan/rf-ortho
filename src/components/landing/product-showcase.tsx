'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useScroll, useTransform } from 'framer-motion'
import { CalendarDays, FileText, LayoutDashboard, ListOrdered, ReceiptIndianRupee, Scissors, UserRound } from 'lucide-react'
import { useLandingMotion } from './motion-provider'
import { SectionHeading } from './section-heading'

/* Real screenshots of the app, taken from its demo clinic (npm run db:seed:history). */
const SCREENS = [
  { id: 'queue', name: 'Today', Icon: ListOrdered, text: 'The token queue, waiting times, surgeries due and money collected today.' },
  { id: 'patient', name: 'Patients', Icon: UserRound, text: 'One timeline per patient: visits, imaging, surgery and follow-ups.' },
  { id: 'appointments', name: 'Appointments', Icon: CalendarDays, text: 'The week at a glance, by doctor, with booked, waiting and seen patients.' },
  { id: 'prescription', name: 'Prescriptions', Icon: FileText, text: 'Tap a joint to start the consult. The prescription builds itself alongside.' },
  { id: 'billing', name: 'Billing', Icon: ReceiptIndianRupee, text: 'Pick the fees and how they paid: cash, UPI, debit card or credit card.' },
  { id: 'surgeries', name: 'Surgeries', Icon: Scissors, text: 'Every surgical case from advice to one-year follow-up on one board.' },
  { id: 'dashboard', name: 'Dashboard', Icon: LayoutDashboard, text: 'Operations, complications and outcomes over the past year.' },
] as const

const SECONDS = 5

export default function ProductShowcase() {
  const { motionOn } = useLandingMotion()
  const stage = useRef<HTMLDivElement>(null)
  const inView = useInView(stage, { amount: 0.4 })
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const playing = motionOn && inView && !paused
  const { scrollYProgress } = useScroll({ target: stage, offset: ['start end', 'end start'] })
  const rotateX = useTransform(scrollYProgress, [0, 0.45, 1], [16, 3, -5])
  const rotateY = useTransform(scrollYProgress, [0, 0.45, 1], [-7, -3, 2])

  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => setI((n) => (n + 1) % SCREENS.length), SECONDS * 1000)
    return () => clearTimeout(t)
  }, [playing, i])

  const screen = SCREENS[i]
  return (
    <section id="platform" className="relative overflow-hidden px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <SectionHeading title="A look at the real app">These are actual screens from RF Health Ortho, filled with demo patients.</SectionHeading>

        <div className="mb-10 flex gap-2 overflow-x-auto pb-2 scrollbar-none lg:justify-center" role="tablist" aria-label="App screens">
          {SCREENS.map(({ id, name, Icon }, n) => (
            <button
              key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={n === i} aria-controls="app-screen" onClick={() => { setI(n); setPaused(true) }}
              className={`relative flex min-h-11 shrink-0 items-center gap-2 overflow-hidden rounded-full border px-4 text-sm font-medium transition-colors ${n === i ? 'border-cyan-300/70 bg-cyan-400/15 text-white' : 'border-white/10 text-slate-300 hover:border-cyan-300/40 hover:text-white'}`}
            >
              <Icon className="size-4" strokeWidth={1.75} />{name}
              {n === i && playing && <motion.span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-cyan-300" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: SECONDS, ease: 'linear' }} />}
            </button>
          ))}
        </div>

        <div ref={stage} className="relative mx-auto max-w-5xl [perspective:1600px]" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPaused(true) }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPaused(false) }}>
          <div aria-hidden className="absolute inset-x-10 -bottom-8 h-24 rounded-full bg-cyan-500/30 blur-3xl" />
          <motion.div style={motionOn ? { rotateX, rotateY } : undefined} className="relative">
            <div className="lp-glass overflow-hidden rounded-2xl p-1.5 md:p-2.5">
              <div id="app-screen" role="tabpanel" aria-labelledby={`tab-${screen.id}`} className="relative aspect-[1440/900] overflow-hidden rounded-xl bg-[#0b0f14]">
                <AnimatePresence initial={false}>
                  <motion.img
                    key={screen.id} src={`/landing/app-${screen.id}.webp`} alt={`${screen.name} screen: ${screen.text}`} width={1440} height={900} loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover object-left-top"
                    initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.45, ease: 'easeOut' }}
                  />
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
          <div aria-hidden className="lp-glass lp-drift absolute -bottom-12 -left-10 hidden w-64 overflow-hidden rounded-xl p-1.5 xl:block" style={{ '--d': '4s', '--y': '-14px', '--x': '0px' } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/app-crop-rx.webp" alt="" loading="lazy" className="w-full rounded-lg" />
          </div>
          <div aria-hidden className="lp-glass lp-drift absolute -top-10 -right-12 hidden w-72 overflow-hidden rounded-xl p-1.5 xl:block" style={{ '--d': '5s', '--y': '16px', '--x': '0px' } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/app-crop-surgeries.webp" alt="" loading="lazy" className="w-full rounded-lg" />
          </div>
        </div>
        <p className="mx-auto mt-16 min-h-14 max-w-xl text-center text-lg text-slate-200">{screen.text}</p>
      </div>
    </section>
  )
}
