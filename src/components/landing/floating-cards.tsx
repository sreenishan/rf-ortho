'use client'

import { useEffect, type ReactNode } from 'react'
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { BarChart3, CalendarClock, FileText, ScanLine, Users, type LucideIcon } from 'lucide-react'
import { useLandingMotion } from './motion-provider'

function Label({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <p className="flex items-center gap-1.5 text-xs font-medium text-cyan-200"><Icon className="size-3.5" strokeWidth={1.75} />{children}</p>
}

/* Demo clinic data only (the same made-up clinic as the screenshots further down the page). */
const QUEUE = (
  <>
    <Label icon={CalendarClock}>Today’s queue</Label>
    <p className="text-2xl leading-none font-bold text-white">3 <span className="text-xs font-normal text-slate-300">waiting</span></p>
    <p className="text-xs text-slate-300">Next: Fatima S., knee pain</p>
  </>
)

const RX = (
  <>
    <Label icon={FileText}>Prescription</Label>
    {[['Pantoprazole 40 mg', '1-0-0, 5 days'], ['Thiocolchicoside 4 mg', '1-0-1, 5 days'], ['Exercise handout', 'Attached']].map(([a, b]) => (
      <div key={a} className="text-xs leading-snug"><p className="text-slate-100">{a}</p><p className="text-slate-400">{b}</p></div>
    ))}
  </>
)

const PATIENTS = (
  <>
    <Label icon={Users}>Patients</Label>
    <p className="text-2xl leading-none font-bold text-white">40</p>
    <p className="text-xs text-slate-300">registered</p>
  </>
)

const XRAY = (
  <>
    <Label icon={ScanLine}>X-ray, left knee</Label>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/landing/knee-xray.webp" alt="Simulated knee X-ray" width={440} height={550} className="h-32 w-full rounded-lg object-cover" />
  </>
)

const BARS: [string, number][] = [['Knee', 12], ['Hip', 9], ['ACL', 5]]
const ANALYTICS = (
  <>
    <Label icon={BarChart3}>Operations</Label>
    {BARS.map(([name, n], i) => (
      <div key={name} className="flex items-center gap-2 text-xs text-slate-300">
        <span className="w-8">{name}</span>
        <span className="h-1.5 flex-1 rounded-full bg-white/10">
          <motion.span className="block h-full origin-left rounded-full bg-linear-to-r from-teal-400 to-cyan-300" style={{ width: `${(n / 12) * 100}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.9, delay: 1 + i * 0.15 }} />
        </span>
        <span className="w-4 text-right text-white">{n}</span>
      </div>
    ))}
  </>
)

function FloatingCard({ i, duration, children }: { i: number; duration: number; children: ReactNode }) {
  const { motionOn } = useLandingMotion()
  return (
    <motion.div initial={{ opacity: 0, y: 20, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.6, delay: 0.4 + i * 0.12, ease: 'easeOut' }}>
      <motion.div key={String(motionOn)} animate={motionOn ? { y: [0, -9, 0], rotate: [0, i % 2 ? -0.8 : 0.8, 0] } : undefined} transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}>
        <div className="lp-glass lp-card pointer-events-auto space-y-2 rounded-2xl p-3.5 hover:scale-[1.03]">{children}</div>
      </motion.div>
    </motion.div>
  )
}

function useParallax(source: MotionValue<number>, depth: number) {
  return useSpring(useTransform(source, (v) => v * depth), { stiffness: 60, damping: 18 })
}

export default function FloatingCards() {
  const { motionOn } = useLandingMotion()
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const leftX = useParallax(px, -8)
  const leftY = useParallax(py, -6)
  const rightX = useParallax(px, -14)
  const rightY = useParallax(py, -10)

  useEffect(() => {
    if (!motionOn) { px.set(0); py.set(0); return }
    const move = (e: PointerEvent) => {
      px.set((e.clientX / window.innerWidth) * 2 - 1)
      py.set((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [motionOn, px, py])

  return (
    <div className="pointer-events-none absolute inset-0 z-10 hidden justify-between md:flex">
      <motion.div style={{ x: leftX, y: leftY }} className="flex w-40 flex-col justify-center gap-20 2xl:w-44">
        <FloatingCard i={0} duration={6.5}>{PATIENTS}</FloatingCard>
        <FloatingCard i={1} duration={7.6}>{RX}</FloatingCard>
      </motion.div>
      <motion.div style={{ x: rightX, y: rightY }} className="flex w-40 flex-col justify-center gap-8 2xl:w-44">
        <FloatingCard i={2} duration={7}>{QUEUE}</FloatingCard>
        <FloatingCard i={3} duration={8.2}>{XRAY}</FloatingCard>
        <FloatingCard i={4} duration={6}>{ANALYTICS}</FloatingCard>
      </motion.div>
      <p className="absolute right-0 bottom-0 text-xs text-slate-400">Demo data</p>
    </div>
  )
}
