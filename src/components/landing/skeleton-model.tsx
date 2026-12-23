'use client'

import { useEffect, useRef, useState } from 'react'
import { useFrame, useLoader, useThree, type ThreeEvent } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as THREE from 'three'
import { BoneMaterial, ease, materialOf } from './scene-kit'

export type RegionId = 'knee' | 'spine' | 'shoulder' | 'hip'
/** Order matches the channels baked into the model's `_region` attribute. */
const CHANNELS: RegionId[] = ['knee', 'spine', 'shoulder', 'hip']

/** The full skeleton, normalised to 2 units tall and centred on the origin. */
export function SkeletonModel({ region = null, motionOn, onPick }: { region?: RegionId | null; motionOn: boolean; onPick?: (point: THREE.Vector3) => void }) {
  const gltf = useLoader(GLTFLoader, '/landing/skeleton.glb')
  const geometry = (gltf.scene.getObjectByName('skeleton') as THREE.Mesh).geometry
  const mesh = useRef<THREE.Mesh>(null)
  const invalidate = useThree((s) => s.invalidate)
  const [material] = useState(() => new BoneMaterial({ color: '#8cc9ea', regions: true, rim: 1.15, rimPower: 1.7 }))
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => { invalidate() }, [region, invalidate])

  useFrame((_, delta) => {
    const v = materialOf(mesh)?.u.uRegion.value
    if (!v) return
    CHANNELS.forEach((id, i) => v.setComponent(i, ease(v.getComponent(i), id === region ? 1 : 0, 6, Math.min(delta, 0.05), motionOn)))
  })

  const pick = onPick && ((e: ThreeEvent<MouseEvent>) => { if (e.delta < 5) { e.stopPropagation(); onPick(e.point) } })
  return <mesh ref={mesh} geometry={geometry} material={material} onClick={pick} />
}
