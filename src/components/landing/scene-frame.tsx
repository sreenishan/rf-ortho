'use client'

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLandingMotion } from './motion-provider'
import type { SceneProps } from './scene-kit'

/** Keeps the still image on screen if the 3D scene can't load or crashes. */
class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

let webgl: boolean | undefined
function hasWebGL() {
  if (webgl === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2')
    webgl = Boolean(gl)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return webgl
}

/** Shows a still image first, loads the 3D scene when it is nearly in view, and pauses it whenever it is off screen. */
export default function SceneFrame({ poster, alt, posterClass = 'object-contain', eager = false, children }: {
  poster: string; alt: string; posterClass?: string; eager?: boolean; children: (props: SceneProps) => ReactNode
}) {
  const { motionOn } = useLandingMotion()
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  const onFail = useCallback(() => setReady(false), [])

  useEffect(() => {
    const el = box.current
    if (!el || !hasWebGL()) return
    const load = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); load.disconnect() } }, { rootMargin: '400px' })
    const show = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting))
    load.observe(el)
    show.observe(el)
    return () => { load.disconnect(); show.disconnect() }
  }, [])

  return (
    <div ref={box} className="absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${posterClass} ${ready ? 'opacity-0' : 'opacity-100'}`} />
      {near && (
        <div className={`absolute inset-0 cursor-grab transition-opacity duration-500 active:cursor-grabbing [&_canvas]:touch-pan-y ${ready ? 'opacity-100' : 'opacity-0'}`}>
          <SceneBoundary onFail={onFail}>
            {children({ frameloop: !onScreen ? 'never' : motionOn ? 'always' : 'demand', motionOn, onReady })}
          </SceneBoundary>
        </div>
      )}
    </div>
  )
}
