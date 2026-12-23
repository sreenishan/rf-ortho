'use client'

import { motion, useReducedMotion } from 'framer-motion'
import Link from 'next/link'

const STEPS = [
  {
    num: '01',
    title: 'Register Your Clinic',
    desc: 'Sign up, add your clinic details, letterhead logo, and invite your team. Ready in minutes.',
    icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  },
  {
    num: '02',
    title: 'Consult & Prescribe',
    desc: 'Open a patient encounter, record diagnosis, add drugs from your personal drug sets, and write notes — all in one screen.',
    icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  },
  {
    num: '03',
    title: 'Bill & Track Insurance',
    desc: 'Collect payment by cash, UPI, or card. Attach insurance details and auto-generate itemised receipts for every visit.',
    icon: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
  },
  {
    num: '04',
    title: 'Print & Share Reports',
    desc: 'Generate a branded PDF prescription with fees attached, share it via WhatsApp or print it at the front desk.',
    icon: 'M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z',
  },
]

export default function LandingSteps() {
  const shouldReduce = useReducedMotion()

  return (
    <section id="how-it-works" className="py-28 px-6 bg-slate-900/40">
      <div className="max-w-4xl mx-auto">
        <motion.div
          className="text-center mb-16 space-y-3"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.55 }}
        >
          <span className="text-teal-400 text-sm font-semibold uppercase tracking-widest">How it works</span>
          <h2 className="text-3xl md:text-4xl font-bold text-white">Up and running in minutes</h2>
          <p className="text-slate-400 text-lg max-w-xl mx-auto">
            No complex setup. No training needed. Start seeing patients the same day.
          </p>
        </motion.div>

        <div className="relative">
          {/* connector line */}
          <div className="hidden md:block absolute left-[2.6rem] top-14 bottom-14 w-px bg-gradient-to-b from-teal-700/60 via-teal-700/30 to-transparent" />

          <div className="space-y-10">
            {STEPS.map((s, i) => (
              <motion.div
                key={s.num}
                className="flex gap-6 items-start"
                initial={{ opacity: 0, x: shouldReduce ? 0 : -32 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.5, delay: shouldReduce ? 0 : i * 0.1, ease: 'easeOut' }}
              >
                <div className="flex-none w-[5.2rem] flex justify-center">
                  <div className="w-14 h-14 rounded-2xl bg-teal-900/50 border border-teal-700/50 flex items-center justify-center group-hover:bg-teal-900/80 transition-colors">
                    <span className="text-teal-400 font-bold text-lg">{s.num}</span>
                  </div>
                </div>
                <div className="flex-1 pt-3 pb-2 group">
                  <div className="flex items-center gap-3 mb-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}
                      strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-teal-500 flex-none">
                      <path d={s.icon} />
                    </svg>
                    <h3 className="font-semibold text-white text-xl">{s.title}</h3>
                  </div>
                  <p className="text-slate-400 leading-relaxed">{s.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <motion.div
          className="text-center mt-16"
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.5 }}
        >
          <Link
            href="/login"
            className="inline-block bg-teal-600 hover:bg-teal-500 text-white text-base font-semibold px-10 py-4 rounded-full transition-colors shadow-lg shadow-teal-900/40"
          >
            Start for free →
          </Link>
        </motion.div>
      </div>
    </section>
  )
}
