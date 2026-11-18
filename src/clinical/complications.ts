import { z } from "zod";

/**
 * Post-operative complications, recorded as structured entries on the surgery case (P1) so the surgeon dashboard can
 * count them. Kept short on purpose: the common orthopaedic events, plus "Other" with a note.
 * Severity: "major" = needed a return to theatre, readmission or changed the outcome; otherwise "minor".
 */
export const COMPLICATION_TYPES = [
  { value: "SSI_SUPERFICIAL", label: "Superficial wound infection" },
  { value: "SSI_DEEP", label: "Deep / periprosthetic infection" },
  { value: "WOUND", label: "Wound ooze / dehiscence" },
  { value: "DVT_PE", label: "DVT / pulmonary embolism" },
  { value: "STIFFNESS", label: "Stiffness (needed MUA / extra rehab)" },
  { value: "DISLOCATION", label: "Dislocation" },
  { value: "NERVE", label: "Nerve injury" },
  { value: "FRACTURE", label: "Periprosthetic / intra-op fracture" },
  { value: "IMPLANT_FAILURE", label: "Implant loosening / failure" },
  { value: "NONUNION", label: "Delayed union / non-union" },
  { value: "REVISION", label: "Revision / return to theatre" },
  { value: "READMISSION", label: "Readmission" },
  { value: "MEDICAL", label: "Medical (cardiac, renal, delirium…)" },
  { value: "OTHER", label: "Other" },
] as const;

export type ComplicationType = (typeof COMPLICATION_TYPES)[number]["value"];
export const COMPLICATION_LABEL = Object.fromEntries(COMPLICATION_TYPES.map((t) => [t.value, t.label])) as Record<ComplicationType, string>;

export const complicationInputSchema = z
  .object({
    type: z.enum(COMPLICATION_TYPES.map((t) => t.value) as [ComplicationType, ...ComplicationType[]]),
    severity: z.enum(["minor", "major"]),
    on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
    note: z.string().trim().max(200).optional().transform((v) => v || undefined),
  })
  .refine((c) => c.type !== "OTHER" || !!c.note, { message: "Describe the complication", path: ["note"] });
export type ComplicationInput = z.input<typeof complicationInputSchema>;

export type Complication = {
  id: string;
  type: ComplicationType;
  severity: "minor" | "major";
  on: string; // YYYY-MM-DD
  note?: string;
  by: string;
  at: string;
  /** Soft removal (clinical records are never deleted): hidden from the case and the dashboard, kept for audit. */
  removedAt?: string;
};

/** Active complications from the stored JSON (tolerates old/malformed entries). */
export function activeComplications(raw: unknown): Complication[] {
  return (Array.isArray(raw) ? raw : []).filter(
    (c): c is Complication => !!c && typeof c === "object" && typeof (c as Complication).type === "string" && !(c as Complication).removedAt,
  );
}
