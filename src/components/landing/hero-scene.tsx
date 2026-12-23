'use client'

import { useRef, useMemo, useEffect, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

type Triple = [number, number, number]

/* ─── Shared material helpers ───────────────────────────────────────────────── */
function boneMat() {
  return new THREE.MeshStandardMaterial({
    color: '#0f766e', emissive: '#14b8a6', emissiveIntensity: 0.35,
    metalness: 0.2, roughness: 0.6,
  })
}
function jointMat() {
  return new THREE.MeshStandardMaterial({
    color: '#0d9488', emissive: '#2dd4bf', emissiveIntensity: 0.55,
    metalness: 0.4, roughness: 0.3,
  })
}

/* ─── Bone segment (capsule from point A to B) ───────────────────────────────── */
function Bone({ a, b, r = 0.025 }: { a: Triple; b: Triple; r?: number }) {
  const [pos, quat, len] = useMemo<[Triple, THREE.Quaternion, number]>(() => {
    const va = new THREE.Vector3(...a)
    const vb = new THREE.Vector3(...b)
    const dir = vb.clone().sub(va)
    const length = dir.length()
    const mid = va.clone().add(vb).multiplyScalar(0.5)
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), dir.normalize(),
    )
    return [mid.toArray() as Triple, q, length]
  }, [a, b])

  return (
    <mesh position={pos} quaternion={quat}>
      <capsuleGeometry args={[r, Math.max(len - r * 2, 0.001), 4, 8]} />
      <meshStandardMaterial color="#0f766e" emissive="#14b8a6" emissiveIntensity={0.35} metalness={0.2} roughness={0.6} />
    </mesh>
  )
}

/* ─── Joint sphere ───────────────────────────────────────────────────────────── */
function Joint({ pos, r = 0.045 }: { pos: Triple; r?: number }) {
  return (
    <mesh position={pos}>
      <sphereGeometry args={[r, 14, 14]} />
      <meshStandardMaterial color="#0d9488" emissive="#2dd4bf" emissiveIntensity={0.55} metalness={0.4} roughness={0.3} />
    </mesh>
  )
}

/* ─── Rib pair (curved tube) ─────────────────────────────────────────────────── */
function RibPair({ y, w, d }: { y: number; w: number; d: number }) {
  const mat = useMemo(boneMat, [])

  const [gR, gL] = useMemo(() => {
    const make = (side: 1 | -1) => {
      const pts: THREE.Vector3[] = []
      for (let i = 0; i <= 24; i++) {
        const t = i / 24
        const angle = t * Math.PI
        pts.push(new THREE.Vector3(
          side * Math.sin(angle) * w,
          y + Math.sin(angle) * 0.02,
          t * d,
        ))
      }
      const curve = new THREE.CatmullRomCurve3(pts)
      return new THREE.TubeGeometry(curve, 20, 0.011, 6, false)
    }
    return [make(1), make(-1)]
  }, [y, w, d])

  useEffect(() => () => { gR.dispose(); gL.dispose() }, [gR, gL])

  return (
    <>
      <mesh geometry={gR} material={mat} />
      <mesh geometry={gL} material={mat} />
    </>
  )
}

/* ─── Scan ring (CT-scanner effect) ─────────────────────────────────────────── */
function ScanRing() {
  const ref = useRef<THREE.Mesh>(null)
  const matRef = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ref.current)    ref.current.position.y = Math.sin(t * 0.3) * 1.4
    if (matRef.current) matRef.current.opacity   = 0.12 + Math.abs(Math.sin(t * 0.3)) * 0.22
  })
  return (
    <mesh ref={ref} rotation={[Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.75, 0.80, 48]} />
      <meshBasicMaterial ref={matRef} color="#0d9488" transparent side={THREE.DoubleSide} />
    </mesh>
  )
}

