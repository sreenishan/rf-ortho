import { describe, expect, it } from "vitest";
import { QUICK_ITEMS, defaultInstrument, scoreOutcome } from "@/clinical/outcomes";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i + 1}`);
const all = (n: number, v: number) => Object.fromEntries(ids(n).map((id) => [id, v]));

describe("outcome scoring", () => {
  it("Quick check: headline is the pain rating", () => {
    expect(scoreOutcome("QUICK", { pain: 3, difficulty: 5, change: 2, satisfied: 3 }, QUICK_ITEMS.map((i) => i.id))).toBe(3);
    expect(scoreOutcome("QUICK", { difficulty: 5 }, QUICK_ITEMS.map((i) => i.id))).toBeNull();
  });

  it("Quick check items are bilingual", () => {
    for (const i of QUICK_ITEMS) {
      expect(/[ऀ-ॿ]/.test(i.text.hi)).toBe(true);
      if (i.kind === "choice") for (const c of i.choices) expect(c.label.hi.length).toBeGreaterThan(0);
    }
  });

  it("Oxford: 12 items 0–4 summed to 0–48", () => {
    expect(scoreOutcome("OKS", all(12, 4), ids(12))).toBe(48);
    expect(scoreOutcome("OKS", all(12, 0), ids(12))).toBe(0);
    expect(scoreOutcome("OHS", { ...all(12, 2), q1: 4 }, ids(12))).toBe(26);
  });

  it("Oxford: up to two missing items take the mean of the rest; more gives no score", () => {
    const two = { ...all(12, 3), q11: null, q12: null };
    expect(scoreOutcome("OKS", two, ids(12))).toBe(36);
    const three = { ...two, q10: null };
    expect(scoreOutcome("OKS", three, ids(12))).toBeNull();
    expect(scoreOutcome("OKS", { ...all(12, 3), q1: 5 }, ids(12))).toBeNull(); // out of range
  });

  it("QuickDASH: ((mean of 11 items 1–5) − 1) × 25, at least 10 answered", () => {
    expect(scoreOutcome("QDASH", all(11, 1), ids(11))).toBe(0);
    expect(scoreOutcome("QDASH", all(11, 5), ids(11))).toBe(100);
    expect(scoreOutcome("QDASH", { ...all(11, 3), q11: null }, ids(11))).toBe(50);
    expect(scoreOutcome("QDASH", { ...all(11, 3), q10: null, q11: null }, ids(11))).toBeNull();
  });

  it("chooses the procedure's instrument only when its licensed text is installed", () => {
    expect(defaultInstrument("TKR", ["QUICK"])).toBe("QUICK");
    expect(defaultInstrument("TKR", ["QUICK", "OKS"])).toBe("OKS");
    expect(defaultInstrument("THR", ["QUICK", "OKS", "OHS"])).toBe("OHS");
    expect(defaultInstrument("ACL_RECON", ["QUICK", "OKS"])).toBe("QUICK");
  });
});
