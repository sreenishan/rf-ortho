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

    // Use fallback dimensions (240×480 matches the SVG viewBox) until ResizeObserver fires
    const w = canvas.clientWidth || 240;
    const h = canvas.clientHeight || 480;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    camera.position.set(0, 0, 3.2);
    camera.lookAt(0, 0, 0);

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
        const scale = 1.6 / maxDim;
        model.scale.setScalar(scale);
        // Centre at origin
        const offset = centre.clone().multiplyScalar(scale);
        model.position.sub(offset);

        // Recompute scaled bounding box to fit camera precisely
        model.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(model);
        const scaledSize = scaledBox.getSize(new THREE.Vector3());
        const scaledCentre = scaledBox.getCenter(new THREE.Vector3());
        // Camera distance: fit the taller of height or width/aspect in view with 10% padding
        const fovRad = (45 * Math.PI) / 180;
        const aspect = (stateRef.current?.camera.aspect ?? 0.5);
        const halfH = scaledSize.y / 2;
        const halfW = scaledSize.x / 2 / aspect;
        const dist = (Math.max(halfH, halfW) / Math.tan(fovRad / 2)) * 1.1;
        if (stateRef.current) {
          stateRef.current.camera.position.set(scaledCentre.x, scaledCentre.y, dist);
          stateRef.current.camera.lookAt(scaledCentre.x, scaledCentre.y, 0);
        }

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
