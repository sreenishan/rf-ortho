'use client'

import { useCallback, useState } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'

export function useZoom(max = 2.6) {
  const [zoom, setZoom] = useState(1)
  const onZoom = useCallback((f: number) => setZoom((z) => Math.min(max, Math.max(0.75, z * f))), [max])
  const resetZoom = useCallback(() => setZoom(1), [])
  return { zoom, onZoom, resetZoom }
}

export default function ZoomControls({ onZoom, onReset }: { onZoom: (f: number) => void; onReset: () => void }) {
  const button = 'flex size-11 items-center justify-center text-slate-200 transition-colors hover:bg-cyan-300/15 hover:text-white'
  return (
    <div className="lp-glass absolute right-3 bottom-3 z-30 flex overflow-hidden rounded-full">
      <button type="button" className={button} aria-label="Zoom out" onClick={() => onZoom(1 / 1.25)}><Minus className="size-4" /></button>
      <button type="button" className={button} aria-label="Zoom in" onClick={() => onZoom(1.25)}><Plus className="size-4" /></button>
      <button type="button" className={button} aria-label="Reset view" onClick={onReset}><RotateCcw className="size-4" /></button>
    </div>
  )
}
