'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as THREE from 'three'
import { BoneMaterial, ease, FirstFrame, FOV, materialOf, OrbitRig, Particles3D, Platform, type SceneProps, type View } from './scene-kit'
import { LabelLayer, LabelTracker } from './scene-labels'

export type KneePart = 'femur' | 'tibia' | 'fibula' | 'patella' | 'cartilage' | 'meniscus' | 'ligaments'

const VIEW: View = { target: [0, -0.02, 0], height: 2.15, yaw: 0.45, pitch: 0.06, minAspect: 0.85 }
const PARTS: { id: KneePart; color: string; rim: number; label: string; at: [number, number, number] }[] = [
  { id: 'femur', color: '#ecdcc0', rim: 0.55, label: 'Femur', at: [0.23, 0.62, 0.16] },
  { id: 'tibia', color: '#ecdcc0', rim: 0.55, label: 'Tibia', at: [0.1, -0.62, 0.14] },
  { id: 'fibula', color: '#ecdcc0', rim: 0.55, label: 'Fibula', at: [0.42, -0.45, -0.12] },
  { id: 'patella', color: '#f3e3c6', rim: 0.55, label: 'Patella', at: [0.08, 0.24, 0.48] },
  { id: 'cartilage', color: '#4db5ff', rim: 0.8, label: 'Cartilage', at: [-0.2, 0.3, 0.24] },
  { id: 'meniscus', color: '#2f8dff', rim: 1.1, label: 'Meniscus', at: [0.36, 0.03, 0.02] },
  { id: 'ligaments', color: '#d3e6f5', rim: 0.7, label: 'Ligaments', at: [-0.42, 0, 0] },
]
const LABEL_POINTS = PARTS.map((p) => p.at)
/** Selecting one of these fades the bones so it can be seen inside the joint. */
const INNER: KneePart[] = ['cartilage', 'meniscus', 'ligaments']

function Part({ id, color, rim, geometry, selected, hovered, motionOn, onPick, onHover }: {
  id: KneePart; color: string; rim: number; geometry: THREE.BufferGeometry; selected: KneePart | null; hovered: boolean; motionOn: boolean
  onPick: (id: KneePart) => void; onHover: (id: KneePart | null) => void
}) {
  const mesh = useRef<THREE.Mesh>(null)
  const invalidate = useThree((s) => s.invalidate)
  const [material] = useState(() => new BoneMaterial({ color, rim, rimPower: 2.2, transparent: true, side: THREE.DoubleSide }))
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => { invalidate() }, [selected, hovered, invalidate])

  const active = selected === id
  const faded = selected !== null && !active && INNER.includes(selected)
  useFrame((_, delta) => {
    const m = materialOf(mesh)
    if (!m) return
    const dt = Math.min(delta, 0.05)
    m.opacity = ease(m.opacity, faded ? 0.22 : 1, 6, dt, motionOn)
    m.depthWrite = !faded
    m.u.uGlow.value = ease(m.u.uGlow.value, active ? 1 : hovered ? 0.5 : 0, 8, dt, motionOn)
  })
  return (
    <mesh
      ref={mesh} geometry={geometry} material={material} renderOrder={faded ? 2 : 1}
      onClick={(e) => { if (e.delta < 5) { e.stopPropagation(); onPick(id) } }}
      onPointerOver={(e) => { e.stopPropagation(); onHover(id) }}
      onPointerOut={() => onHover(null)}
    />
  )
}

function Knee({ selected, motionOn, onPick }: { selected: KneePart | null; motionOn: boolean; onPick: (id: KneePart) => void }) {
  const gltf = useLoader(GLTFLoader, '/landing/knee.glb')
  const [hovered, setHovered] = useState<KneePart | null>(null)
  return (
    <>
      {PARTS.map((p) => (
        <Part key={p.id} {...p} geometry={(gltf.scene.getObjectByName(p.id) as THREE.Mesh).geometry} selected={selected} hovered={hovered === p.id} motionOn={motionOn} onPick={onPick} onHover={setHovered} />
      ))}
    </>
  )
}

export default function KneeScene({ frameloop, motionOn, onReady, selected, zoom, compact, onZoom, onPick }: SceneProps & {
  selected: KneePart | null; zoom: number; compact: boolean; onZoom: (factor: number) => void; onPick: (id: KneePart) => void
}) {
  const labels = useRef<HTMLDivElement>(null)
  return (
    <>
      <Canvas camera={{ position: [0, 0, 4], fov: FOV }} gl={{ antialias: true, alpha: true }} dpr={[1, 1.75]} frameloop={frameloop}>
        <hemisphereLight args={['#dff3ff', '#0a2a4a', 0.9]} />
        <directionalLight position={[-2, 3, 4]} intensity={2.1} color="#fff1dc" />
        <directionalLight position={[4, 1, -2]} intensity={2.4} color="#38bdf8" />
        <directionalLight position={[-4, 0, -2]} intensity={1.8} color="#2dd4bf" />
        <Suspense fallback={null}>
          <Knee selected={selected} motionOn={motionOn} onPick={onPick} />
          <Platform y={-0.98} radius={0.6} />
          {!compact && <Particles3D count={50} />}
          <FirstFrame onReady={onReady} />
        </Suspense>
        <OrbitRig view={VIEW} zoom={zoom} spin={selected ? 0.1 : 0.2} motionOn={motionOn} onZoom={onZoom} />
        <LabelTracker layer={labels} points={LABEL_POINTS} />
      </Canvas>
      <LabelLayer ref={labels}>
        {PARTS.map((p) => {
          const left = p.at[0] < 0
          return (
            <div key={p.id} className="absolute top-0 left-0">
              <div className={`flex -translate-y-1/2 items-center ${compact && p.id !== selected ? 'invisible' : ''} ${left ? '-translate-x-full flex-row-reverse' : ''}`}>
                <span className="size-1.5 rounded-full bg-white shadow-[0_0_8px_#22d3ee]" />
                <span className="h-px w-3 bg-cyan-200/70 md:w-12" />
                <button
                  type="button" onClick={() => onPick(p.id)} aria-pressed={selected === p.id}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${selected === p.id ? 'border-cyan-300 bg-cyan-700 text-white' : 'border-cyan-300/25 bg-[#071a33]/90 text-slate-100 hover:border-cyan-300/70'}`}
                >{p.label}</button>
              </div>
            </div>
          )
        })}
      </LabelLayer>
    </>
  )
}
