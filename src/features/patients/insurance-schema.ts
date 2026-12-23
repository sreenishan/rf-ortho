import { z } from "zod";
import { INSURERS, TPAS } from "./insurance-data";

const INSURER_KEYS = INSURERS.map((i) => i.key) as [string, ...string[]];
const TPA_KEYS     = TPAS.map((t) => t.key) as [string, ...string[]];

const optInt = z.coerce.number().int().min(0).optional().transform((v) => (v === undefined || Number.isNaN(v) ? undefined : v));

export const insuranceSchema = z.object({
  insurer:          z.enum(INSURER_KEYS, { message: "Select an insurer" }),
  tpa:              z.enum(TPA_KEYS).nullable().optional(),
  policyNumber:     z.string().trim().min(1, "Enter the policy / card number").max(60),
  memberIdNo:       z.string().trim().max(60).optional().transform((v) => v || undefined),
  policyHolderName: z.string().trim().min(2, "Enter the policy holder name").max(80),
  policyType:       z.enum(["INDIVIDUAL", "FLOATER", "CORPORATE", "GOVERNMENT"]),
  validFrom:        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  validTo:          z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  sumInsured:       z.coerce.number().int().min(1000, "Enter the sum insured (min ₹1,000)"),
  roomRentLimit:    optInt,
  copayPct:         z.coerce.number().int().min(0).max(100).optional().transform((v) => (v === undefined || Number.isNaN(v) ? undefined : v)),
  notes:            z.string().trim().max(500).optional().transform((v) => v || undefined),
}).refine((v) => v.validTo >= v.validFrom, {
  message: "Valid to must be on or after valid from",
  path: ["validTo"],
});

export type InsuranceInput = z.input<typeof insuranceSchema>;
export type InsuranceParsed = z.output<typeof insuranceSchema>;
