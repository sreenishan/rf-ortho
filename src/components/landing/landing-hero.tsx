'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Boxes, FileText, ShieldCheck, Smartphone } from 'lucide-react'
import FloatingCards from './floating-cards'
import SceneFrame from './scene-frame'
import { HeroBackdrop } from './ambient'

const HeroScene = dynamic(() => import('./hero-scene'), { ssr: false })

const POINTS = [
  [Boxes, 'Built for orthopaedics'],
  [FileText, 'PDF prescriptions'],
  [ShieldCheck, 'Insurance records'],
  [Smartphone, 'Phone, tablet and PC'],
] as const

const rise = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6 } } }

export function useSmallScreen() {
  const [small, setSmall] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const read = () => setSmall(mq.matches)
    read()
    mq.addEventListener('change', read)
    return () => mq.removeEventListener('change', read)
  }, [])
  return small
}

export default function LandingHero() {
  const small = useSmallScreen()
  return (
    <section id="top" className="relative flex min-h-svh items-center overflow-hidden pt-16">
      <HeroBackdrop />
      <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-6 py-12 lg:grid-cols-[1fr_1.15fr] lg:py-6">
        <motion.div className="space-y-7" initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: 0.12 } } }}>
          <motion.span variants={rise} className="inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-3 py-1.5 text-xs font-medium text-cyan-200">
            <span className="lp-pulse size-1.5 rounded-full bg-cyan-300" />
            RF Health Ortho, by RAPDFLY
          </motion.span>
          <motion.h1 variants={rise} className="text-4xl leading-[1.1] font-bold tracking-tight text-white md:text-5xl xl:text-[3.5rem]">
            Smart Orthopaedic{' '}
            <span className="block bg-linear-to-r from-teal-300 to-cyan-300 bg-clip-text text-transparent">Practice Management</span>
          </motion.h1>
          <motion.p variants={rise} className="max-w-lg text-lg leading-relaxed text-slate-300">
            Your clinic, your patients and every surgery in one place. Run the queue, consult, prescribe, bill and follow up without switching screens.
          </motion.p>
          <motion.div variants={rise} className="flex flex-col gap-4 sm:flex-row">
            <Link href="/login" className="lp-cta group flex items-center justify-center gap-2 rounded-full px-8 py-3.5 text-base font-semibold text-white">
              Get Started <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <a href="#platform" className="flex items-center justify-center rounded-full border border-cyan-300/40 px-8 py-3.5 text-base font-medium text-white transition-colors hover:border-cyan-300 hover:bg-cyan-300/10">
              Explore Platform
            </a>
          </motion.div>
          <motion.ul variants={rise} className="grid max-w-lg grid-cols-1 gap-x-6 gap-y-3 pt-1 text-sm text-slate-200 sm:grid-cols-2">
            {POINTS.map(([Icon, text]) => <li key={text} className="flex items-center gap-2.5"><Icon className="size-4 text-teal-300" strokeWidth={1.75} />{text}</li>)}
          </motion.ul>
        </motion.div>

        <div className="relative mx-auto h-[520px] w-full max-w-2xl md:h-[640px] lg:h-[clamp(560px,calc(100svh-7rem),780px)]">
          <SceneFrame eager poster="/landing/skeleton.webp" alt="3D model of the human skeleton">
            {(p) => <HeroScene {...p} light={small} />}
          </SceneFrame>
          <FloatingCards />
        </div>
      </div>
    </section>
  )
}
