import { z } from "zod";
import { username as usernameRule } from "@/features/auth/password-schema";
import { storedFileSchema } from "@/features/imaging/schema";
import { rxItemSchema } from "@/features/encounters/schema";

const REGION = z.enum(["KNEE", "HIP", "SHOULDER", "SPINE", "HAND_WRIST", "FOOT_ANKLE", "TRAUMA"]);
const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

export const ACCENTS = ["#0F766E", "#1D4ED8", "#4338CA", "#7C3AED", "#BE123C", "#B45309", "#0E7490", "#334155"];

export const clinicSchema = z.object({
  name: z.string().trim().min(2, "Clinic name is required").max(100),
  tagline: opt(120),
  address: z.string().trim().min(5, "Address is required").max(200),
  phone: opt(40),
  email: z.string().trim().max(80).optional().transform((v) => v || null).refine((v) => !v || /^\S+@\S+\.\S+$/.test(v), "Enter a valid email"),
  hfrId: opt(30),
  footer: opt(200),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Pick a colour"),
  logo: z.union([z.literal("keep"), z.literal("remove"), z.object({ file: storedFileSchema, receipt: z.string().min(10) })]),
});
export type ClinicInput = z.input<typeof clinicSchema>;

export const drugSetSchema = z.object({
  name: z.string().trim().min(2, "Name the set").max(60),
  region: REGION.nullable(),
  items: z.array(rxItemSchema).min(1, "Add at least one medicine").max(20),
  investigations: z.array(z.string().trim().min(1).max(120)).max(20),
  advice: z.string().trim().max(2000),
  shared: z.boolean(),
});
export type DrugSetInput = z.input<typeof drugSetSchema>;

export const prefsSchema = z.object({
  defaultRegion: REGION.nullable(),
  pinnedDx: z.array(z.string().max(10)).max(30),
});
export type PrefsInput = z.input<typeof prefsSchema>;

export const templateOverrideSchema = z.object({
  templateId: z.string().max(40),
  hiddenFields: z.array(z.string().max(40)).max(60),
});

export const userSchema = z.object({
  name: z.string().trim().min(2, "Enter the name").max(80),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile"),
  // Optional sign-in name for username + password sign-in (they set the password via "Forgot password").
  username: z.string().trim().max(30).optional().transform((v) => v || null).pipe(z.union([z.null(), usernameRule])),
  // Optional: lets the person sign in with email + password (they set it themselves via "Forgot password").
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address"),
  role: z.enum(["DOCTOR", "ASSISTANT", "FRONT_DESK"]),
  qualifications: opt(120),
  registrationNo: opt(40),
  hprId: opt(30),
});
export type UserInput = z.input<typeof userSchema>;
