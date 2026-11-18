import type { Answers, ExamTemplate, Field } from "./types";

export type Finding = { label: string; value: string; abnormal?: boolean };

const SIDE_LABEL: Record<string, string> = { L: "L", R: "R" };

/**
 * Turn template answers into short, scannable findings ("Lachman + R", "Flexion R 105° (normal 135)").
 * Used by the profile timeline, consult summary pane and PDFs.
 */
export function summarizeAnswers(template: ExamTemplate, answers: Answers): Finding[] {
  const out: Finding[] = [];
  for (const section of template.sections) {
    for (const field of section.fields) out.push(...summarizeField(field, answers[field.id]));
  }
  return out;
}

function summarizeField(field: Field, value: unknown): Finding[] {
  if (value === undefined || value === null || value === "") return [];
  switch (field.kind) {
    case "chips": {
      const arr = Array.isArray(value) ? value : [value];
      const shown = arr.filter((v) => v !== "None" && v !== "Normal");
      if (!shown.length) return arr.length ? [{ label: field.label, value: String(arr[0]) }] : [];
      return [{ label: field.label, value: shown.join(", ") }];
    }
    case "scale":
      return [{ label: field.label, value: `${value}/${field.max}`, abnormal: Number(value) >= 7 }];
    case "text":
      return [{ label: field.label, value: String(value) }];
    case "rom": {
      const v = value as Record<string, Record<string, number | undefined>>;
      return field.movements.flatMap((m) => {
        const sides = v[m.id];
        if (!sides) return [];
        const parts = Object.entries(sides)
          .filter(([, n]) => typeof n === "number")
          .map(([s, n]) => `${SIDE_LABEL[s] ?? s} ${n}°`);
        if (!parts.length) return [];
        // Extension lag / FFD: abnormal when > 0. Other movements: abnormal when < 80% of normal.
        const abnormal = Object.values(sides).some((n) =>
          typeof n === "number" && (m.normal === 0 ? n > 0 : n < m.normal * 0.8),
        );
        return [{ label: m.label, value: `${parts.join(" · ")}${m.normal ? ` (n ${m.normal}°)` : ""}`, abnormal }];
      });
    }
    case "grid": {
      const v = value as Record<string, unknown>;
      const abnormalSet = new Set(field.abnormal ?? []);
      return field.rows.flatMap((row) => {
        const cell = v[row.id];
        if (cell === undefined) return [];
        if (!field.sided) {
          return abnormalSet.has(String(cell)) ? [{ label: row.label, value: String(cell), abnormal: true }] : [];
        }
        const sides = Object.entries(cell as Record<string, string>).filter(([, x]) => x);
        const abnormal = sides.filter(([, x]) => abnormalSet.has(x));
        // Only surface abnormal grid cells — a wall of "Intact" adds no signal.
        if (!abnormal.length) return [];
        return [{ label: row.label, value: abnormal.map(([s, x]) => `${x} ${SIDE_LABEL[s] ?? s}`).join(" · "), abnormal: true }];
      });
    }
  }
}

/** Count of abnormal findings — used as a quick badge. */
export const abnormalCount = (f: Finding[]) => f.filter((x) => x.abnormal).length;
