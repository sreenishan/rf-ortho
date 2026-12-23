'use client'

import { motion, useReducedMotion } from 'framer-motion'

type Feature = { icon: string; title: string; desc: string }

const FEATURES: Feature[] = [
  {
    icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
    title: 'Digital Prescriptions',
    desc: 'Generate branded PDF prescriptions with drug sets, follow-up notes, and patient fees — printed or shared in seconds.',
  },
  {
    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    title: 'Appointment & Billing',
    desc: 'Schedule consultations, track walk-ins, collect fees by cash/UPI/card, and auto-generate receipts with itemised bills.',
  },
  {
    icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
    title: 'Insurance Tracking',
    desc: 'Track 29 IRDAI-registered insurers and TPAs. Record policy numbers, coverage, and validity — directly on the patient profile.',
  },
  {
    icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
    title: 'Multi-Doctor Clinics',
    desc: 'Role-based access for Doctors, Assistants, and Front-desk staff. Each doctor gets their own letterhead and patient list.',
  },
  {
    icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
    title: 'Imaging & Radiology',
    desc: 'Attach X-ray and MRI reports to encounters, annotate findings, and include imaging results in printed records.',
  },
  {
    icon: 'M12 18h.01M8 21h8a2 2 0 002-2v-2a2 2 0 00-2-2H8a2 2 0 00-2 2v2a2 2 0 002 2zM12 3v9m0 0l-3-3m3 3l3-3',
    title: 'Mobile & Desktop Ready',
    desc: 'Works seamlessly on phones, tablets, and large screens. Doctors can consult on a tablet; front desk runs on a PC.',
  },
]

function FeatureCard({ f, i }: { f: Feature; i: number }) {
  const shouldReduce = useReducedMotion()
  return (
    <motion.div
      initial={{ opacity: 0, y: shouldReduce ? 0 : 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay: shouldReduce ? 0 : (i % 3) * 0.1, ease: 'easeOut' }}
      whileHover={shouldReduce ? {} : { y: -4, transition: { duration: 0.2 } }}
      className="group bg-slate-900 border border-slate-800 hover:border-teal-800/60 rounded-2xl p-6 space-y-4 transition-colors cursor-default"
    >
      <div className="w-11 h-11 rounded-xl bg-teal-900/40 border border-teal-800/40 flex items-center justify-center text-teal-400 group-hover:bg-teal-900/70 group-hover:border-teal-700/60 transition-colors">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}
          strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <path d={f.icon} />
        </svg>
      </div>
      <h3 className="font-semibold text-white text-base">{f.title}</h3>
      <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
    </motion.div>
  )
}

export default function LandingFeatures() {
  return (
    <section id="features" className="py-28 px-6 bg-slate-950">
      <div className="max-w-6xl mx-auto">
        <motion.div
          className="text-center mb-16 space-y-3"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.55 }}
        >
          <span className="text-teal-400 text-sm font-semibold uppercase tracking-widest">Features</span>
          <h2 className="text-3xl md:text-4xl font-bold text-white">Everything your clinic needs</h2>
          <p className="text-slate-400 text-lg max-w-xl mx-auto">
            Built specifically for orthopaedic workflows — from first consultation to follow-up.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f, i) => <FeatureCard key={f.title} f={f} i={i} />)}
        </div>
      </div>
    </section>
  )
}
