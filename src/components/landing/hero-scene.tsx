'use client'

import { Suspense, useEffect, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as THREE from 'three'

const START_YAW = 0.35
const FOV = 30
const VISIBLE_HEIGHT = 2.2 // the model is normalised to 2 units tall

type Pointer = { x: number; y: number; drag: number }

function Skeleton({ pointer, still, onReady }: { pointer: RefObject<Pointer>; still: boolean; onReady: () => void }) {
  const gltf = useLoader(GLTFLoader, '/landing/skeleton.glb')
  const geometry = (gltf.scene.getObjectByName('skeleton') as THREE.Mesh).geometry
  const group = useRef<THREE.Group>(null)
  const spin = useRef(START_YAW)

  useEffect(onReady, [onReady])

  useFrame((_, delta) => {
    const g = group.current
    if (!g) return
    if (still) {
      g.rotation.set(0, START_YAW + pointer.current.drag, 0)
      return
    }
    const dt = Math.min(delta, 0.05)
    spin.current += dt * 0.25
    const targetYaw = spin.current + pointer.current.drag + pointer.current.x * 0.3
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetYaw, 6, dt)
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, pointer.current.y * 0.06, 4, dt)
  })

  return (
    <group ref={group} rotation={[0, START_YAW, 0]}>
      <mesh geometry={geometry}>
        <meshStandardMaterial vertexColors color="#efe6d3" roughness={0.55} metalness={0} envMapIntensity={0.55} />
      </mesh>
    </group>
  )
}

function DragToRotate({ pointer }: { pointer: RefObject<Pointer> }) {
  const { gl, invalidate } = useThree()
  useEffect(() => {
    const el = gl.domElement
    let last: number | null = null
    const down = (e: PointerEvent) => { last = e.clientX; el.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => {
      if (last === null) return
      pointer.current.drag += (e.clientX - last) * 0.01
      last = e.clientX
      invalidate()
    }
    const up = () => { last = null }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [gl, invalidate, pointer])
  return null
}

export default function HeroScene({ still, onReady }: { still: boolean; onReady: () => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const pointer = useRef<Pointer>({ x: 0, y: 0, drag: 0 })
  const [onScreen, setOnScreen] = useState(true)

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting))
    if (wrap.current) io.observe(wrap.current)
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => { io.disconnect(); window.removeEventListener('pointermove', move) }
  }, [])

  const distance = VISIBLE_HEIGHT / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))

  return (
    <div ref={wrap} className="h-full w-full [&_canvas]:touch-pan-y cursor-grab active:cursor-grabbing">
      <Canvas
        camera={{ position: [0, 0, distance], fov: FOV }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 1.75]}
        frameloop={!onScreen ? 'never' : still ? 'demand' : 'always'}
      >
        <directionalLight position={[-2.5, 3, 4]} intensity={2.4} color="#fff4e2" />
        <directionalLight position={[3.5, 1.5, -3]} intensity={3} color="#2dd4bf" />
        <directionalLight position={[-3.5, 0.5, -3]} intensity={2.2} color="#22d3ee" />
        <Suspense fallback={null}>
          <Skeleton pointer={pointer} still={still} onReady={onReady} />
          <Environment resolution={64} frames={1}>
            <Lightformer intensity={2} color="#ffffff" position={[0, 4, 3]} scale={[6, 3, 1]} />
            <Lightformer intensity={1.2} color="#5eead4" position={[4, 0, 0]} rotation-y={-Math.PI / 2} scale={[4, 5, 1]} />
            <Lightformer intensity={0.8} color="#67e8f9" position={[-4, 0, 0]} rotation-y={Math.PI / 2} scale={[4, 5, 1]} />
          </Environment>
        </Suspense>
        <DragToRotate pointer={pointer} />
      </Canvas>
    </div>
  )
}
