'use client'

import { Suspense, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import type * as THREE from 'three'
import { BlueLights, FirstFrame, FOV, OrbitRig, Platform, type SceneProps, type View } from './scene-kit'
import { LabelLayer, LabelTracker } from './scene-labels'
import { SkeletonModel, type RegionId } from './skeleton-model'

const FULL: View = { target: [0, -0.03, 0], height: 2.3, yaw: -0.3, pitch: 0.08, minAspect: 0.6 }
const VIEWS: Record<RegionId, View> = {
  knee: { target: [0, -0.5, -0.03], height: 0.72, yaw: 0.35, pitch: 0.05, minAspect: 0.9 },
  spine: { target: [0, 0.4, -0.05], height: 1.3, yaw: 2.3, pitch: 0.08, minAspect: 0.7 },
  shoulder: { target: [0.1, 0.6, -0.04], height: 0.75, yaw: 0.55, pitch: 0.12, minAspect: 0.9 },
  hip: { target: [0, 0.03, 0], height: 0.75, yaw: -0.3, pitch: 0.06, minAspect: 0.9 },
}
const PINS: { id: RegionId; label: string; at: [number, number, number] }[] = [
  { id: 'shoulder', label: 'Shoulder', at: [0.24, 0.63, 0] },
  { id: 'spine', label: 'Spine', at: [0, 0.25, 0] },
  { id: 'hip', label: 'Hip', at: [-0.13, 0.03, 0.03] },
  { id: 'knee', label: 'Knee', at: [0.12, -0.48, 0.03] },
]

const PIN_POINTS = PINS.map((p) => p.at)

/** The region nearest to where the visitor clicked on the bones. */
function regionAt(p: THREE.Vector3): RegionId | null {
  const x = Math.abs(p.x)
  if (Math.hypot(x - 0.1, p.y + 0.5) < 0.17) return 'knee'
  if (Math.hypot(x - 0.21, p.y - 0.6) < 0.16) return 'shoulder'
  if (p.y > -0.14 && p.y < 0.2 && x > 0.05 && x < 0.24) return 'hip'
  if (x < 0.07 && p.y > 0 && p.y < 0.78) return 'spine'
  return null
}

export default function AnatomyScene({ frameloop, motionOn, onReady, region, zoom, onZoom, onPick }: SceneProps & {
  region: RegionId | null; zoom: number; onZoom: (factor: number) => void; onPick: (id: RegionId) => void
}) {
  const labels = useRef<HTMLDivElement>(null)
  return (
    <>
      <Canvas camera={{ position: [0, 0, 4.4], fov: FOV, near: 0.05 }} gl={{ antialias: true, alpha: true }} dpr={[1, 1.6]} frameloop={frameloop}>
        <BlueLights />
        <Suspense fallback={null}>
          <SkeletonModel region={region} motionOn={motionOn} onPick={(p) => { const id = regionAt(p); if (id) onPick(id) }} />
          <Platform y={-1.01} radius={0.56} />
          <FirstFrame onReady={onReady} />
        </Suspense>
        <OrbitRig view={region ? VIEWS[region] : FULL} zoom={zoom} spin={region ? 0.12 : 0.22} motionOn={motionOn} onZoom={onZoom} />
        <LabelTracker layer={labels} points={PIN_POINTS} />
      </Canvas>
      <LabelLayer ref={labels}>
        {PINS.map((pin) => (
          <div key={pin.id} className="absolute top-0 left-0">
            <button
              type="button"
              onClick={() => onPick(pin.id)}
              aria-label={`Show the ${pin.label.toLowerCase()}`}
              aria-pressed={region === pin.id}
              className={`group flex size-10 -translate-1/2 items-center justify-center transition-opacity ${region && region !== pin.id ? 'invisible opacity-0' : ''}`}
            >
              <span className={`lp-pulse size-3.5 rounded-full border-2 border-white/90 ${region === pin.id ? 'bg-orange-400' : 'bg-cyan-400'}`} />
              <span className="pointer-events-none absolute left-9 rounded-full border border-cyan-300/30 bg-[#071a33]/90 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-white">{pin.label}</span>
            </button>
          </div>
        ))}
      </LabelLayer>
    </>
  )
}
