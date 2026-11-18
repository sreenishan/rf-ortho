import type { Bilingual } from "./exercises";

/**
 * Patient-reported outcome instruments (P1).
 *
 * - QUICK is our own short check-in (pain, difficulty, change, satisfaction). It is not a validated score; it gives
 *   every surgical patient a trend from day one, in English and Hindi.
 * - OKS / OHS (Oxford Knee / Hip Score) and QDASH (QuickDASH) are validated, copyrighted questionnaires. Their scoring
 *   rules are implemented here; their wording is NOT shipped. A clinic that holds a licence drops the official text
 *   (and official translations) into `content/instruments/<ID>.json`; until then they are not offered and QUICK is
 *   used instead. See content/instruments/README.md.
 */
export type InstrumentId = "QUICK" | "OKS" | "OHS" | "QDASH";
export type Choice = { value: number; label: Bilingual };
export type Item =
  | { id: string; kind: "scale"; text: Bilingual; min: number; max: number; minLabel: Bilingual; maxLabel: Bilingual }
  | { id: string; kind: "choice"; text: Bilingual; choices: Choice[] };

export type InstrumentMeta = {
  id: InstrumentId;
  name: string;
  /** Range and direction of the headline score. */
  range: [number, number];
  higherIsBetter: boolean;
  licensed: boolean;
  itemCount: number;
  /** Which procedures it suits by default. */
  procedures?: string[];
  unit?: string;
};

export const INSTRUMENTS: Record<InstrumentId, InstrumentMeta> = {
  QUICK: { id: "QUICK", name: "Quick check", range: [0, 10], higherIsBetter: false, licensed: false, itemCount: 4 },
  OKS: { id: "OKS", name: "Oxford Knee Score", range: [0, 48], higherIsBetter: true, licensed: true, itemCount: 12, procedures: ["TKR"] },
  OHS: { id: "OHS", name: "Oxford Hip Score", range: [0, 48], higherIsBetter: true, licensed: true, itemCount: 12, procedures: ["THR"] },
  QDASH: { id: "QDASH", name: "QuickDASH", range: [0, 100], higherIsBetter: false, licensed: true, itemCount: 11 },
};

/** Legacy / seeded instrument codes still render with a sensible name. */
export const instrumentName = (id: string) => INSTRUMENTS[id as InstrumentId]?.name ?? (id === "VAS" ? "Pain VAS" : id);

const sc = (en: string, hi: string): Bilingual => ({ en, hi });

/** Our own check-in. Item 1 (pain) is the headline score. */
export const QUICK_ITEMS: Item[] = [
  {
    id: "pain", kind: "scale", min: 0, max: 10,
    text: sc("Over the last week, how bad has the pain in the operated area been?", "पिछले एक हफ़्ते में ऑपरेशन वाली जगह पर दर्द कितना रहा?"),
    minLabel: sc("No pain", "कोई दर्द नहीं"), maxLabel: sc("Worst pain", "सबसे ज़्यादा दर्द"),
  },
  {
    id: "difficulty", kind: "scale", min: 0, max: 10,
    text: sc("Over the last week, how much difficulty did you have with daily activities (walking, stairs, dressing, work)?", "पिछले एक हफ़्ते में रोज़ के काम (चलना, सीढ़ियाँ, कपड़े पहनना, काम) करने में कितनी परेशानी हुई?"),
    minLabel: sc("No difficulty", "कोई परेशानी नहीं"), maxLabel: sc("Unable to do", "बिल्कुल नहीं कर पाते"),
  },
  {
    id: "change", kind: "choice",
    text: sc("Compared with before the operation, how are you now?", "ऑपरेशन से पहले की तुलना में अब आप कैसे हैं?"),
    choices: [
      { value: 3, label: sc("Much better", "बहुत बेहतर") },
      { value: 2, label: sc("Better", "बेहतर") },
      { value: 1, label: sc("A little better", "थोड़ा बेहतर") },
      { value: 0, label: sc("No change", "कोई बदलाव नहीं") },
      { value: -1, label: sc("A little worse", "थोड़ा ख़राब") },
      { value: -2, label: sc("Worse", "ख़राब") },
      { value: -3, label: sc("Much worse", "बहुत ख़राब") },
    ],
  },
  {
    id: "satisfied", kind: "choice",
    text: sc("How satisfied are you with the result so far?", "अब तक के नतीजे से आप कितने संतुष्ट हैं?"),
    choices: [
      { value: 3, label: sc("Very satisfied", "बहुत संतुष्ट") },
      { value: 2, label: sc("Satisfied", "संतुष्ट") },
      { value: 1, label: sc("Not sure", "पक्का नहीं") },
      { value: 0, label: sc("Not satisfied", "संतुष्ट नहीं") },
    ],
  },
];

export type Answers = Record<string, number | null | undefined>;

/**
 * Headline score from answers, or null if too few items were answered.
 * - QUICK: the pain rating (0–10, lower is better).
 * - OKS/OHS: 12 items each 0–4 (4 = best), summed to 0–48. Up to 2 missing items are replaced by the mean of the
 *   answered items (published scoring guidance); more missing → no score.
 * - QDASH: 11 items each 1–5; at least 10 answered; ((mean) − 1) × 25 → 0–100, higher = more disability.
 */
export function scoreOutcome(instrument: InstrumentId, answers: Answers, itemIds: string[]): number | null {
  const vals = itemIds.map((id) => answers[id]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  switch (instrument) {
    case "QUICK":
      return typeof answers.pain === "number" ? answers.pain : null;
    case "OKS":
    case "OHS": {
      if (vals.some((v) => v < 0 || v > 4)) return null;
      const missing = itemIds.length - vals.length;
      if (itemIds.length !== 12 || missing > 2) return null;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      return Math.round(vals.reduce((a, b) => a + b, 0) + missing * mean);
    }
    case "QDASH": {
      if (vals.some((v) => v < 1 || v > 5)) return null;
      if (itemIds.length !== 11 || vals.length < 10) return null;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      return Math.round((mean - 1) * 25 * 10) / 10;
    }
  }
}

/** Default instrument for a procedure (licensed ones only when their text is installed). */
export function defaultInstrument(procedureCode: string | null | undefined, available: InstrumentId[]): InstrumentId {
  const match = (Object.values(INSTRUMENTS) as InstrumentMeta[]).find((i) => i.procedures?.includes(procedureCode ?? "") && available.includes(i.id));
  return match?.id ?? "QUICK";
}

/** Follow-ups at which a questionnaire is sent automatically (not at suture removal). */
export const OUTCOME_FOLLOW_UPS = ["WEEK_6", "MONTH_3", "MONTH_6", "YEAR_1"] as const;
