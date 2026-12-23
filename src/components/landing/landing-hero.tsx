'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import FloatingCards from './floating-cards'
import HeroModel from './hero-model'

function Particles() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      {Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-teal-400/40 animate-pulse"
          style={{
            width: 2 + (i % 3),
            height: 2 + (i % 3),
            left: `${(i * 37) % 100}%`,
            top: `${(i * 53) % 100}%`,
            animationDuration: `${3 + (i % 5)}s`,
            animationDelay: `${(i % 7) * 0.4}s`,
          }}
        />
      ))}
    </div>
  )
}

export default function LandingHero() {
  const shouldReduce = useReducedMotion()

  const fade = {
    hidden:  { opacity: 0, y: 24 },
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

      <div className="relative z-10 max-w-7xl mx-auto px-6 w-full grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-10 items-center py-12 lg:py-6">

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
            className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight tracking-tight text-white"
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
              className="text-center bg-white/10 hover:bg-white/15 border border-white/15 text-white text-base font-medium px-8 py-3.5 rounded-full backdrop-blur transition-colors"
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
        <div className="relative mx-auto h-[520px] md:h-[640px] lg:h-[clamp(560px,calc(100svh-7rem),760px)] w-full max-w-2xl">
          {/* Subtle glow behind the model */}
          <div className="absolute inset-0 bg-radial from-teal-500/20 to-transparent to-65%" />

          <HeroModel />
          <FloatingCards />
        </div>
      </div>

      {/* Scroll cue */}
      <motion.div
        className="absolute bottom-4 left-1/2 -ml-2.5 hidden text-slate-500 lg:block"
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
