'use client'

import { useEffect, type ReactNode } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from 'framer-motion'

function Label({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">{children}</p>
}

/* Sample data only: no real patients or clinic figures. */
const PATIENT = (
  <>
    <Label>Patient</Label>
    <p className="text-sm font-semibold text-white">Arjun Singh</p>
    <p className="text-xs text-slate-300">42 y · M · Hip fracture</p>
    <span className="inline-block rounded-full border border-teal-700/60 bg-teal-900/60 px-2 py-0.5 text-[11px] text-teal-200">Insured</span>
  </>
)

const PRESCRIPTION = (
  <>
    <Label>Prescription</Label>
    {[['Diclofenac 50 mg', '5 days'], ['Pantoprazole 40 mg', '5 days'], ['Exercise handout', 'Attached']].map(([name, value]) => (
      <div key={name} className="text-xs leading-snug">
        <p className="text-slate-100">{name}</p>
        <p className="text-slate-400">{value}</p>
      </div>
    ))}
  </>
)

const APPOINTMENT = (
  <>
    <Label>Next appointment</Label>
    <p className="text-sm font-semibold leading-tight text-white">Knee arthroscopy review</p>
    <p className="text-xs text-slate-300">Rohit Kumar · 45 y · M</p>
    <span className="inline-block rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-100">Today, 10:30 AM</span>
  </>
)

const IMAGING = (
  <>
    <Label>X-ray</Label>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/landing/knee-xray.webp" alt="Sample knee X-ray" width={360} height={220} className="w-full rounded-lg border border-white/10" />
    <p className="text-xs text-slate-100">Left knee, AP view</p>
  </>
)

const STATS = (
  <>
    <Label>This month</Label>
    <div className="flex gap-5">
      <div><p className="text-lg font-bold leading-tight text-white">126</p><p className="text-xs text-slate-300">Patients</p></div>
      <div><p className="text-lg font-bold leading-tight text-white">18</p><p className="text-xs text-slate-300">Surgeries</p></div>
    </div>
  </>
)

function FloatingCard({ i, duration, children }: { i: number; duration: number; children: ReactNode }) {
  const reduced = useReducedMotion()
  const tilt = i % 2 ? -0.8 : 0.8
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, delay: 0.4 + i * 0.12, ease: 'easeOut' }}
    >
      <motion.div
        animate={reduced ? undefined : { y: [0, -7, 0], rotate: [0, tilt, 0] }}
        transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="pointer-events-auto space-y-1.5 rounded-2xl border border-white/10 bg-slate-900/60 p-3.5 shadow-xl shadow-black/30 backdrop-blur-md transition duration-300 hover:scale-[1.03] hover:border-teal-400/40">
          {children}
        </div>
      </motion.div>
    </motion.div>
  )
}

function useParallax(source: MotionValue<number>, depth: number) {
  return useSpring(useTransform(source, (v) => v * depth), { stiffness: 60, damping: 18 })
}

export default function FloatingCards() {
  const reduced = useReducedMotion()
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const leftX = useParallax(px, -8)
  const leftY = useParallax(py, -6)
  const rightX = useParallax(px, -14)
  const rightY = useParallax(py, -10)

  useEffect(() => {
    if (reduced) return
    const move = (e: PointerEvent) => {
      px.set((e.clientX / window.innerWidth) * 2 - 1)
      py.set((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [reduced, px, py])

  return (
    <div className="pointer-events-none absolute inset-0 z-10 hidden justify-between md:flex">
      <motion.div style={{ x: leftX, y: leftY }} className="flex w-40 flex-col justify-center gap-24 2xl:w-44">
        <FloatingCard i={0} duration={6.5}>{PATIENT}</FloatingCard>
        <FloatingCard i={1} duration={7.6}>{PRESCRIPTION}</FloatingCard>
      </motion.div>
      <motion.div style={{ x: rightX, y: rightY }} className="flex w-40 flex-col justify-center gap-8 2xl:w-44">
        <FloatingCard i={2} duration={7}>{APPOINTMENT}</FloatingCard>
        <FloatingCard i={3} duration={8.2}>{IMAGING}</FloatingCard>
        <FloatingCard i={4} duration={6}>{STATS}</FloatingCard>
      </motion.div>
    </div>
  )
}
