import { describe, expect, it } from "vitest";
import { EXERCISES, PROTOCOLS, suggestProtocols } from "@/clinical/exercises";
import { exerciseSvg, joints, scaled, FRAME_H, FRAME_W } from "@/clinical/exercise-art";
import { handoutHtml } from "@/pdf-templates/handout";

describe("exercise library", () => {
  it("every protocol references real exercises, and every exercise is used", () => {
    const used = new Set<string>();
    for (const p of PROTOCOLS) {
      for (const id of p.exercises) {
        expect(EXERCISES[id], `${p.id} → ${id}`).toBeDefined();
        used.add(id);
      }
    }
    expect([...Object.keys(EXERCISES)].filter((id) => !used.has(id))).toEqual([]);
  });

  it("has English and Hindi for every text, step for step", () => {
    for (const e of Object.values(EXERCISES)) {
      expect(e.name.hi.length, e.id).toBeGreaterThan(0);
      expect(e.steps.hi.length, e.id).toBe(e.steps.en.length);
      expect(e.dose.hi.length, e.id).toBeGreaterThan(0);
      if (e.caution) expect(e.caution.hi.length, e.id).toBeGreaterThan(0);
      // Devanagari really present in the Hindi strings.
      expect(/[ऀ-ॿ]/.test(e.steps.hi.join("")), e.id).toBe(true);
    }
  });

  it("draws every pose inside its frame, with no NaN", () => {
    for (const e of Object.values(EXERCISES)) {
      for (const f of e.frames) {
        for (const [name, raw] of Object.entries(joints(f.pose))) {
          // Fingertips are only drawn when the pose gives a hand angle.
          if (name === "fingersN" && f.pose.armN[2] === undefined) continue;
          if (name === "fingersF" && f.pose.armF?.[2] === undefined) continue;
          const [x, y] = scaled(raw, f.scale);
          expect(Number.isFinite(x) && Number.isFinite(y), `${e.id}.${name}`).toBe(true);
          expect(x, `${e.id}.${name}.x`).toBeGreaterThanOrEqual(-2);
          expect(x, `${e.id}.${name}.x`).toBeLessThanOrEqual(FRAME_W + 2);
          expect(y, `${e.id}.${name}.y`).toBeGreaterThanOrEqual(-2);
          expect(y, `${e.id}.${name}.y`).toBeLessThanOrEqual(FRAME_H);
        }
      }
      const svg = exerciseSvg(e.frames, e.name.en);
      expect(svg).not.toMatch(/NaN|undefined/);
      expect(svg).toContain(`<title>${e.name.en.replace(/&/g, "&amp;")}</title>`);
    }
  });

  it("suggests protocols from diagnoses and operations", () => {
    expect(suggestProtocols(["M17.1"]).map((p) => p.id)).toEqual(["knee_oa"]);
    expect(suggestProtocols(["M75.0"]).map((p) => p.id)).toEqual(["frozen_shoulder"]);
    expect(suggestProtocols(["S83.5"]).map((p) => p.id)).toEqual(["acl"]);
    expect(suggestProtocols([], ["THR"]).map((p) => p.id)).toEqual(["post_thr"]);
    expect(suggestProtocols(["J45"])).toEqual([]);
  });

  it("renders handout pages in the patient's language and escapes text", () => {
    const html = handoutHtml([{ protocolId: "knee_oa", exercises: ["quad_set", "slr"] }], { lang: "hi", patientName: "A <b>", date: "17 Nov 2026", doctor: "Dr. X" });
    expect(html).toContain("घर पर व्यायाम");
    expect(html).toContain("सीधा पैर उठाना");
    expect(html).toContain("Straight leg raise"); // English name under the Hindi one
    expect(html).not.toContain("A <b>");
    expect(html).not.toContain("Heel slides"); // dropped exercise stays out
    expect(handoutHtml([], { lang: "en", patientName: "x", date: "", doctor: "" })).toBe("");
  });
});
