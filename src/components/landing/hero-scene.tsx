'use client'

import { Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { BlueLights, FirstFrame, FOV, GlowPoints, OrbitRig, Particles3D, Platform, type SceneProps, type View } from './scene-kit'
import { SkeletonModel } from './skeleton-model'

const VIEW: View = { target: [0, -0.04, 0], height: 2.34, yaw: -0.35, pitch: 0.1, minAspect: 0.62 }
const JOINTS: [number, number, number][] = [
  [0.21, 0.62, -0.05], [-0.21, 0.62, -0.05], [0.1, 0.0, 0], [-0.1, 0.0, 0], [0.1, -0.5, -0.02], [-0.1, -0.5, -0.02],
]

function Floating({ motionOn }: { motionOn: boolean }) {
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (group.current) group.current.position.y = motionOn ? 0.02 + Math.sin(clock.elapsedTime * 1.1) * 0.02 : 0 })
  return (
    <group ref={group}>
      <SkeletonModel motionOn={motionOn} />
      <GlowPoints positions={JOINTS} size={0.24} pulse={motionOn} />
    </group>
  )
}

export default function HeroScene({ frameloop, motionOn, onReady, light }: SceneProps & { light: boolean }) {
  return (
    <Canvas camera={{ position: [0, 0, 4.4], fov: FOV }} gl={{ antialias: true, alpha: true }} dpr={light ? [1, 1.4] : [1, 1.75]} frameloop={frameloop} aria-hidden>
      <BlueLights />
      <Suspense fallback={null}>
        <Floating motionOn={motionOn} />
        <Platform y={-1.03} radius={0.56} sweep={light ? 0 : 2} />
        <Particles3D count={light ? 36 : 110} />
        <FirstFrame onReady={onReady} />
      </Suspense>
      <OrbitRig view={VIEW} spin={0.28} motionOn={motionOn} parallax={0.25} />
    </Canvas>
  )
}
