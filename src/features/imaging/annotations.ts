import { z } from "zod";

/**
 * X-ray measurements (P1): lines, 3-point angles, two-line (Cobb-style) angles, and a calibration line.
 * Points are stored in the image's own pixel coordinates (the stored file's width × height), so measurements are
 * exact regardless of zoom, pane size or screen. Lengths are shown in mm only once that image is calibrated against
 * an object of known size (a marker ball or ruler on the film); otherwise they are relative and labelled as such.
 */
export type Pt = [number, number];
export type AnnotationKind = "line" | "angle" | "cobb" | "calibration";
export type Annotation = {
  id: string;
  fileIdx: number;
  kind: AnnotationKind;
  pts: Pt[];
  /** Calibration only: the real length of the drawn line, in mm. */
  mm?: number;
  by?: string;
  at?: string;
};

export const POINTS_NEEDED: Record<AnnotationKind, number> = { line: 2, angle: 3, cobb: 4, calibration: 2 };
export const TOOL_LABEL: Record<AnnotationKind, string> = { line: "Line", angle: "Angle", cobb: "Two-line angle", calibration: "Calibrate" };
/** How a saved measurement is named in lists. */
export const KIND_NAME: Record<AnnotationKind, string> = { line: "Line", angle: "Angle", cobb: "Two-line angle", calibration: "Scale" };
export const TOOL_HINT: Record<AnnotationKind, string> = {
  line: "Tap the two ends of the line.",
  angle: "Tap a point on the first arm, then the vertex, then a point on the second arm.",
  cobb: "Tap two points along the first line, then two along the second (e.g. Cobb, tibio-femoral axis).",
  calibration: "Tap the two ends of an object of known size (marker ball, ruler), then enter its length.",
};

const pt = z.tuple([z.number().finite().min(-50).max(20_000), z.number().finite().min(-50).max(20_000)]);
export const annotationSchema = z
  .object({
    id: z.string().min(4).max(40),
    fileIdx: z.number().int().min(0).max(20),
    kind: z.enum(["line", "angle", "cobb", "calibration"]),
    pts: z.array(pt).min(2).max(4),
    mm: z.number().positive().max(2000).optional(),
    by: z.string().max(40).optional(),
    at: z.string().max(40).optional(),
  })
  .refine((a) => a.pts.length === POINTS_NEEDED[a.kind], "Wrong number of points")
  .refine((a) => a.kind !== "calibration" || a.mm !== undefined, "Calibration needs a length");
export const annotationsSchema = z.array(annotationSchema).max(60);

// ── Geometry ──
export const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Angle at the vertex b between rays b→a and b→c, 0–180°. */
export function angleAt(a: Pt, b: Pt, c: Pt) {
  const v1 = [a[0] - b[0], a[1] - b[1]];
  const v2 = [c[0] - b[0], c[1] - b[1]];
  const n = Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]);
  if (!n) return 0;
  const cos = Math.min(1, Math.max(-1, (v1[0] * v2[0] + v1[1] * v2[1]) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Angle between line p0–p1 and line p2–p3, as the acute angle (0–90°), the way Cobb angles are reported. */
export function lineAngle(p0: Pt, p1: Pt, p2: Pt, p3: Pt) {
  const a1 = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
  const a2 = Math.atan2(p3[1] - p2[1], p3[0] - p2[0]);
  let d = Math.abs(((a1 - a2) * 180) / Math.PI) % 180;
  if (d > 90) d = 180 - d;
  return d;
}

/** mm per image pixel for one file, from its most recent calibration line. */
export function mmPerPx(annotations: Annotation[], fileIdx: number): number | null {
  const cal = [...annotations].reverse().find((a) => a.kind === "calibration" && a.fileIdx === fileIdx && a.mm);
  if (!cal) return null;
  const px = dist(cal.pts[0], cal.pts[1]);
  return px > 0 ? cal.mm! / px : null;
}

/** The label drawn next to an annotation. */
export function measureLabel(a: Annotation, scale: number | null): string {
  switch (a.kind) {
    case "line": {
      const px = dist(a.pts[0], a.pts[1]);
      return scale ? `${(px * scale).toFixed(1)} mm` : `${Math.round(px)} px (not calibrated)`;
    }
    case "calibration":
      return `${a.mm} mm`;
    case "angle":
      return `${angleAt(a.pts[0], a.pts[1], a.pts[2]).toFixed(1)}°`;
    case "cobb":
      return `${lineAngle(a.pts[0], a.pts[1], a.pts[2], a.pts[3]).toFixed(1)}°`;
  }
}
