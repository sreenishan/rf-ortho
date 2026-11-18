/**
 * Exercise illustrations: a side-view figure posed by joint angles, drawn as SVG (no image files to license or host).
 *
 * Angles are absolute directions in degrees: 0 = pointing down, 90 = forward (+x, the way the figure faces),
 * 180 = up, -90 = backward. Each limb is [upper segment, lower segment] (+ foot direction for legs).
 * The near-side arm/leg is drawn dark, the far side light, so poses read clearly in print and on phones.
 */
export type Pt = [number, number];
export type Joint = "head" | "shoulder" | "hip" | "elbowN" | "handN" | "fingersN" | "elbowF" | "handF" | "fingersF" | "kneeN" | "footN" | "toeN" | "kneeF" | "footF" | "toeF";
type Anchor = Pt | Joint;

export type Pose = {
  hip: Pt;
  /** Direction from hip to shoulders (180 = upright). */
  torso: number;
  /** Head tilt relative to the torso line (+ = toward the chest). */
  head?: number;
  /** [upper arm, forearm, hand?] — the hand is only drawn when given (wrist exercises). */
  armN: [number, number, number?];
  armF?: [number, number, number?];
  legN: [number, number, number?];
  legF?: [number, number, number?];
};

export type Prop =
  | { type: "floor" }
  | { type: "mat" }
  | { type: "chair"; x: number; facing?: 1 | -1 }
  | { type: "wall"; x: number }
  | { type: "table"; x: number; w: number; h: number }
  | { type: "step"; x: number; w: number; h: number }
  | { type: "ball"; at: Anchor; r?: number }
  | { type: "weight"; at: Anchor }
  | { type: "line"; from: Anchor; to: Anchor; style: "band" | "towel" | "stick" }
  | { type: "pillow"; at: Pt };

export type Arrow = { from: Anchor; to: Anchor; bend?: number };
/** `scale` shrinks the whole scene around the floor's midpoint, for poses that reach overhead. */
export type Frame = { pose: Pose; props?: Prop[]; arrows?: Arrow[]; scale?: number };

/** Where a point of the pose lands in the frame after `scale` (used by tests and layout checks). */
export function scaled(p: Pt, scale = 1): Pt {
  return [FRAME_W / 2 + (p[0] - FRAME_W / 2) * scale, FLOOR_Y - (FLOOR_Y - p[1]) * scale];
}

export const FRAME_W = 160;
export const FRAME_H = 120;
export const FLOOR_Y = 113;

const L = { torso: 36, neck: 4, head: 8, upperArm: 21, forearm: 19, hand: 7, thigh: 27, shin: 26, foot: 9 };
const INK = "#1e293b";
const FAR = "#a3afbf";
const PROP = "#cbd5e1";
const PROP_DARK = "#94a3b8";
const ACCENT = "#0f766e";

const rad = (d: number) => (d * Math.PI) / 180;
const step = (p: Pt, len: number, deg: number): Pt => [p[0] + len * Math.sin(rad(deg)), p[1] + len * Math.cos(rad(deg))];
const r1 = (n: number) => Math.round(n * 10) / 10;
const pt = (p: Pt) => `${r1(p[0])},${r1(p[1])}`;

export function joints(p: Pose): Record<Joint, Pt> {
  const shoulder = step(p.hip, L.torso, p.torso);
  const neckEnd = step(shoulder, L.neck, p.torso + (p.head ?? 0));
  const head = step(neckEnd, L.head, p.torso + (p.head ?? 0));
  const arm = (a: [number, number, number?]) => {
    const elbow = step(shoulder, L.upperArm, a[0]);
    const hand = step(elbow, L.forearm, a[1]);
    return [elbow, hand, step(hand, L.hand, a[2] ?? a[1])] as const;
  };
  const leg = (l: [number, number, number?]) => {
    const knee = step(p.hip, L.thigh, l[0]);
    const foot = step(knee, L.shin, l[1]);
    return [knee, foot, step(foot, L.foot, l[2] ?? l[1] + 90)] as const;
  };
  const [elbowN, handN, fingersN] = arm(p.armN);
  const [elbowF, handF, fingersF] = arm(p.armF ?? p.armN);
  const [kneeN, footN, toeN] = leg(p.legN);
  const [kneeF, footF, toeF] = leg(p.legF ?? p.legN);
  return { head, shoulder, hip: p.hip, elbowN, handN, fingersN, elbowF, handF, fingersF, kneeN, footN, toeN, kneeF, footF, toeF };
}

