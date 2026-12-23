'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useScroll } from 'framer-motion'
import { Menu, Sparkles, X } from 'lucide-react'
import { useLandingMotion } from './motion-provider'

const LINKS = [
  ['#anatomy', 'Anatomy'],
  ['#platform', 'Platform'],
  ['#features', 'Features'],
  ['#how-it-works', 'How it works'],
  ['#faq', 'FAQ'],
  ['#contact', 'Contact'],
] as const

function MotionSwitch({ className = '' }: { className?: string }) {
  const { motionOn, toggleMotion } = useLandingMotion()
  return (
    <button type="button" role="switch" aria-checked={motionOn} onClick={toggleMotion} className={`flex min-h-11 items-center gap-2 text-sm text-slate-300 transition-colors hover:text-white ${className}`}>
      <Sparkles className="size-4 text-cyan-300" strokeWidth={1.75} aria-hidden />
      Animations
      <span aria-hidden className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${motionOn ? 'bg-teal-500' : 'bg-slate-600'}`}>
        <span className={`size-4 rounded-full bg-white transition-transform ${motionOn ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  )
}

export default function LandingNav() {
  const [open, setOpen] = useState(false)
  const { scrollYProgress } = useScroll()

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-cyan-300/10 bg-[#050b1d]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
        <a href="#top" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.png" alt="" className="size-7 rounded-md" />
          <span className="font-semibold tracking-tight whitespace-nowrap text-white">RF <span className="text-teal-400">HEALTH</span> ORTHO</span>
        </a>
        <nav aria-label="Main" className="hidden items-center gap-6 text-sm text-slate-300 lg:flex">
          {LINKS.map(([href, label]) => <a key={href} href={href} className="py-2 transition-colors hover:text-white">{label}</a>)}
        </nav>
        <div className="flex items-center gap-3">
          <MotionSwitch className="hidden md:flex" />
          <Link href="/login" className="lp-cta rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap text-white">Sign In</Link>
          <button type="button" className="flex size-11 items-center justify-center rounded-full text-white hover:bg-white/10 lg:hidden" aria-expanded={open} aria-controls="landing-menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav id="landing-menu" aria-label="Mobile" className="overflow-hidden border-t border-cyan-300/10 bg-[#050b1d] lg:hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
            <div className="flex flex-col px-6 py-3">
              {LINKS.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)} className="flex min-h-11 items-center text-slate-200 hover:text-white">{label}</a>)}
              <MotionSwitch className="md:hidden" />
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
      <motion.div aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-linear-to-r from-teal-400 to-cyan-300" style={{ scaleX: scrollYProgress }} />
    </header>
  )
}
