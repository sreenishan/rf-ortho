'use client'

import { motion, useReducedMotion } from 'framer-motion'

/* ─── sample data (no real patient info) ───────────────────────────────────── */
const CARDS = [
  {
    id: 'appt',
    pos: 'top-14 right-2',
    delay: 0,
    duration: 3.4,
    content: (
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-teal-400 text-[10px] font-semibold uppercase tracking-widest">
          <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
          Upcoming
        </div>
        <p className="text-white text-xs font-semibold leading-tight">Knee Arthroscopy Review</p>
        <p className="text-slate-400 text-[10px]">Dr. Surya Prakash</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-slate-300 text-[10px] bg-white/10 px-2 py-0.5 rounded-full">10:30 AM · Today</span>
        </div>
        <p className="text-slate-400 text-[10px]">Rohit Kumar · 45y · M</p>
      </div>
    ),
  },
  {
    id: 'patient',
    pos: 'top-1/3 -left-4',
    delay: 0.5,
    duration: 4.1,
    content: (
      <div className="space-y-1.5">
        <div className="text-teal-400 text-[10px] font-semibold uppercase tracking-widest">Patient</div>
        <p className="text-white text-xs font-semibold">Arjun Singh</p>
        <p className="text-slate-400 text-[10px]">42y · Male · Hip fracture S72.0</p>
        <div className="flex gap-1.5 mt-1 flex-wrap">
          <span className="text-[9px] bg-teal-900/60 border border-teal-700/50 text-teal-300 px-1.5 py-0.5 rounded-full">Star Health</span>
          <span className="text-[9px] bg-slate-700/60 text-slate-300 px-1.5 py-0.5 rounded-full">Insured</span>
        </div>
        <p className="text-slate-500 text-[10px]">Last visit: 20 Dec 2026</p>
      </div>
    ),
  },
  {
    id: 'rx',
    pos: 'bottom-1/3 -left-2',
    delay: 1.0,
    duration: 3.8,
    content: (
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-teal-300 font-bold text-sm">Rx</span>
          <span className="text-teal-400 text-[10px] font-semibold uppercase tracking-widest">Prescription</span>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[10px]">
            <span className="text-slate-300">Diclofenac 50mg</span>
            <span className="text-slate-500">TDS × 5d</span>
          </div>
          <div className="flex justify-between text-[10px]">
            <span className="text-slate-300">Pantoprazole 40mg</span>
            <span className="text-slate-500">OD × 5d</span>
          </div>
          <div className="flex justify-between text-[10px]">
            <span className="text-slate-300">Physio handout</span>
            <span className="text-teal-400">Attached</span>
          </div>
        </div>
        <div className="text-[9px] text-slate-500 pt-0.5 border-t border-white/5">PDF generated · WhatsApp ready</div>
      </div>
    ),
  },
  {
    id: 'xray',
    pos: 'top-1/2 right-0',
    delay: 1.5,
    duration: 4.5,
    content: (
      <div className="space-y-1.5">
        <div className="text-teal-400 text-[10px] font-semibold uppercase tracking-widest">Imaging</div>
        {/* Placeholder x-ray thumbnail */}
        <div className="w-full h-16 rounded-lg bg-slate-800/80 border border-slate-700/40 flex items-center justify-center overflow-hidden">
          <svg className="w-10 h-10 text-slate-600" viewBox="0 0 48 48" fill="none">
            {/* stylised knee x-ray outline */}
            <rect x="16" y="4" width="6" height="20" rx="3" stroke="currentColor" strokeWidth="1.5" />
            <rect x="26" y="4" width="6" height="20" rx="3" stroke="currentColor" strokeWidth="1.5" />
            <ellipse cx="24" cy="23" rx="9" ry="5" stroke="currentColor" strokeWidth="1.5" />
            <rect x="18" y="27" width="4" height="17" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <rect x="26" y="27" width="4" height="17" rx="2" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </div>
        <p className="text-white text-[10px] font-medium">Left Knee · AP + Lateral</p>
        <p className="text-slate-500 text-[9px]">Medial compartment narrowing</p>
      </div>
    ),
  },
  {
    id: 'stats',
    pos: 'bottom-10 left-1/4',
    delay: 2.0,
    duration: 3.6,
    content: (
      <div className="space-y-2">
        <div className="text-teal-400 text-[10px] font-semibold uppercase tracking-widest">This Month</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          <div>
            <p className="text-white text-sm font-bold">126</p>
            <p className="text-slate-500 text-[9px]">Patients</p>
          </div>
          <div>
            <p className="text-white text-sm font-bold">₹2.4L</p>
            <p className="text-slate-500 text-[9px]">Revenue</p>
          </div>
          <div>
            <p className="text-teal-400 text-xs font-semibold">↑ 18%</p>
            <p className="text-slate-500 text-[9px]">vs last month</p>
          </div>
          <div>
            <p className="text-teal-400 text-xs font-semibold">4.9 ★</p>
            <p className="text-slate-500 text-[9px]">Rating</p>
          </div>
        </div>
      </div>
    ),
  },
]

export default function FloatingCards() {
  const shouldReduce = useReducedMotion()

  return (
    <>
      {CARDS.map((card, i) => (
        <motion.div
          key={card.id}
          className={`absolute ${card.pos} z-10 w-44 p-3 rounded-2xl
            bg-white/[0.06] backdrop-blur-xl
            border border-white/10
            shadow-[0_8px_32px_rgba(0,0,0,0.4)]
            hidden md:block`}
          /* entrance */
          initial={{ opacity: 0, scale: 0.85, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 + i * 0.15, ease: 'easeOut' }}
        >
          {/* continuous float */}
          <motion.div
            animate={shouldReduce ? {} : {
              y: [0, -(6 + i * 1.5), 0],
              rotate: [0, i % 2 === 0 ? 0.4 : -0.4, 0],
            }}
            transition={{
              duration: card.duration,
              delay: card.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            {card.content}
          </motion.div>
        </motion.div>
      ))}
    </>
  )
}
