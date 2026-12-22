"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

type View = "front" | "back";

export function SkeletonViewer({ view }: { view: View }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    model: THREE.Group | null;
    animId: number;
    targetY: number;
    currentY: number;
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
    camera.position.set(0, 1.0, 3.2);
    camera.lookAt(0, 1.0, 0);

    // Lighting — clinical white
    const ambient = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambient);
    const front = new THREE.DirectionalLight(0xffffff, 1.8);
    front.position.set(0, 4, 4);
    scene.add(front);
    const fill = new THREE.DirectionalLight(0xcce8ff, 0.8);
    fill.position.set(-3, 2, -2);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.6);
    rim.position.set(2, 5, -3);
    scene.add(rim);

    const loader = new GLTFLoader();
    let model: THREE.Group | null = null;

    loader.load(
      "/skeleton.glb",
      (gltf) => {
        model = gltf.scene;

        // Centre + scale to fill the viewport
        const box = new THREE.Box3().setFromObject(model);
        const centre = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 2.0 / maxDim;
        model.scale.setScalar(scale);
        model.position.sub(centre.multiplyScalar(scale));
        // Shift up so the full skeleton sits in frame
        model.position.y += 0.05;

        // Teal-tinted bone material
        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.material = new THREE.MeshStandardMaterial({
              color: new THREE.Color(0x0f9d94),
              roughness: 0.55,
              metalness: 0.15,
              transparent: true,
              opacity: 0.92,
            });
          }
        });

        // Initial rotation
        const targetY = view === "back" ? Math.PI : 0;
        model.rotation.y = targetY;
        if (stateRef.current) {
          stateRef.current.model = model;
          stateRef.current.targetY = targetY;
          stateRef.current.currentY = targetY;
        }
        scene.add(model);
      },
      undefined,
      (err) => console.error("GLB load error", err),
    );

    const targetY = view === "back" ? Math.PI : 0;

    stateRef.current = {
      renderer,
      scene,
      camera,
      model,
      animId: 0,
      targetY,
      currentY: targetY,
    };

    const animate = () => {
      const s = stateRef.current;
      if (!s) return;
      s.animId = requestAnimationFrame(animate);
      // Smooth rotation lerp
      if (s.model) {
        s.currentY += (s.targetY - s.currentY) * 0.12;
        s.model.rotation.y = s.currentY;
      }
      s.renderer.render(s.scene, s.camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      const s = stateRef.current;
      if (!s || !canvas) return;
      s.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
      s.camera.aspect = canvas.clientWidth / canvas.clientHeight;
      s.camera.updateProjectionMatrix();
    });
    ro.observe(canvas);

    return () => {
      cancelAnimationFrame(stateRef.current?.animId ?? 0);
      ro.disconnect();
      renderer.dispose();
      stateRef.current = null;
    };
  }, []);

  // Update rotation when view changes
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    s.targetY = view === "back" ? Math.PI : 0;
  }, [view]);

  return (
    <canvas
      ref={canvasRef}
      className="block h-full w-full"
      style={{ touchAction: "none" }}
      aria-hidden
    />
  );
}
