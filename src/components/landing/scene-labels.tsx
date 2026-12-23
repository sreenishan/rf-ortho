'use client'

import { useState, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

type Point = readonly [number, number, number]

/** Goes inside the Canvas, after the camera rig. Moves each child of `layer` to its 3D point on every frame. */
export function LabelTracker({ layer, points }: { layer: RefObject<HTMLDivElement | null>; points: readonly Point[] }) {
  const [v] = useState(() => new THREE.Vector3())
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld()
    points.forEach((p, i) => {
      const el = layer.current?.children[i] as HTMLElement | undefined
      if (!el) return
      v.set(p[0], p[1], p[2]).project(camera)
      el.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0)`
    })
  })
  return null
}

/** Goes beside the Canvas. Plain page elements, one child per point and in the same order. */
export function LabelLayer({ ref, children }: { ref: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  return <div ref={ref} className="pointer-events-none absolute inset-0 [&_button]:pointer-events-auto">{children}</div>
}