function resolve(a: Anchor, j: Record<Joint, Pt>): Pt {
  return typeof a === "string" ? j[a] : a;
}

function propSvg(pr: Prop, j: Record<Joint, Pt>): string {
  switch (pr.type) {
    case "floor":
      return `<line x1="4" y1="${FLOOR_Y}" x2="${FRAME_W - 4}" y2="${FLOOR_Y}" stroke="${PROP_DARK}" stroke-width="1.5"/>`;
    case "mat":
      return `<rect x="8" y="${FLOOR_Y - 3}" width="${FRAME_W - 16}" height="5" rx="2.5" fill="${PROP}"/>`;
    case "chair": {
      const f = pr.facing ?? 1;
      const seatY = FLOOR_Y - 26;
      const x0 = pr.x - 14;
      const back = f === 1 ? x0 : x0 + 28;
      return `<g stroke="${PROP_DARK}" stroke-width="2.5" stroke-linecap="round" fill="none">
        <line x1="${x0}" y1="${seatY}" x2="${x0 + 28}" y2="${seatY}"/>
        <line x1="${x0 + 2}" y1="${seatY}" x2="${x0 + 2}" y2="${FLOOR_Y}"/><line x1="${x0 + 26}" y1="${seatY}" x2="${x0 + 26}" y2="${FLOOR_Y}"/>
        <line x1="${back}" y1="${seatY}" x2="${back - 3 * f}" y2="${seatY - 30}"/></g>`;
    }
    case "wall":
      return `<rect x="${pr.x}" y="6" width="6" height="${FLOOR_Y - 6}" fill="${PROP}"/>`;
    case "table":
      return `<g fill="${PROP}"><rect x="${pr.x}" y="${FLOOR_Y - pr.h}" width="${pr.w}" height="4" rx="1"/><rect x="${pr.x + 3}" y="${FLOOR_Y - pr.h}" width="3" height="${pr.h}"/><rect x="${pr.x + pr.w - 6}" y="${FLOOR_Y - pr.h}" width="3" height="${pr.h}"/></g>`;
    case "step":
      return `<rect x="${pr.x}" y="${FLOOR_Y - pr.h}" width="${pr.w}" height="${pr.h}" rx="1.5" fill="${PROP}"/>`;
    case "ball": {
      const c = resolve(pr.at, j);
      return `<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${pr.r ?? 5}" fill="${PROP}" stroke="${PROP_DARK}" stroke-width="1"/>`;
    }
    case "weight": {
      const c = resolve(pr.at, j);
      return `<g fill="${PROP_DARK}"><rect x="${r1(c[0] - 6)}" y="${r1(c[1] - 1.5)}" width="12" height="3" rx="1"/><rect x="${r1(c[0] - 7)}" y="${r1(c[1] - 4)}" width="3" height="8" rx="1"/><rect x="${r1(c[0] + 4)}" y="${r1(c[1] - 4)}" width="3" height="8" rx="1"/></g>`;
    }
    case "line": {
      const a = resolve(pr.from, j);
      const b = resolve(pr.to, j);
      const w = pr.style === "stick" ? 2.5 : pr.style === "towel" ? 4 : 2;
      const color = pr.style === "band" ? "#64748b" : PROP_DARK;
      const dash = pr.style === "band" ? ` stroke-dasharray="1 0"` : "";
      return `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${dash}/>`;
    }
    case "pillow":
      return `<ellipse cx="${pr.at[0]}" cy="${pr.at[1]}" rx="11" ry="5" fill="${PROP}"/>`;
  }
}

