"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BodyMark } from "@/features/encounters/schema";
import { SkeletonViewer } from "./skeleton-viewer";

type Region = "KNEE" | "HIP" | "SHOULDER" | "SPINE" | "HAND_WRIST" | "FOOT_ANKLE" | "TRAUMA";
type Side = "LEFT" | "RIGHT" | "BILATERAL" | "NOT_APPLICABLE";
type View = "front" | "back";

type Hotspot = { id: string; label: string; region: Region; side: Side; x: number; y: number; view: View };

// viewBox 240 × 480. Front view: the patient's RIGHT is on the viewer's LEFT.
const W = 240;
const H = 480;
const hs = (view: View, region: Region, name: string, xRight: number, xLeft: number, y: number): Hotspot[] => [
  { id: `${view}-${name}-R`, label: `Right ${name}`, region, side: "RIGHT", x: view === "front" ? xRight : xLeft, y, view },
  { id: `${view}-${name}-L`, label: `Left ${name}`, region, side: "LEFT", x: view === "front" ? xLeft : xRight, y, view },
];

const HOTSPOTS: Hotspot[] = [
  ...(["front", "back"] as View[]).flatMap((v) => [
    ...hs(v, "SHOULDER", "shoulder", 80, 160, 104),
    ...hs(v, "HAND_WRIST", "elbow", 66, 174, 178),
    ...hs(v, "HAND_WRIST", "wrist / hand", 56, 184, 246),
    ...hs(v, "HIP", "hip", 100, 140, 236),
    ...hs(v, "KNEE", "knee", 101, 139, 334),
    ...hs(v, "FOOT_ANKLE", "ankle / foot", 101, 139, 438),
  ]),
  { id: "back-SPINE-C", label: "Cervical spine", region: "SPINE", side: "NOT_APPLICABLE", x: 120, y: 78, view: "back" },
  { id: "back-SPINE-T", label: "Thoracic spine", region: "SPINE", side: "NOT_APPLICABLE", x: 120, y: 140, view: "back" },
  { id: "back-SPINE-L", label: "Lumbar spine", region: "SPINE", side: "NOT_APPLICABLE", x: 120, y: 205, view: "back" },
];

/** A calm, gender-neutral silhouette built from simple shapes. */
function Silhouette() {
  const fill = "var(--muted)";
  const stroke = "var(--border-strong)";
  const p = { fill, stroke, strokeWidth: 1.5 };
  return (
    <g>
      <ellipse cx="120" cy="38" rx="22" ry="26" {...p} />
      <rect x="110" y="60" width="20" height="18" rx="6" {...p} />
      <path d="M78 86 Q120 74 162 86 L170 150 Q166 200 156 228 L84 228 Q74 200 70 150 Z" {...p} />
      <path d="M84 226 L156 226 Q162 250 150 262 L90 262 Q78 250 84 226 Z" {...p} />
      {/* arms */}
      <path d="M78 88 Q64 96 62 120 L56 182 Q54 192 62 194 Q70 194 72 184 L82 124 Z" {...p} />
      <path d="M162 88 Q176 96 178 120 L184 182 Q186 192 178 194 Q170 194 168 184 L158 124 Z" {...p} />
      <path d="M58 188 L48 244 Q46 252 54 254 Q62 254 64 246 L72 190 Z" {...p} />
      <path d="M182 188 L192 244 Q194 252 186 254 Q178 254 176 246 L168 190 Z" {...p} />
      <ellipse cx="52" cy="264" rx="9" ry="13" {...p} />
      <ellipse cx="188" cy="264" rx="9" ry="13" {...p} />
      {/* legs */}
      <path d="M90 258 L116 258 L112 330 Q112 342 110 350 L106 424 L94 424 L90 350 Q86 340 88 330 Z" {...p} />
      <path d="M124 258 L150 258 L152 330 Q154 340 150 350 L146 424 L134 424 L130 350 Q128 342 128 330 Z" {...p} />
      <path d="M92 424 L108 424 Q114 446 112 452 L86 452 Q86 440 92 424 Z" {...p} />
      <path d="M132 424 L148 424 Q154 440 154 452 L128 452 Q126 446 132 424 Z" {...p} />
    </g>
  );
}

