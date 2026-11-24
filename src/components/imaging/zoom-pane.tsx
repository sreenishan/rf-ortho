"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type Transform = { scale: number; x: number; y: number };
export const IDENTITY: Transform = { scale: 1, x: 0, y: 0 };

const MIN = 1;
const MAX = 8;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Image viewer with pinch-zoom / pan (touch, pen), wheel zoom about the cursor and drag-pan (mouse),
 * double-tap to zoom in/out, and arrow / +/- / 0 keys. The transform can be controlled (for linked
 * side-by-side compare) or left internal.
 */
export function ZoomPane({
  src,
  alt,
  transform: controlled,
  onTransform,
  invert,
  contrast = 1,
  brightness = 1,
  className,
  overlay,
  drawing,
  onNaturalSize,
}: {
  src: string;
  alt: string;
  transform?: Transform;
  onTransform?: (t: Transform) => void;
  invert?: boolean;
  contrast?: number;
  brightness?: number;
  className?: string;
  /** Drawn on top of the image inside the same zoom/pan transform (measurements). */
  overlay?: (zoom: number) => React.ReactNode;
  /** A measuring tool is active: one finger/mouse places points instead of panning; pinch still zooms. */
  drawing?: boolean;
  onNaturalSize?: (w: number, h: number) => void;
}) {
  const [internal, setInternal] = useState<Transform>(IDENTITY);
  const t = controlled ?? internal;
  const internalRef = useRef<Transform>(IDENTITY);
  const setT = useCallback(
    (next: Transform | ((p: Transform) => Transform)) => {
      const value = typeof next === "function" ? next(controlled ?? internalRef.current) : next;
      internalRef.current = value;
      if (onTransform) onTransform(value);
      if (!controlled) setInternal(value);
    },
    [controlled, onTransform],
  );
  useEffect(() => {
    internalRef.current = t;
  }, [t]);

  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; scale: number; mid: { x: number; y: number }; start: Transform } | null>(null);
  const lastTap = useRef(0);

  /** Zoom keeping the point (cx, cy) — relative to the box centre — fixed on screen. */
  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number, from?: Transform) =>
      setT((p) => {
        const base = from ?? p;
        const scale = clamp(base.scale * factor, MIN, MAX);
        const k = scale / base.scale;
        const x = scale === 1 ? 0 : cx - (cx - base.x) * k;
        const y = scale === 1 ? 0 : cy - (cy - base.y) * k;
        return { scale, x, y };
      }),
    [setT],
  );

  const rel = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  };

  // Wheel must be non-passive to prevent page scroll while zooming.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = rel(e);
      zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, rel(e));
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        scale: t.scale,
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        start: t,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = rel(e);
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt(dist / pinch.current.dist, pinch.current.mid.x, pinch.current.mid.y, pinch.current.start);
      return;
    }
    if (pointers.current.size === 1 && t.scale > 1 && !drawing) {
      setT((p) => ({ ...p, x: p.x + cur.x - prev.x, y: p.y + cur.y - prev.y }));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    // Double tap / double click toggles 1× ↔ 2.5× (not while measuring: taps place points).
    if (!drawing && (e.pointerType !== "mouse" || e.detail === 2)) {
      const now = Date.now();
      if (now - lastTap.current < 300 || e.detail === 2) {
        const p = rel(e);
        if (t.scale > 1.05) setT(IDENTITY);
        else zoomAt(2.5, p.x, p.y);
        lastTap.current = 0;
      } else lastTap.current = now;
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 40;
    const map: Record<string, () => void> = {
      "+": () => zoomAt(1.25, 0, 0),
      "=": () => zoomAt(1.25, 0, 0),
      "-": () => zoomAt(0.8, 0, 0),
      "0": () => setT(IDENTITY),
      ArrowLeft: () => setT((p) => ({ ...p, x: p.x + step })),
      ArrowRight: () => setT((p) => ({ ...p, x: p.x - step })),
      ArrowUp: () => setT((p) => ({ ...p, y: p.y + step })),
      ArrowDown: () => setT((p) => ({ ...p, y: p.y - step })),
    };
    if (map[e.key]) {
      e.preventDefault();
      map[e.key]();
    }
  };

  return (
    <div
      ref={box}
      tabIndex={0}
      role="img"
      aria-label={`${alt}. Zoom ${Math.round(t.scale * 100)}%. Use plus, minus, zero and arrow keys.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={cn(
        "relative touch-none overflow-hidden bg-black outline-none select-none focus-visible:ring-2 focus-visible:ring-ring",
        drawing ? "cursor-crosshair" : t.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
        className,
      )}
    >
      <div className="absolute inset-0 will-change-transform" style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.scale})` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL, full resolution needed */}
        <img
          src={src}
          alt=""
          draggable={false}
          onLoad={(e) => onNaturalSize?.(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          // Image adjustments never touch the measurements drawn on top.
          style={{ filter: `${invert ? "invert(1) " : ""}contrast(${contrast}) brightness(${brightness})` }}
        />
        {overlay?.(t.scale)}
      </div>
      {t.scale > 1.01 && (
        <span className="num pointer-events-none absolute right-2 bottom-2 rounded-md bg-black/70 px-1.5 py-0.5 text-caption text-white">
          {Math.round(t.scale * 100)}%
        </span>
      )}
    </div>
  );
}
