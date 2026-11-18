"use client";

import { useEffect, useRef, useState } from "react";
import {
  POINTS_NEEDED, measureLabel, mmPerPx,
  type Annotation, type AnnotationKind, type Pt,
} from "@/features/imaging/annotations";

const COLOR: Record<AnnotationKind, string> = { line: "#facc15", angle: "#facc15", cobb: "#facc15", calibration: "#22d3ee" };
const SELECTED = "#ffffff";

/**
 * SVG overlay drawn in the image's own pixel space (viewBox = natural size, letterboxed like object-contain), so it
 * rides along with the ZoomPane transform. Strokes and labels are sized in screen pixels (divided by the current
 * display scale) so they stay readable at any zoom and pane size.
 *
 * Placing: with a tool active, each tap adds a point (a pinch never does). Editing: tap a measurement to select it,
 * drag its round handles to adjust.
 */
export function AnnotationLayer({
  width,
  height,
  zoom,
  annotations,
  allForScale,
  fileIdx,
  tool,
  editable,
  selectedId,
  onSelect,
  onAdd,
  onMove,
  onMoveEnd,
}: {
  width: number;
  height: number;
  zoom: number;
  /** This file's annotations. */
  annotations: Annotation[];
  /** All annotations on the study (calibration lookup). */
  allForScale: Annotation[];
  fileIdx: number;
  tool: AnnotationKind | null;
  editable: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onAdd: (kind: AnnotationKind, pts: Pt[]) => void;
  onMove: (id: string, ptIdx: number, p: Pt) => void;
  onMoveEnd: (id: string) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  // Points placed so far, tagged with their tool: switching tools simply makes the old draft irrelevant.
  const [draftState, setDraftState] = useState<{ tool: AnnotationKind | null; pts: Pt[] }>({ tool: null, pts: [] });
  const draft = draftState.tool === tool ? draftState.pts : [];
  const [hover, setHover] = useState<Pt | null>(null);
  const downs = useRef(new Map<number, { x: number; y: number }>());
  const multi = useRef(false);
  const drag = useRef<{ id: string; idx: number } | null>(null);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = box.w && box.h ? Math.min(box.w / width, box.h / height) : 1;
  const k = 1 / (fit * zoom); // image px per screen px
  const scale = mmPerPx(allForScale, fileIdx);

  /** Client point → image pixels. Uses the transformed bounding box, so zoom/pan are accounted for. */
  const toImage = (clientX: number, clientY: number): Pt => {
    const r = svg.current!.getBoundingClientRect();
    const sf = Math.min(r.width / width, r.height / height);
    const ox = (r.width - width * sf) / 2;
    const oy = (r.height - height * sf) / 2;
    return [(clientX - r.left - ox) / sf, (clientY - r.top - oy) / sf];
  };

  const placing = !!tool && editable;

  const onPointerDown = (e: React.PointerEvent) => {
    downs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (downs.current.size > 1) multi.current = true;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag.current) {
      onMove(drag.current.id, drag.current.idx, toImage(e.clientX, e.clientY));
      return;
    }
    if (placing && e.pointerType === "mouse") setHover(toImage(e.clientX, e.clientY));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (drag.current) {
      onMoveEnd(drag.current.id);
      drag.current = null;
      return;
    }
    const start = downs.current.get(e.pointerId);
    downs.current.delete(e.pointerId);
    const wasMulti = multi.current;
    if (downs.current.size === 0) multi.current = false;
    if (!placing || !start || wasMulti) return;
    // A tap, not a drag.
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) return;
    const p = toImage(e.clientX, e.clientY);
    const next = [...draft, p];
    if (next.length >= POINTS_NEEDED[tool!]) {
      setDraftState({ tool, pts: [] });
      setHover(null);
      onAdd(tool!, next);
    } else setDraftState({ tool, pts: next });
  };

  const startDrag = (id: string, idx: number) => (e: React.PointerEvent) => {
    if (!editable || placing) return;
    e.stopPropagation(); // don't let the ZoomPane start panning
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { id, idx };
  };

  const sw = 2 * k;
  const font = 13 * k;
  const handleR = 7 * k;

  const label = (p: Pt, text: string, color: string) => (
    <text
      x={p[0]}
      y={p[1]}
      fontSize={font}
      fontWeight={600}
      fontFamily="Inter, Arial, sans-serif"
      fill={color}
      stroke="#000"
      strokeWidth={3.5 * k}
      paintOrder="stroke"
      textAnchor="middle"
    >
      {text}
    </text>
  );

  const shape = (a: Annotation) => {
    const sel = a.id === selectedId;
    const color = sel ? SELECTED : COLOR[a.kind];
    const text = a.kind === "calibration" ? `${measureLabel(a, scale)} · scale` : measureLabel(a, scale);
    const lines: [Pt, Pt][] =
      a.kind === "angle" ? [[a.pts[1], a.pts[0]], [a.pts[1], a.pts[2]]] : a.kind === "cobb" ? [[a.pts[0], a.pts[1]], [a.pts[2], a.pts[3]]] : [[a.pts[0], a.pts[1]]];
    let at: Pt;
    if (a.kind === "angle") {
      at = [a.pts[1][0], a.pts[1][1] - 18 * k];
    } else if (a.kind === "cobb") {
      at = [(a.pts[0][0] + a.pts[1][0] + a.pts[2][0] + a.pts[3][0]) / 4, (a.pts[0][1] + a.pts[1][1] + a.pts[2][1] + a.pts[3][1]) / 4];
    } else {
      at = [(a.pts[0][0] + a.pts[1][0]) / 2, (a.pts[0][1] + a.pts[1][1]) / 2 - 10 * k];
    }
    // Arc at the vertex for 3-point angles.
    let arc: string | null = null;
    if (a.kind === "angle") {
      const [p0, v, p2] = a.pts;
      const r = 26 * k;
      const a0 = Math.atan2(p0[1] - v[1], p0[0] - v[0]);
      const a2 = Math.atan2(p2[1] - v[1], p2[0] - v[0]);
      let d = a2 - a0;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      const s: Pt = [v[0] + r * Math.cos(a0), v[1] + r * Math.sin(a0)];
      const e: Pt = [v[0] + r * Math.cos(a0 + d), v[1] + r * Math.sin(a0 + d)];
      arc = `M${s[0]},${s[1]} A${r},${r} 0 0 ${d > 0 ? 1 : 0} ${e[0]},${e[1]}`;
    }
    return (
      <g key={a.id}>
        {/* Wide invisible stroke: easy to tap. */}
        {editable && !placing &&
          lines.map(([p, q], i) => (
            <line key={`hit${i}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="transparent" strokeWidth={18 * k} style={{ cursor: "pointer" }}
              onPointerDown={(e) => e.stopPropagation()} onClick={() => onSelect(sel ? null : a.id)} />
          ))}
        {lines.map(([p, q], i) => (
          <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={color} strokeWidth={sw} strokeLinecap="round" pointerEvents="none" />
        ))}
        {arc && <path d={arc} fill="none" stroke={color} strokeWidth={sw * 0.8} pointerEvents="none" />}
        {label(at, text, color)}
        {a.pts.map((p, i) => (
          <circle
            key={`h${i}`}
            cx={p[0]}
            cy={p[1]}
            r={sel ? handleR : sw * 1.6}
            fill={sel ? "rgba(0,0,0,.35)" : color}
            stroke={color}
            strokeWidth={sel ? sw : 0}
            style={sel ? { cursor: "grab" } : undefined}
            pointerEvents={sel ? "auto" : "none"}
            onPointerDown={sel ? startDrag(a.id, i) : undefined}
          />
        ))}
      </g>
    );
  };

  const preview = draft.length ? [...draft, ...(hover ? [hover] : [])] : [];

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      className="absolute inset-0 h-full w-full"
      style={{ pointerEvents: placing || (editable && annotations.length) ? "auto" : "none", cursor: placing ? "crosshair" : undefined }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={(e) => downs.current.delete(e.pointerId)}
      onPointerLeave={() => setHover(null)}
      aria-hidden
    >
      {annotations.map(shape)}
      {preview.length > 0 && (
        <g pointerEvents="none">
          {/* Two-line angle: the lines are separate, so don't join point 2 to point 3. */}
          {(tool === "cobb" ? [preview.slice(0, 2), preview.slice(2)] : [preview]).filter((seg) => seg.length > 1).map((seg, i) => (
            <polyline key={i} points={seg.map((p) => p.join(",")).join(" ")} fill="none" stroke={COLOR[tool ?? "line"]} strokeWidth={sw} strokeDasharray={`${6 * k} ${4 * k}`} />
          ))}
          {draft.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={sw * 2} fill={COLOR[tool ?? "line"]} />)}
        </g>
      )}
    </svg>
  );
}
