import { z } from "zod";

export const REGION = z.enum(["KNEE", "HIP", "SHOULDER", "SPINE", "HAND_WRIST", "FOOT_ANKLE", "TRAUMA"]);
export const SIDE = z.enum(["LEFT", "RIGHT", "BILATERAL", "NOT_APPLICABLE"]);
export const PHASE = z.enum(["PRE_OP", "POST_OP", "WEEK_6", "MONTH_3", "MONTH_6", "YEAR_1", "OTHER"]);
export const MODALITY = z.enum(["XRAY", "MRI", "CT", "USG", "REPORT", "PHOTO", "OTHER"]);

const date = z.string().refine((v) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d <= new Date(Date.now() + 86_400_000) && d.getUTCFullYear() >= 1950;
}, "Enter a valid date (not in the future)");

export const studyTagsSchema = z.object({
  modality: MODALITY,
  region: REGION,
  side: SIDE,
  takenOn: date,
  phase: PHASE,
  view: z.string().trim().max(40).optional().transform((v) => v || undefined),
  note: z.string().trim().max(500).optional().transform((v) => v || undefined),
  surgeryCaseId: z.string().cuid().nullable(),
});

export const storedFileSchema = z.object({
  key: z.string().max(200),
  thumbKey: z.string().max(200).optional(),
  mime: z.enum(["image/jpeg", "image/png", "application/pdf"]),
  bytes: z.number().int().nonnegative(),
  width: z.number().int().optional(),
  height: z.number().int().optional(),
  pages: z.number().int().optional(),
  originalName: z.string().max(80).optional(),
});

export const createStudySchema = studyTagsSchema.extend({
  patientId: z.string().cuid(),
  encounterId: z.string().cuid().nullable(),
  files: z.array(z.object({ file: storedFileSchema, receipt: z.string().min(10) })).min(1, "Add at least one file").max(8),
});

export type StudyTags = z.input<typeof studyTagsSchema>;
export type CreateStudyInput = z.input<typeof createStudySchema>;

/** Common views per region, offered as chips. */
export const VIEWS: Record<z.infer<typeof REGION>, string[]> = {
  KNEE: ["AP standing", "Lateral", "Skyline", "Rosenberg", "Long-leg"],
  HIP: ["Pelvis AP", "Lateral", "Frog-leg", "Judet"],
  SHOULDER: ["AP", "Grashey", "Axillary", "Outlet (Y)"],
  SPINE: ["AP", "Lateral", "Flexion", "Extension", "Oblique"],
  HAND_WRIST: ["AP", "Lateral", "Oblique", "Scaphoid series"],
  FOOT_ANKLE: ["AP", "Lateral", "Mortise", "Oblique", "Weight-bearing"],
  TRAUMA: ["AP", "Lateral", "Oblique"],
};

export const PHASE_LABEL: Record<z.infer<typeof PHASE>, string> = {
  PRE_OP: "Pre-op", POST_OP: "Post-op", WEEK_6: "6 weeks", MONTH_3: "3 months", MONTH_6: "6 months", YEAR_1: "1 year", OTHER: "Untagged",
};

export const MODALITY_LABEL: Record<z.infer<typeof MODALITY>, string> = {
  XRAY: "X-ray", MRI: "MRI", CT: "CT", USG: "USG", REPORT: "Report", PHOTO: "Photo", OTHER: "Other",
};