/* ─── Full skeleton ──────────────────────────────────────────────────────────── */
function Skeleton() {
  const groupRef = useRef<THREE.Group>(null)
  const { mouse } = useThree()

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    groupRef.current.rotation.y = clock.getElapsedTime() * 0.28
    groupRef.current.rotation.x += (mouse.y * 0.08 - groupRef.current.rotation.x) * 0.05
    groupRef.current.rotation.z += (-mouse.x * 0.04 - groupRef.current.rotation.z) * 0.05
  })

  return (
    <group ref={groupRef} scale={1.3}>
      {/* ── Skull ──────────────────────────── */}
      <mesh position={[0, 1.56, 0]}>
        <sphereGeometry args={[0.11, 16, 16]} />
        <meshStandardMaterial color="#0f766e" emissive="#14b8a6" emissiveIntensity={0.4} metalness={0.3} roughness={0.5} />
      </mesh>
      {/* Jaw */}
      <mesh position={[0, 1.42, 0.03]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.09, 0.04, 0.07]} />
        <meshStandardMaterial color="#0f766e" emissive="#14b8a6" emissiveIntensity={0.3} />
      </mesh>

      {/* ── Spine ──────────────────────────── */}
      <Bone a={[0, 1.37, 0]} b={[0, 1.08, 0]} r={0.021} />   {/* cervical */}
      <Bone a={[0, 1.08, 0]} b={[0, 0.63, 0]} r={0.027} />   {/* thoracic */}
      <Bone a={[0, 0.63, 0]} b={[0, 0.28, 0]} r={0.030} />   {/* lumbar   */}

      {/* ── Pelvis (torus ring) ─────────────── */}
      <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.21, 0.025, 8, 28]} />
        <meshStandardMaterial color="#0f766e" emissive="#14b8a6" emissiveIntensity={0.4} />
      </mesh>
      {/* Sacrum */}
      <Bone a={[0, 0.27, 0]} b={[0, 0.14, 0]} r={0.030} />

      {/* ── Hip joints ─────────────────────── */}
      <Joint pos={[-0.21, 0.08, 0]} r={0.055} />
      <Joint pos={[ 0.21, 0.08, 0]} r={0.055} />

      {/* ── Femurs ─────────────────────────── */}
      <Bone a={[-0.21, 0.08, 0]} b={[-0.22, -0.46, 0]} r={0.030} />
      <Bone a={[ 0.21, 0.08, 0]} b={[ 0.22, -0.46, 0]} r={0.030} />

      {/* ── Knee joints ────────────────────── */}
      <Joint pos={[-0.22, -0.49, 0]} r={0.044} />
      <Joint pos={[ 0.22, -0.49, 0]} r={0.044} />

      {/* ── Tibias ─────────────────────────── */}
      <Bone a={[-0.22, -0.51, 0]} b={[-0.21, -0.95, 0]} r={0.023} />
      <Bone a={[ 0.22, -0.51, 0]} b={[ 0.21, -0.95, 0]} r={0.023} />

      {/* ── Ankle joints ───────────────────── */}
      <Joint pos={[-0.21, -0.97, 0]} r={0.028} />
      <Joint pos={[ 0.21, -0.97, 0]} r={0.028} />

      {/* ── Feet ───────────────────────────── */}
      <mesh position={[-0.21, -1.00, 0.07]}>
        <boxGeometry args={[0.07, 0.025, 0.14]} />
        <meshStandardMaterial color="#0f766e" emissive="#14b8a6" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[ 0.21, -1.00, 0.07]}>
        <boxGeometry args={[0.07, 0.025, 0.14]} />
        <meshStandardMaterial color="#0f766e" emissive="#14b8a6" emissiveIntensity={0.3} />
      </mesh>

      {/* ── Clavicles ──────────────────────── */}
      <Bone a={[0, 1.08, 0.04]} b={[-0.33, 1.05, 0]} r={0.016} />
      <Bone a={[0, 1.08, 0.04]} b={[ 0.33, 1.05, 0]} r={0.016} />

      {/* ── Shoulder joints ────────────────── */}
      <Joint pos={[-0.35, 1.03, 0]} r={0.044} />
      <Joint pos={[ 0.35, 1.03, 0]} r={0.044} />

      {/* ── Humerus ────────────────────────── */}
      <Bone a={[-0.35, 1.03, 0]} b={[-0.46, 0.62, 0]} r={0.023} />
      <Bone a={[ 0.35, 1.03, 0]} b={[ 0.46, 0.62, 0]} r={0.023} />

      {/* ── Elbow joints ───────────────────── */}
      <Joint pos={[-0.47, 0.60, 0]} r={0.033} />
      <Joint pos={[ 0.47, 0.60, 0]} r={0.033} />

      {/* ── Radius / ulna ──────────────────── */}
      <Bone a={[-0.47, 0.60, 0]} b={[-0.49, 0.26, 0]} r={0.016} />
      <Bone a={[ 0.47, 0.60, 0]} b={[ 0.49, 0.26, 0]} r={0.016} />

      {/* ── Wrist joints ───────────────────── */}
      <Joint pos={[-0.49, 0.24, 0]} r={0.028} />
      <Joint pos={[ 0.49, 0.24, 0]} r={0.028} />

      {/* ── Sternum ────────────────────────── */}
      <Bone a={[0, 1.03, 0.05]} b={[0, 0.63, 0.06]} r={0.016} />

      {/* ── Ribs (6 pairs, top to bottom) ──── */}
      <RibPair y={1.00} w={0.11} d={0.08} />
      <RibPair y={0.92} w={0.14} d={0.09} />
      <RibPair y={0.84} w={0.16} d={0.10} />
      <RibPair y={0.76} w={0.17} d={0.10} />
      <RibPair y={0.70} w={0.17} d={0.09} />
      <RibPair y={0.65} w={0.15} d={0.08} />
    </group>
  )
}

/* ─── Canvas wrapper ─────────────────────────────────────────────────────────── */
export default function HeroScene() {
  const [prefersReduced, setPrefersReduced] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReduced(mq.matches)
    const handler = () => setPrefersReduced(mq.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  return (
    <Canvas
      camera={{ position: [0, 0.1, 4.0], fov: 44 }}
      gl={{ antialias: true, alpha: true }}
      style={{ background: 'transparent' }}
      dpr={[1, 1.5]}
    >
      {/* Lighting */}
      <ambientLight intensity={0.25} />
      <pointLight position={[0, 2,  3]}  intensity={2.0} color="#0d9488" />
      <pointLight position={[3, 0,  2]}  intensity={1.0} color="#0891b2" />
      <pointLight position={[-3, 0, 2]}  intensity={1.0} color="#0891b2" />
      <pointLight position={[0, -2, 1]}  intensity={0.6} color="#155e75" />

      <Skeleton />
      {!prefersReduced && <ScanRing />}
    </Canvas>
  )
}
