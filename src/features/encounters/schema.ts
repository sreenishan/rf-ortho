import { z } from "zod";
import { EXERCISES, PROTOCOL_BY_ID } from "@/clinical/exercises";

const REGION = z.enum(["KNEE", "HIP", "SHOULDER", "SPINE", "HAND_WRIST", "FOOT_ANKLE", "TRAUMA"]);
const SIDE = z.enum(["LEFT", "RIGHT", "BILATERAL", "NOT_APPLICABLE"]);

export const bodyMarkSchema = z.object({
  id: z.string().max(40),
  view: z.enum(["front", "back"]),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  label: z.string().max(40).optional(),
});

export const rxItemSchema = z.object({
  drug: z.string().trim().min(1).max(120),
  strength: z.string().max(40).optional(),
  form: z.string().max(20),
  dose: z.string().max(20),
  frequency: z.string().max(30),
  timing: z.string().max(60),
  durationDays: z.number().int().min(0).max(365),
  instructions: z.string().max(200).optional(),
});

export const diagnosisDraftSchema = z.object({
  icd10Code: z.string().min(3).max(10),
  icd10Label: z.string().min(2).max(200),
  side: SIDE.nullable(),
  classificationSystem: z.enum(["AO_OTA", "SCHATZKER", "GARDEN", "NEER", "WEBER"]).nullable(),
  classificationCode: z.string().max(20).nullable(),
  isPrimary: z.boolean(),
});

/** The whole consult as edited on screen. Autosaved as one document; the server diffs it into tables. */
export const consultDraftSchema = z.object({
  region: REGION,
  side: SIDE.nullable(),
  chiefComplaint: z.string().max(200),
  // Template answers are validated loosely here (shape varies per template) and capped in size.
  answers: z.record(z.string(), z.unknown()).refine((a) => JSON.stringify(a).length < 50_000, "Exam too large"),
  bodyMarks: z.array(bodyMarkSchema).max(40),
  notes: z.string().max(4000),
  diagnoses: z.array(diagnosisDraftSchema).max(12),
  rx: z.object({
    items: z.array(rxItemSchema).max(25),
    investigations: z.array(z.object({ name: z.string().trim().min(1).max(120), note: z.string().max(200).optional() })).max(30),
    advice: z.string().max(2000),
    followUpDays: z.number().int().min(1).max(365).nullable(),
    drugSetIds: z.array(z.string()).max(20),
    // Exercise handouts (P1): which protocols, and which of their exercises the doctor kept.
    handouts: z
      .array(
        z.object({
          protocolId: z.string().refine((id) => !!PROTOCOL_BY_ID[id], "Unknown handout"),
          exercises: z.array(z.string().refine((id) => !!EXERCISES[id], "Unknown exercise")).min(1).max(12),
        }),
      )
      .max(4)
      .default([]),
  }),
});

export type ConsultDraft = z.infer<typeof consultDraftSchema>;
export type DiagnosisDraft = z.infer<typeof diagnosisDraftSchema>;
export type BodyMark = z.infer<typeof bodyMarkSchema>;

export const adviseSurgerySchema = z.object({
  procedureCode: z.string().min(2).max(40),
  procedureName: z.string().trim().min(2).max(120),
  side: SIDE,
  hospital: z.string().trim().min(2, "Choose a hospital").max(120),
  plannedDate: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => !v || !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "Invalid date"),
  estimateInr: z.number().int().min(0).max(10_000_000).nullable(),
  indication: z.string().max(200).optional(),
});
export type AdviseSurgeryInput = z.input<typeof adviseSurgerySchema>;
