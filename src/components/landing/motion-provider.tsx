'use client'

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import './landing.css'

const KEY = 'rfo-landing-motion'
const QUERY = '(prefers-reduced-motion: reduce)'
const EVENT = 'rfo-landing-motion-change'

const MotionContext = createContext<{ motionOn: boolean; toggleMotion: () => void }>({ motionOn: false, toggleMotion: () => {} })
export const useLandingMotion = () => useContext(MotionContext)

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY)
  mq.addEventListener('change', cb)
  window.addEventListener(EVENT, cb)
  return () => { mq.removeEventListener('change', cb); window.removeEventListener(EVENT, cb) }
}

function readMotion() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return saved === 'on'
  } catch { /* storage blocked: follow the device setting */ }
  return !window.matchMedia(QUERY).matches
}

/** Follows the device's reduced-motion setting until the visitor picks for themselves with the Animations switch. */
export default function MotionProvider({ children }: { children: ReactNode }) {
  const motionOn = useSyncExternalStore(subscribe, readMotion, () => true)
  const toggleMotion = useCallback(() => {
    try { localStorage.setItem(KEY, readMotion() ? 'off' : 'on') } catch { /* not remembered */ }
    window.dispatchEvent(new Event(EVENT))
  }, [])

  useEffect(() => {
    document.documentElement.dataset.motion = motionOn ? 'on' : 'off'
    return () => { delete document.documentElement.dataset.motion }
  }, [motionOn])

  return (
    <MotionContext.Provider value={{ motionOn, toggleMotion }}>
      <MotionConfig reducedMotion={motionOn ? 'never' : 'always'}>{children}</MotionConfig>
    </MotionContext.Provider>
  )
}
