import { z } from "zod";
import { storedFileSchema } from "@/features/imaging/schema";

export const STATUS = z.enum(["ADVISED", "PRE_OP", "SCHEDULED", "DONE", "FOLLOW_UP", "CLOSED", "CANCELLED"]);
const SIDE = z.enum(["LEFT", "RIGHT", "BILATERAL", "NOT_APPLICABLE"]);
const dateStr = z.string().refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "Invalid date");

export const moveSchema = z.object({
  status: STATUS,
  /** Planned date (→ SCHEDULED) or surgery date (→ DONE), when the move needs one. */
  date: dateStr.optional(),
});

export const detailsSchema = z.object({
  procedureName: z.string().trim().min(2).max(120),
  side: SIDE,
  hospital: z.string().trim().min(2).max(120),
  plannedDate: dateStr.nullable(),
  actualDate: dateStr.nullable(),
  estimateInr: z.number().int().min(0).max(10_000_000).nullable(),
  indication: z.string().trim().max(200).nullable(),
  notes: z.string().trim().max(2000).nullable(),
});

export const checklistUpdateSchema = z.object({
  key: z.string().max(40),
  status: z.enum(["PENDING", "DONE", "NA"]),
  note: z.string().trim().max(200).optional(),
});

export const opNoteSchema = z.object({
  answers: z.record(z.string(), z.unknown()).refine((a) => JSON.stringify(a).length < 20_000),
  steps: z.string().max(8000),
  findings: z.string().max(2000),
  complications: z.string().max(1000),
  postOpPlan: z.string().max(2000),
});

export const implantSchema = z.object({
  component: z.string().trim().max(60).optional().transform((v) => v || undefined),
  brand: z.string().trim().min(1, "Brand is required").max(60),
  model: z.string().trim().min(1, "Model is required").max(80),
  size: z.string().trim().min(1, "Size is required").max(40),
  lotNumber: z.string().trim().min(2, "Lot number is required").max(40),
  serialNumber: z.string().trim().max(40).optional().transform((v) => v || undefined),
  sticker: z.object({ file: storedFileSchema, receipt: z.string().min(10) }).nullable(),
});

export type DetailsInput = z.input<typeof detailsSchema>;
export type OpNoteInput = z.input<typeof opNoteSchema>;
export type ImplantInput = z.input<typeof implantSchema>;
