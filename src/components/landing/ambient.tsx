'use client'

import { useEffect, useRef } from 'react'
import { Bone, HeartPulse, Pill, Plus, Stethoscope } from 'lucide-react'
import { useLandingMotion } from './motion-provider'

/** Soft light that follows the mouse. Not shown on touch screens or when animations are off. */
export function CursorGlow() {
  const ref = useRef<HTMLDivElement>(null)
  const { motionOn } = useLandingMotion()
  useEffect(() => {
    const el = ref.current
    if (!el || !motionOn || !window.matchMedia('(pointer: fine)').matches) return
    let frame = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`
        el.style.opacity = '1'
      })
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('pointermove', move); el.style.opacity = '0' }
  }, [motionOn])
  return <div ref={ref} className="lp-glow" aria-hidden />
}

const ICONS = [
  { Icon: Plus, left: '47%', top: '16%', size: 26 },
  { Icon: HeartPulse, left: '4%', top: '84%', size: 28 },
  { Icon: Pill, left: '43%', top: '80%', size: 22 },
  { Icon: Bone, left: '95%', top: '14%', size: 26 },
  { Icon: Stethoscope, left: '94%', top: '86%', size: 28 },
]

export function HeroBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute inset-0 bg-[radial-gradient(60rem_40rem_at_72%_45%,rgb(8_145_178/0.28),transparent_65%),radial-gradient(40rem_30rem_at_8%_90%,rgb(13_148_136/0.2),transparent_65%)]" />
      {Array.from({ length: 22 }, (_, i) => (
        <span
          key={i}
          className={`lp-drift absolute rounded-full bg-cyan-300/50 ${i > 9 ? 'hidden md:block' : ''}`}
          style={{ width: 2 + (i % 3), height: 2 + (i % 3), left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, '--d': `${9 + (i % 6) * 2}s`, '--delay': `${-i}s`, '--x': `${((i % 5) - 2) * 14}px`, '--y': `${-30 - (i % 4) * 14}px` } as React.CSSProperties}
        />
      ))}
      {ICONS.map(({ Icon, left, top, size }, i) => (
        <span key={i} className="lp-drift absolute hidden text-cyan-300/25 lg:block" style={{ left, top, '--d': `${7 + i}s`, '--y': '-22px', '--r': i % 2 ? '12deg' : '-12deg' } as React.CSSProperties}>
          <Icon size={size} strokeWidth={1.5} />
        </span>
      ))}
    </div>
  )
}