function arrowSvg(a: Arrow, j: Record<Joint, Pt>): string {
  const p = resolve(a.from, j);
  const q = resolve(a.to, j);
  const mx = (p[0] + q[0]) / 2;
  const my = (p[1] + q[1]) / 2;
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const len = Math.hypot(dx, dy) || 1;
  const bend = a.bend ?? 0.25;
  const c: Pt = [mx - (dy / len) * len * bend, my + (dx / len) * len * bend];
  // Arrowhead along the curve's end tangent (control point → end).
  const tx = q[0] - c[0];
  const ty = q[1] - c[1];
  const tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl;
  const uy = ty / tl;
  const h1: Pt = [q[0] - ux * 6 - uy * 3.5, q[1] - uy * 6 + ux * 3.5];
  const h2: Pt = [q[0] - ux * 6 + uy * 3.5, q[1] - uy * 6 - ux * 3.5];
  return `<path d="M${pt(p)} Q${pt(c)} ${pt(q)}" fill="none" stroke="${ACCENT}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M${pt(h1)} L${pt(q)} L${pt(h2)}" fill="none" stroke="${ACCENT}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function figureSvg(p: Pose): string {
  const j = joints(p);
  const seg = (a: Pt, b: Pt, color: string, w: number) =>
    `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
  const limb = (pts: Pt[], color: string, w: number) =>
    `<polyline points="${pts.map(pt).join(" ")}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return [
    limb([j.hip, j.kneeF, j.footF, j.toeF], FAR, 6.5),
    limb([j.shoulder, j.elbowF, j.handF, ...(p.armF?.[2] !== undefined ? [j.fingersF] : [])], FAR, 5.5),
    seg(j.hip, j.shoulder, INK, 10),
    limb([j.hip, j.kneeN, j.footN, j.toeN], INK, 6.5),
    `<circle cx="${r1(j.head[0])}" cy="${r1(j.head[1])}" r="${L.head}" fill="${INK}"/>`,
    limb([j.shoulder, j.elbowN, j.handN, ...(p.armN[2] !== undefined ? [j.fingersN] : [])], INK, 5.5),
  ].join("");
}

export function frameSvg(f: Frame): string {
  const j = joints(f.pose);
  const props = f.props ?? [{ type: "floor" }];
  const behind = props.filter((p) => p.type !== "line" && p.type !== "weight" && p.type !== "ball");
  const front = props.filter((p) => p.type === "line" || p.type === "weight" || p.type === "ball");
  const body = [...behind.map((p) => propSvg(p, j)), figureSvg(f.pose), ...front.map((p) => propSvg(p, j)), ...(f.arrows ?? []).map((a) => arrowSvg(a, j))].join("");
  if (!f.scale || f.scale === 1) return body;
  const cx = FRAME_W / 2;
  return `<g transform="translate(${cx} ${FLOOR_Y}) scale(${f.scale}) translate(${-cx} ${-FLOOR_Y})">${body}</g>`;
}

/** One or two numbered panels side by side. `title` becomes the SVG's accessible name. */
export function exerciseSvg(frames: Frame[], title: string): string {
  const gap = 14;
  const w = frames.length * FRAME_W + (frames.length - 1) * gap;
  const panels = frames
    .map((f, i) => {
      const x = i * (FRAME_W + gap);
      const badge = frames.length > 1
        ? `<circle cx="10" cy="10" r="7" fill="${ACCENT}"/><text x="10" y="13.2" font-size="9" font-weight="700" text-anchor="middle" fill="#fff" font-family="Inter, Arial, sans-serif">${i + 1}</text>`
        : "";
      return `<g transform="translate(${x} 0)"><rect width="${FRAME_W}" height="${FRAME_H}" rx="8" fill="#f8faf9"/>${frameSvg(f)}${badge}</g>`;
    })
    .join("");
  const esc = title.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${FRAME_H}" role="img" aria-label="${esc}"><title>${esc}</title>${panels}</svg>`;
}
