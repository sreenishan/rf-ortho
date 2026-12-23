'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import FloatingCards from './floating-cards'

/* Load the R3F canvas only on the client — never SSR */
const HeroScene = dynamic(() => import('./hero-scene'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="w-16 h-16 rounded-full border-2 border-teal-700/40 border-t-teal-500 animate-spin" />
    </div>
  ),
})

/* Particle dots (pure CSS, very lightweight) */
function Particles() {
  const dots = Array.from({ length: 28 }, (_, i) => i)
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {dots.map((i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-teal-500/30"
          style={{
            width:  2 + (i % 4),
            height: 2 + (i % 4),
            left:   `${(i * 37) % 100}%`,
            top:    `${(i * 53) % 100}%`,
          }}
          animate={{ opacity: [0.2, 0.7, 0.2], scale: [1, 1.4, 1] }}
          transition={{
            duration: 2.5 + (i % 5) * 0.6,
            delay:    (i % 7) * 0.3,
            repeat:   Infinity,
            ease:     'easeInOut',
          }}
        />
      ))}
    </div>
  )
}

export default function LandingHero() {
  const shouldReduce = useReducedMotion()

  const fade = {
    hidden:  { opacity: 0, y: shouldReduce ? 0 : 24 },
    visible: { opacity: 1, y: 0 },
  }

  return (
    <section className="relative min-h-screen flex items-center overflow-hidden pt-16"
      style={{ background: 'linear-gradient(135deg, #0b0f14 0%, #0d1a1f 50%, #0a1612 100%)' }}
    >
      {/* Background glow blobs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-teal-900/20 blur-3xl" />
        <div className="absolute top-1/2 -left-24 w-80 h-80 rounded-full bg-cyan-900/15 blur-3xl" />
        <div className="absolute -bottom-24 right-1/4 w-72 h-72 rounded-full bg-teal-900/15 blur-3xl" />
      </div>

      <Particles />

      <div className="relative z-10 max-w-7xl mx-auto px-6 w-full grid grid-cols-1 lg:grid-cols-2 gap-12 items-center py-20">

        {/* ── Left: Text Content ───────────────────────────────────────── */}
        <motion.div
          className="space-y-8"
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.12 } } }}
        >
          <motion.div variants={fade} transition={{ duration: 0.5 }}>
            <span className="inline-flex items-center gap-2 bg-teal-900/50 border border-teal-700/50 text-teal-300 text-xs font-medium px-3 py-1.5 rounded-full backdrop-blur">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
              Orthopaedic Clinic Management · by RAPDFLY
            </span>
          </motion.div>

          <motion.h1
            variants={fade}
            transition={{ duration: 0.6 }}
            className="text-4xl md:text-5xl xl:text-6xl font-bold leading-tight tracking-tight text-white"
          >
            Smart{' '}
            <span className="text-teal-400">Orthopaedic</span>
            <br />Practice Management
          </motion.h1>

          <motion.p
            variants={fade}
            transition={{ duration: 0.6 }}
            className="text-lg text-slate-300 leading-relaxed max-w-lg"
          >
            RF Health Ortho helps orthopaedic clinics manage patients, write prescriptions,
            handle billing &amp; insurance, and share reports — all from one clean, fast interface.
          </motion.p>

          <motion.div
            variants={fade}
            transition={{ duration: 0.5 }}
            className="flex flex-col sm:flex-row gap-4"
          >
            <Link
              href="/login"
              className="text-center bg-teal-600 hover:bg-teal-500 text-white text-base font-semibold px-8 py-3.5 rounded-full transition-colors shadow-lg shadow-teal-900/40"
            >
              Get Started →
            </Link>
            <a
              href="#features"
              className="text-center bg-white/8 hover:bg-white/12 border border-white/15 text-white text-base font-medium px-8 py-3.5 rounded-full backdrop-blur transition-colors"
            >
              See Features
            </a>
          </motion.div>

          {/* Stats strip */}
          <motion.div
            variants={fade}
            transition={{ duration: 0.5 }}
            className="flex flex-wrap gap-6 text-sm text-slate-400 pt-2"
          >
            {[
              ['Multi-clinic', 'support'],
              ['Insurance', 'tracking'],
              ['PDF', 'prescriptions'],
              ['ABDM', 'ready'],
            ].map(([a, b]) => (
              <div key={a} className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-teal-500/20 flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                </span>
                <span className="text-white font-medium">{a}</span> {b}
              </div>
            ))}
          </motion.div>
        </motion.div>

        {/* ── Right: 3D Scene + Floating Cards ─────────────────────────── */}
        <div className="relative h-[520px] lg:h-[640px] w-full">
          {/* Subtle glow behind the model */}
          <div className="absolute inset-0 rounded-3xl bg-gradient-radial from-teal-900/20 to-transparent" />

          {/* R3F canvas fills the right column */}
          <div className="absolute inset-0">
            <HeroScene />
          </div>

          {/* Floating UI cards (desktop only, inside floating-cards.tsx) */}
          <FloatingCards />
        </div>
      </div>

      {/* Scroll cue */}
      <motion.div
        className="absolute bottom-8 left-1/2 -translate-x-1/2 text-slate-500"
        animate={shouldReduce ? {} : { y: [0, 6, 0] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </motion.div>
    </section>
  )
}
