'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { SectionHeading } from './section-heading'

const FAQ = [
  ['Who is RF Health Ortho for?', 'Orthopaedic surgeons and small clinics in India, along with their assistants and front-desk staff.'],
  ['Can I start using it straight away?', 'You can register now. We verify each doctor’s medical registration first, and email you as soon as the account is approved.'],
  ['Does it take card or UPI payments?', 'It records how each patient paid (cash, UPI, debit card or credit card) and prints a receipt. The payment itself happens on your own UPI QR code or card machine.'],
  ['Does it file insurance claims?', 'No. It keeps the policy details with the patient record so they are at hand when you need them. Claims are still filed with the insurer or TPA.'],
  ['Which devices does it work on?', 'Any modern browser on a phone, tablet or computer. There is nothing to install.'],
  ['Can the 3D models be used for diagnosis?', 'No. They are there to help people learn about anatomy. Diagnosis is always the doctor’s decision.'],
]

export default function LandingFaq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="relative px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <SectionHeading title="Common questions">Short answers before you sign up.</SectionHeading>
        <div className="divide-y divide-cyan-300/10 border-y border-cyan-300/10">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <h3>
                <button type="button" id={`faq-q-${i}`} aria-expanded={open === i} aria-controls={`faq-a-${i}`} onClick={() => setOpen(open === i ? null : i)} className="flex min-h-16 w-full items-center justify-between gap-4 text-left text-lg font-medium text-white transition-colors hover:text-cyan-200">
                  {q}
                  <ChevronDown className={`size-5 shrink-0 text-cyan-300 transition-transform duration-300 ${open === i ? 'rotate-180' : ''}`} />
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}>
                    <p className="pb-6 leading-relaxed text-slate-300">{a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
