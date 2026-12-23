'use client'

import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

/** Fades and slides its content in when it scrolls into view. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.55, delay, ease: 'easeOut' }}>
      {children}
    </motion.div>
  )
}

export function SectionHeading({ title, children, align = 'center' }: { title: ReactNode; children: ReactNode; align?: 'center' | 'left' }) {
  return (
    <Reveal className={align === 'center' ? 'mx-auto mb-14 max-w-2xl text-center' : 'max-w-xl'}>
      <h2 className="text-3xl font-bold tracking-tight text-balance text-white md:text-4xl">{title}</h2>
      <p className="mt-4 text-lg leading-relaxed text-pretty text-slate-300">{children}</p>
    </Reveal>
  )
}
