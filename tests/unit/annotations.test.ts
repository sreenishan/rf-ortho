import { describe, expect, it } from "vitest";
import { angleAt, annotationSchema, annotationsSchema, lineAngle, measureLabel, mmPerPx, type Annotation } from "@/features/imaging/annotations";

const A = (o: Partial<Annotation> & Pick<Annotation, "kind" | "pts">): Annotation => ({ id: "ann-0001", fileIdx: 0, ...o });

describe("X-ray measurement geometry", () => {
  it("measures 3-point angles at the vertex", () => {
    expect(angleAt([10, 0], [0, 0], [0, 10])).toBeCloseTo(90);
    expect(angleAt([10, 0], [0, 0], [-10, 0])).toBeCloseTo(180);
    expect(angleAt([10, 0], [0, 0], [10, 10])).toBeCloseTo(45);
    expect(angleAt([0, 0], [0, 0], [10, 10])).toBe(0); // degenerate, no NaN
  });

  it("reports two-line angles as the acute angle, regardless of drawing direction", () => {
    expect(lineAngle([0, 0], [10, 0], [0, 0], [10, 10])).toBeCloseTo(45);
    expect(lineAngle([10, 0], [0, 0], [0, 0], [10, 10])).toBeCloseTo(45); // reversed first line
    expect(lineAngle([0, 0], [10, 0], [0, 5], [10, 5])).toBeCloseTo(0); // parallel
    expect(lineAngle([0, 0], [0, 10], [0, 0], [10, 0])).toBeCloseTo(90);
    // A 20° Cobb angle between two end-plate lines.
    const r = (20 * Math.PI) / 180;
    expect(lineAngle([0, 0], [100, 0], [0, 50], [100 * Math.cos(r), 50 + 100 * Math.sin(r)])).toBeCloseTo(20);
  });

  it("calibrates lengths per image from the latest calibration line", () => {
    const list: Annotation[] = [
      A({ id: "cal-old1", kind: "calibration", pts: [[0, 0], [100, 0]], mm: 50 }),
      A({ id: "cal-new1", kind: "calibration", pts: [[0, 0], [100, 0]], mm: 25 }),
      A({ id: "cal-other", fileIdx: 1, kind: "calibration", pts: [[0, 0], [10, 0]], mm: 25 }),
    ];
    expect(mmPerPx(list, 0)).toBeCloseTo(0.25);
    expect(mmPerPx(list, 1)).toBeCloseTo(2.5);
    expect(mmPerPx(list, 2)).toBeNull();
    const line = A({ kind: "line", pts: [[0, 0], [300, 400]] }); // 500 px
    expect(measureLabel(line, 0.25)).toBe("125.0 mm");
    expect(measureLabel(line, null)).toBe("500 px (not calibrated)");
  });

  it("validates stored annotations", () => {
    expect(annotationSchema.safeParse(A({ kind: "angle", pts: [[0, 0], [1, 1], [2, 0]] })).success).toBe(true);
    expect(annotationSchema.safeParse(A({ kind: "angle", pts: [[0, 0], [1, 1]] })).success).toBe(false); // too few points
    expect(annotationSchema.safeParse(A({ kind: "calibration", pts: [[0, 0], [1, 1]] })).success).toBe(false); // needs mm
    expect(annotationSchema.safeParse(A({ kind: "line", pts: [[0, 0], [Number.NaN, 1]] })).success).toBe(false);
    expect(annotationSchema.safeParse(A({ kind: "line", pts: [[0, 0], [1e9, 1]] })).success).toBe(false);
    expect(annotationsSchema.safeParse(Array.from({ length: 61 }, (_, i) => A({ id: `a-${i}xx`, kind: "line", pts: [[0, 0], [1, 1]] }))).success).toBe(false);
  });
});
