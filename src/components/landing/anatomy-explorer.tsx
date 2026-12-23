'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Rotate3d } from 'lucide-react'
import SceneFrame from './scene-frame'
import ZoomControls, { useZoom } from './zoom-controls'
import { SectionHeading } from './section-heading'
import type { RegionId } from './skeleton-model'

const AnatomyScene = dynamic(() => import('./anatomy-scene'), { ssr: false })

/* The tests named here are ones the app's own examination templates include (src/clinical/special-tests.ts). */
const REGIONS: { id: RegionId; name: string; what: string; app: string }[] = [
  { id: 'knee', name: 'Knee', what: 'The largest joint in the body. It links the thigh bone to the shin bone, with the kneecap gliding in front.', app: 'The knee template covers Lachman, McMurray and valgus/varus stress tests.' },
  { id: 'spine', name: 'Spine', what: 'A column of vertebrae cushioned by discs. It carries the upper body and protects the spinal cord.', app: 'The spine template covers straight leg raise, slump and Spurling tests.' },
  { id: 'shoulder', name: 'Shoulder', what: 'A shallow ball-and-socket joint. It moves more freely than any other joint and relies on muscles to stay stable.', app: 'The shoulder template covers Neer, Hawkins-Kennedy and empty can tests.' },
  { id: 'hip', name: 'Hip', what: 'A deep ball-and-socket joint between the pelvis and thigh bone, built to carry body weight.', app: 'The hip template covers FABER, FADIR and Trendelenburg tests.' },
]

export default function AnatomyExplorer() {
  const [region, setRegion] = useState<RegionId | null>(null)
  const { zoom, onZoom, resetZoom } = useZoom()
  const pick = (id: RegionId | null) => { setRegion(id); resetZoom() }
  const info = REGIONS.find((r) => r.id === region)

  return (
    <section id="anatomy" className="relative px-6 py-20">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-7 lg:gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div className="contents lg:block lg:space-y-8 max-lg:[&>*]:order-3 max-lg:[&>*:first-child]:order-1">
          <SectionHeading align="left" title="Explore the skeleton">
            Turn it, zoom in and pick a joint. RF Health Ortho has a ready-made examination template for each one.
          </SectionHeading>
          <div className="grid grid-cols-2 gap-3 lg:max-w-sm" role="group" aria-label="Choose a region">
            {REGIONS.map((r) => (
              <button
                key={r.id} type="button" aria-pressed={region === r.id} onClick={() => pick(region === r.id ? null : r.id)}
                className={`min-h-12 rounded-xl border px-4 text-left font-medium transition-colors ${region === r.id ? 'border-cyan-300 bg-cyan-400/20 text-white' : 'border-cyan-300/15 bg-white/[0.03] text-slate-200 hover:border-cyan-300/50'}`}
              >{r.name}</button>
            ))}
          </div>
          <div className="lg:min-h-52 lg:max-w-md" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.div key={region ?? 'none'} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }} className="lp-glass rounded-2xl p-5">
                {info ? (
                  <>
                    <h3 className="text-lg font-semibold text-white">{info.name}</h3>
                    <p className="mt-2 leading-relaxed text-slate-300">{info.what}</p>
                    <p className="mt-3 border-t border-cyan-300/15 pt-3 text-sm leading-relaxed text-cyan-100">In the app: {info.app}</p>
                    <button type="button" onClick={() => pick(null)} className="mt-2 min-h-11 text-sm font-medium text-teal-300 hover:text-teal-200">Show whole skeleton</button>
                  </>
                ) : (
                  <p className="flex items-center gap-3 text-slate-300"><Rotate3d className="size-5 shrink-0 text-cyan-300" strokeWidth={1.75} />Drag to rotate, or tap a glowing point to look closer.</p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
          <p className="text-xs text-slate-400">For learning only. This is not a diagnostic tool.</p>
        </div>
        <div className="relative order-2 h-[540px] lg:order-none overflow-hidden rounded-3xl border border-cyan-300/10 bg-[radial-gradient(circle_at_50%_55%,rgb(8_145_178/0.25),transparent_65%)] md:h-[640px] lg:h-[clamp(520px,calc(100svh-8rem),720px)]">
          <SceneFrame poster="/landing/skeleton.webp" alt="3D human skeleton you can rotate">
            {(p) => <AnatomyScene {...p} region={region} zoom={zoom} onZoom={onZoom} onPick={pick} />}
          </SceneFrame>
          <ZoomControls onZoom={onZoom} onReset={() => pick(null)} />
        </div>
      </div>
    </section>
  )
}
