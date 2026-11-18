import type { Region } from "@/generated/prisma/enums";

/**
 * Exam templates are versioned code, not DB rows: they change weekly during pilots
 * and an Encounter stores { templateId, templateVersion, answers } so old visits stay readable.
 */
export type Field =
  /** Tap-to-select chips. Value: string[] (multi) or string (single). */
  | { kind: "chips"; id: string; label: string; options: string[]; multi?: boolean; hint?: string }
  /**
   * Grid of rows × options, optionally per side. Used for special tests (+/−/±),
   * neurovascular status, power (MRC 0–5) and reflexes.
   * Value: { [rowId]: { L?: option; R?: option } } (sided) or { [rowId]: option }.
   */
  | {
      kind: "grid";
      id: string;
      label: string;
      rows: { id: string; label: string; hint?: string }[];
      options: string[];
      sided: boolean;
      /** Which option counts as abnormal (drives red/amber colouring). */
      abnormal?: string[];
    }
  /** Range of motion in degrees, per side. Value: { [movementId]: { L?: number; R?: number } } */
  | { kind: "rom"; id: string; label: string; movements: { id: string; label: string; normal: number }[] }
  /** 0–10 scale (VAS pain). Value: number */
  | { kind: "scale"; id: string; label: string; min: number; max: number; lowLabel: string; highLabel: string }
  /** Free text, used sparingly. Value: string */
  | { kind: "text"; id: string; label: string; placeholder?: string };

export type Section = { id: string; title: string; fields: Field[] };

export type ExamTemplate = {
  id: string;
  version: number;
  region: Region;
  title: string;
  /** Chief complaint quick-picks */
  complaints: string[];
  sections: Section[];
  /** ICD-10 codes surfaced first in diagnosis search for this region */
  commonDiagnoses: string[];
  investigations: string[];
  /** Fracture classification systems offered for this region */
  classifications: FractureSystemId[];
};

export type FractureSystemId = "AO_OTA" | "SCHATZKER" | "GARDEN" | "NEER" | "WEBER";

export type RxItem = {
  drug: string;
  strength?: string;
  form: string;
  dose: string;
  frequency: string;
  timing: string;
  durationDays: number;
  instructions?: string;
};

export type Answers = Record<string, unknown>;
