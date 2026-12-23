'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import SceneFrame from './scene-frame'
import ZoomControls, { useZoom } from './zoom-controls'
import { SectionHeading } from './section-heading'
import { useSmallScreen } from './landing-hero'
import type { KneePart } from './knee-scene'

const KneeScene = dynamic(() => import('./knee-scene'), { ssr: false })

const PARTS: { id: KneePart; name: string; text: string }[] = [
  { id: 'femur', name: 'Femur', text: 'The thigh bone, the longest bone in the body. Its two rounded ends (condyles) roll and glide on the shin bone as the knee bends.' },
  { id: 'patella', name: 'Patella', text: 'The kneecap. It sits in front of the joint and gives the thigh muscles better leverage to straighten the leg.' },
  { id: 'tibia', name: 'Tibia', text: 'The shin bone. Its flat top (the tibial plateau) carries the load passed down from the femur.' },
  { id: 'fibula', name: 'Fibula', text: 'The slim bone on the outer side of the leg. It anchors a ligament of the knee but carries little weight.' },
  { id: 'cartilage', name: 'Cartilage', text: 'A smooth layer over the ends of the bones that lets them slide with very little friction. Its wear is a main feature of osteoarthritis.' },
  { id: 'meniscus', name: 'Meniscus', text: 'Two C-shaped pads between the femur and tibia. They spread load, absorb shock and help steady the joint.' },
  { id: 'ligaments', name: 'Ligaments', text: 'Strong bands that keep the knee stable: the cruciates (ACL and PCL) inside, the collaterals (MCL and LCL) at the sides. The patellar tendon is shown in front.' },
]

export default function KneeExplorer() {
  const [part, setPart] = useState<KneePart | null>('meniscus')
  const { zoom, onZoom, resetZoom } = useZoom()
  const small = useSmallScreen()
  const info = PARTS.find((p) => p.id === part)

  return (
    <section id="knee" className="relative px-6 py-20">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-7 lg:gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative order-2 h-[500px] overflow-hidden rounded-3xl border border-cyan-300/10 bg-[radial-gradient(circle_at_50%_50%,rgb(37_99_235/0.24),transparent_65%)] md:h-[640px] lg:order-1 lg:h-[clamp(520px,calc(100svh-8rem),720px)]">
          <SceneFrame poster="/landing/knee.webp" alt="3D knee joint with femur, tibia, patella, cartilage, meniscus and ligaments">
            {(p) => <KneeScene {...p} selected={part} zoom={zoom} compact={small} onZoom={onZoom} onPick={(id) => setPart(id === part ? null : id)} />}
          </SceneFrame>
          <ZoomControls onZoom={onZoom} onReset={() => { setPart(null); resetZoom() }} />
        </div>
        <div className="contents lg:block lg:space-y-8 max-lg:[&>*]:order-3 max-lg:[&>*:first-child]:order-1 lg:order-2">
          <SectionHeading align="left" title="Look inside a knee">
            Choose a structure, or tap it on the model. The bones fade so you can see what sits between them.
          </SectionHeading>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a knee structure">
            {PARTS.map((p) => (
              <button
                key={p.id} type="button" aria-pressed={part === p.id} onClick={() => setPart(part === p.id ? null : p.id)}
                className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ${part === p.id ? 'border-cyan-300 bg-cyan-400/20 text-white' : 'border-cyan-300/20 bg-white/[0.03] text-slate-200 hover:border-cyan-300/60'}`}
              >{p.name}</button>
            ))}
          </div>
          <div className="lg:min-h-40" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.div key={part ?? 'none'} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="lp-glass rounded-2xl p-5">
                <h3 className="text-lg font-semibold text-white">{info?.name ?? 'The knee joint'}</h3>
                <p className="mt-2 leading-relaxed text-slate-300">{info?.text ?? 'A hinge joint that also rotates slightly. Pick a structure to see what it does.'}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <p className="text-xs text-slate-400">For learning only. Soft tissues are simplified illustrations.</p>
        </div>
      </div>
    </section>
  )
}