export function BodyDiagram({
  marks,
  onMarksChange,
  region,
  side,
  onPickHotspot,
  disabled,
}: {
  marks: BodyMark[];
  onMarksChange: (m: BodyMark[]) => void;
  region: string;
  side: string | null;
  onPickHotspot: (region: Region, side: Side) => void;
  disabled?: boolean;
}) {
  const [view, setView] = useState<View>(region === "SPINE" ? "back" : "front");
  const svgRef = useRef<SVGSVGElement>(null);

  const addFreeMark = (e: React.PointerEvent<SVGRectElement>) => {
    if (disabled || !svgRef.current) return;
    const r = svgRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    onMarksChange([...marks, { id: `m${Date.now().toString(36)}`, view, x, y }]);
  };

  const pick = (h: Hotspot) => {
    if (disabled) return;
    onPickHotspot(h.region, h.side);
    const exists = marks.find((m) => m.label === h.label && m.view === h.view);
    if (!exists) onMarksChange([...marks, { id: h.id, view: h.view, x: h.x / W, y: h.y / H, label: h.label }]);
  };

  const visible = marks.filter((m) => m.view === view && Number.isFinite(m.x) && Number.isFinite(m.y));

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <div className="flex items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Body view" className="inline-flex gap-0.5 rounded-lg bg-surface-sunken p-0.5 ring-1 ring-border ring-inset">
          {(["front", "back"] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn("h-9 rounded-md px-3 text-sm font-medium capitalize transition-colors duration-150 coarse:h-11", view === v ? "bg-card text-foreground shadow-card ring-1 ring-border" : "text-muted-foreground hover:text-foreground")}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[240px]">
        {/* 3D skeleton canvas sits behind the interactive SVG layer */}
        <div className="pointer-events-none absolute inset-0">
          <SkeletonViewer view={view} />
        </div>
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="relative block w-full touch-none select-none" role="group" aria-label={`Body diagram, ${view} view. Tap a region to mark it.`}>
          <text x="12" y="20" className="fill-subtle-foreground text-[11px] font-semibold">{view === "front" ? "R" : "L"}</text>
          <text x={W - 20} y="20" className="fill-subtle-foreground text-[11px] font-semibold">{view === "front" ? "L" : "R"}</text>
          <rect x="0" y="0" width={W} height={H} fill="transparent" onPointerUp={addFreeMark} />
          {HOTSPOTS.filter((h) => h.view === view).map((h) => {
            const active = h.region === region && (h.side === side || side === "BILATERAL" || h.side === "NOT_APPLICABLE");
            return (
              <g key={h.id}>
                {/* Invisible 44 px-ish hit area; the visible ring stays small. */}
                <circle cx={h.x} cy={h.y} r={24} fill="transparent" aria-hidden onPointerUp={(e) => { e.stopPropagation(); pick(h); }} className="cursor-pointer" />
                <circle
                  cx={h.x}
                  cy={h.y}
                  r={14}
                  role="button"
                  tabIndex={disabled ? -1 : 0}
                  aria-label={h.label}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    pick(h);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      pick(h);
                    }
                  }}
                  className={cn(
                    "cursor-pointer outline-none transition-colors focus-visible:stroke-ring",
                    active ? "fill-brand/25 stroke-brand" : "fill-transparent stroke-border-strong hover:fill-brand/10",
                  )}
                  strokeWidth={active ? 2 : 1}
                  strokeDasharray={active ? undefined : "3 3"}
                />
              </g>
            );
          })}
          {visible.map((m, i) => (
            <g key={m.id} pointerEvents="none">
              <circle cx={m.x * W} cy={m.y * H} r={7} className="fill-danger stroke-card" strokeWidth={2} />
              <text x={m.x * W} y={m.y * H + 3.5} textAnchor="middle" className="fill-white text-[9px] font-bold">{i + 1}</text>
            </g>
          ))}
        </svg>
      </div>

      <p className="text-center text-caption text-subtle-foreground">Tap a joint to set region and side, or anywhere to mark a site.</p>
      {marks.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Marked sites">
          {marks.map((m, i) => (
            <li key={m.id}>
              <span className="inline-flex h-8 items-center gap-1 rounded-full bg-danger-subtle pr-1 pl-2.5 text-sm font-medium text-danger coarse:h-11">
                {m.label ?? `Mark ${marks.filter((x) => x.view === m.view).indexOf(m) + 1} (${m.view})`}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => onMarksChange(marks.filter((x) => x.id !== m.id))}
                    className="flex size-6 items-center justify-center rounded-full hover:bg-danger/15 coarse:size-10"
                    aria-label={`Remove mark ${i + 1}`}
                  >
                    <X className="size-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
