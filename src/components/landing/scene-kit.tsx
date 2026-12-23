'use client'

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

/** Shared building blocks for the landing page's 3D scenes. */

export type SceneProps = { frameloop: 'always' | 'demand' | 'never'; motionOn: boolean; onReady: () => void }
export type View = { target: [number, number, number]; height: number; yaw: number; pitch?: number; minAspect?: number }

export const FOV = 30
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const VIEW_MARGIN = 1.02

/** Lit bone with a glowing edge (X-ray look) and an optional highlighted region read from the model's `_region` attribute. */
export class BoneMaterial extends THREE.MeshStandardMaterial {
  u = {
    uRim: { value: new THREE.Color('#22d3ee') },
    uRimPower: { value: 1.6 },
    uRimStrength: { value: 1.2 },
    uGlow: { value: 0 },
    uRegion: { value: new THREE.Vector4() },
    uHot: { value: new THREE.Color('#ff8a3d') },
  }
  private regions: boolean

  constructor({ rim = 1.2, rimPower = 1.6, regions = false, ...params }: THREE.MeshStandardMaterialParameters & { rim?: number; rimPower?: number; regions?: boolean }) {
    super({ vertexColors: true, roughness: 0.55, metalness: 0, ...params })
    this.u.uRimStrength.value = rim
    this.u.uRimPower.value = rimPower
    this.regions = regions
  }

  onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
    Object.assign(shader.uniforms, this.u)
    if (this.regions) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 _region;\nuniform vec4 uRegion;\nvarying float vHot;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot = clamp(dot(_region, uRegion), 0.0, 1.0);')
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uRim; uniform vec3 uHot; uniform float uRimPower; uniform float uRimStrength; uniform float uGlow;${this.regions ? '\nvarying float vHot;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float hot = ${this.regions ? 'vHot' : '0.0'};
        float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), uRimPower);
        totalEmissiveRadiance += uRim * rim * (uRimStrength + uGlow * 1.6) * (1.0 - hot) + uRim * uGlow * 0.14;
        totalEmissiveRadiance += uHot * hot * (0.32 + rim * 1.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, uHot, hot * 0.55);`)
  }

  customProgramCacheKey() { return `bone-${this.regions}` }
}

/** Damps towards a value, or jumps straight there when animations are off. */
export const ease = (from: number, to: number, speed: number, dt: number, animate: boolean) => (animate ? THREE.MathUtils.damp(from, to, speed, dt) : to)

/** Runs once the first frame has been drawn, so the still image can fade out. */
export function FirstFrame({ onReady }: { onReady: () => void }) {
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    requestAnimationFrame(onReady)
  })
  return null
}

/**
 * Moves the camera smoothly between views. Drag turns the model; pinch zooms. Vertical swipes still scroll the page
 * on touch screens and the mouse wheel is left alone, so the scene never traps the visitor.
 */
export function OrbitRig({ view, zoom = 1, spin = 0, motionOn, parallax = 0, onZoom }: {
  view: View; zoom?: number; spin?: number; motionOn: boolean; parallax?: number; onZoom?: (factor: number) => void
}) {
  const { gl, invalidate } = useThree()
  const frameloop = useThree((s) => s.frameloop)
  const s = useRef({ yaw: view.yaw, pitch: view.pitch ?? 0, dist: 0, target: new THREE.Vector3(...view.target), spin: 0, dragYaw: 0, dragPitch: 0, dragging: false, px: 0, py: 0 })

  useEffect(() => {
    const c = s.current
    const turn = Math.PI * 2
    c.yaw = view.yaw + ((((c.yaw - view.yaw + Math.PI) % turn) + turn) % turn) - Math.PI
    c.spin = 0
    c.dragYaw = 0
    c.dragPitch = 0
  }, [view])
  useEffect(() => { invalidate() }, [view, zoom, frameloop, motionOn, invalidate])

  useEffect(() => {
    const el = gl.domElement
    const points = new Map<number, { x: number; y: number }>()
    const spread = () => { const [a, b] = [...points.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    const down = (e: PointerEvent) => { points.set(e.pointerId, { x: e.clientX, y: e.clientY }); s.current.dragging = true }
    const move = (e: PointerEvent) => {
      const last = points.get(e.pointerId)
      if (!last) return
      if (points.size === 2) {
        const before = spread()
        points.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (before > 0) onZoom?.(spread() / before)
      } else {
        s.current.dragYaw -= (e.clientX - last.x) * 0.009
        if (e.pointerType === 'mouse') s.current.dragPitch = THREE.MathUtils.clamp(s.current.dragPitch + (e.clientY - last.y) * 0.006, -0.7, 0.9)
        points.set(e.pointerId, { x: e.clientX, y: e.clientY })
      }
      invalidate()
    }
    const up = (e: PointerEvent) => { points.delete(e.pointerId); s.current.dragging = points.size > 0 }
    const hover = (e: PointerEvent) => {
      s.current.px = (e.clientX / window.innerWidth) * 2 - 1
      s.current.py = (e.clientY / window.innerHeight) * 2 - 1
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    if (parallax) window.addEventListener('pointermove', hover, { passive: true })
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('pointermove', hover)
    }
  }, [gl, invalidate, parallax, onZoom])

  useFrame(({ camera, size }, delta) => {
    const c = s.current
    const dt = Math.min(delta, 0.05)
    if (motionOn && !c.dragging) c.spin += dt * spin
    const aspect = size.width / size.height
    const fit = Math.max(1, (view.minAspect ?? 0) / aspect)
    const dist = ((view.height * VIEW_MARGIN) / 2 / TAN) * fit / zoom
    const p = motionOn ? parallax : 0
    c.yaw = ease(c.yaw, view.yaw + c.spin + c.dragYaw - c.px * p, 5, dt, motionOn)
    c.pitch = ease(c.pitch, (view.pitch ?? 0) + c.dragPitch + c.py * p * 0.4, 5, dt, motionOn)
    c.dist = c.dist ? ease(c.dist, dist, 3.5, dt, motionOn) : dist
    c.target.set(ease(c.target.x, view.target[0], 3.5, dt, motionOn), ease(c.target.y, view.target[1], 3.5, dt, motionOn), ease(c.target.z, view.target[2], 3.5, dt, motionOn))
    camera.position.set(
      c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist,
      c.target.y + Math.sin(c.pitch) * c.dist,
      c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist,
    )
    camera.lookAt(c.target)
  })
  return null
}

/** Soft round glow used for joints and particles. */
function useGlowTexture() {
  const [texture] = useState(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(0.25, 'rgba(255,255,255,0.45)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  })
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

export function GlowPoints({ positions, size = 0.2, color = '#67e8f9', pulse = true }: { positions: [number, number, number][]; size?: number; color?: string; pulse?: boolean }) {
  const map = useGlowTexture()
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!pulse) return
    group.current?.children.forEach((o, i) => o.scale.setScalar(size * (1 + Math.sin(clock.elapsedTime * 2 + i * 0.9) * 0.18)))
  })
  return (
    <group ref={group}>
      {positions.map((p, i) => (
        <sprite key={i} position={p} scale={size}>
          <spriteMaterial map={map} color={color} transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} depthTest={false} />
        </sprite>
      ))}
    </group>
  )
}

export function Particles3D({ count = 90, radius = 1.3, height = 2.2 }: { count?: number; radius?: number; height?: number }) {
  const map = useGlowTexture()
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const p = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996
      const r = radius * (0.35 + 0.65 * ((i * 0.618) % 1))
      p.set([Math.cos(a) * r, (((i * 0.7548) % 1) - 0.5) * height, Math.sin(a) * r], i * 3)
    }
    return p
  }, [count, radius, height])
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.rotation.y = clock.elapsedTime * 0.05
    ref.current.position.y = Math.sin(clock.elapsedTime * 0.4) * 0.05
  })
  return (
    <points ref={ref}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial map={map} size={0.035} color="#7dd3fc" transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} />
    </points>
  )
}

/** Glowing rings under a model, with one ring that sweeps up and down like a scanner. */
export function Platform({ y, radius = 0.62, sweep = 0 }: { y: number; radius?: number; sweep?: number }) {
  const rings = useRef<THREE.Group>(null)
  const scan = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (rings.current) rings.current.rotation.y = t * 0.25
    if (scan.current) scan.current.position.y = y + sweep * (0.5 - 0.5 * Math.cos(t * 0.6))
  })
  const flat: [number, number, number] = [-Math.PI / 2, 0, 0]
  const glow = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide } as const
  return (
    <>
      <group ref={rings} position={[0, y, 0]}>
        {[[1, 0.012, 0.9], [0.8, 0.005, 0.6], [0.6, 0.005, 0.45], [1.22, 0.004, 0.35]].map(([k, w, opacity]) => (
          <mesh key={k} rotation={flat}><ringGeometry args={[radius * k - w, radius * k, 96]} /><meshBasicMaterial color="#22d3ee" opacity={opacity} {...glow} /></mesh>
        ))}
        <mesh rotation={flat}><ringGeometry args={[radius * 1.06, radius * 1.12, 64, 1, 0, 1.6]} /><meshBasicMaterial color="#2dd4bf" opacity={0.7} {...glow} /></mesh>
        <mesh rotation={flat}><ringGeometry args={[radius * 1.06, radius * 1.12, 64, 1, 3.1, 1.1]} /><meshBasicMaterial color="#22d3ee" opacity={0.6} {...glow} /></mesh>
        <mesh rotation={flat}><circleGeometry args={[radius, 64]} /><meshBasicMaterial color="#0891b2" opacity={0.13} {...glow} /></mesh>
      </group>
      {sweep > 0 && (
        <mesh ref={scan} rotation={flat} position={[0, y, 0]}><ringGeometry args={[radius * 0.72, radius * 0.735, 96]} /><meshBasicMaterial color="#67e8f9" opacity={0.5} {...glow} /></mesh>
      )}
    </>
  )
}

export function BlueLights() {
  return (
    <>
      <hemisphereLight args={['#bfe9ff', '#06203f', 0.9]} />
      <directionalLight position={[-2.5, 3, 4]} intensity={1.7} color="#e0f4ff" />
      <directionalLight position={[3.5, 1.5, -3]} intensity={2.4} color="#2dd4bf" />
      <directionalLight position={[-3.5, 0.5, -3]} intensity={2.4} color="#38bdf8" />
    </>
  )
}

export const materialOf = (mesh: RefObject<THREE.Mesh | null>) => mesh.current?.material as BoneMaterial | undefined
