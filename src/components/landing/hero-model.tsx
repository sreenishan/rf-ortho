'use client'

import { Component, useCallback, useEffect, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { useReducedMotion } from 'framer-motion'

const HeroScene = dynamic(() => import('./hero-scene'), { ssr: false })

/** Keeps the still image on screen if the 3D scene can't load or crashes. */
class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

function hasWebGL() {
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return Boolean(gl)
}

export default function HeroModel() {
  const reduced = useReducedMotion()
  const [supported, setSupported] = useState(false)
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  const onFail = useCallback(() => setReady(false), [])

  useEffect(() => {
    const id = requestAnimationFrame(() => setSupported(hasWebGL()))
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <div className="absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/landing/skeleton.webp"
        alt="Anatomical model of the human skeleton"
        className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ${ready ? 'opacity-0' : 'opacity-100'}`}
      />
      {supported && (
        <div className={`absolute inset-0 transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`} aria-hidden>
          <SceneBoundary onFail={onFail}>
            <HeroScene still={Boolean(reduced)} onReady={onReady} />
          </SceneBoundary>
        </div>
      )}
    </div>
  )
}
