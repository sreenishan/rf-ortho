import { z } from "zod";

export const MOBILE = /^[6-9]\d{9}$/;

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

/** Shared by the registration form (client) and the server action. */
export const registerSchema = z
  .object({
    mobile: z.string().trim().regex(MOBILE, "Enter a valid 10-digit mobile number"),
    name: z
      .string()
      .trim()
      .min(2, "Enter the patient’s full name")
      .max(80)
      .regex(/^[\p{L}\p{M} .'’-]+$/u, "Use letters only"), // \p{M}: Devanagari vowel signs and virama
    sex: z.enum(["MALE", "FEMALE", "OTHER"], { message: "Select sex" }),
    ageMode: z.enum(["age", "dob"]),
    ageYears: z.coerce.number().int().min(0).max(120).optional(),
    dob: optionalText(10),
    altMobile: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => !v || MOBILE.test(v), "Enter a valid 10-digit mobile number"),
    address: optionalText(160),
    city: optionalText(60),
    pincode: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => !v || /^[1-9]\d{5}$/.test(v), "Enter a 6-digit PIN code"),
    preferredLanguage: z.enum(["en", "hi"]),
    abha: z
      .object({
        abhaNumber: z.string().regex(/^\d{2}-\d{4}-\d{4}-\d{4}$/),
        abhaAddress: z.string().nullable(),
        linkToken: z.string().min(10),
      })
      .nullable(),
    consentTreatment: z.literal(true, { message: "Consent for treatment is required" }),
    consentDataProcessing: z.literal(true, { message: "Consent to keep health records is required" }),
    consentWhatsApp: z.boolean(),
    consentAbdmSharing: z.boolean(),
    queue: z
      .object({ doctorId: z.string().cuid(), kind: z.enum(["WALK_IN", "SCHEDULED", "FOLLOW_UP"]), reason: optionalText(120) })
      .nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.ageMode === "age" && (v.ageYears === undefined || Number.isNaN(v.ageYears))) {
      ctx.addIssue({ code: "custom", path: ["ageYears"], message: "Enter age in years" });
    }
    if (v.ageMode === "dob") {
      const d = v.dob ? new Date(`${v.dob}T00:00:00Z`) : null;
      if (!d || Number.isNaN(d.getTime()) || d > new Date() || d.getUTCFullYear() < 1900) {
        ctx.addIssue({ code: "custom", path: ["dob"], message: "Enter a valid date of birth" });
      }
    }
    if (v.consentAbdmSharing && !v.abha) {
      ctx.addIssue({ code: "custom", path: ["consentAbdmSharing"], message: "Link an ABHA first" });
    }
  });

export type RegisterInput = z.input<typeof registerSchema>;

/** Editing demographics from the profile. Consent and ABHA have their own actions. */
export const updateSchema = z
  .object({
    mobile: z.string().trim().regex(MOBILE, "Enter a valid 10-digit mobile number"),
    name: z
      .string()
      .trim()
      .min(2, "Enter the patient’s full name")
      .max(80)
      .regex(/^[\p{L}\p{M} .'’-]+$/u, "Use letters only"), // \p{M}: Devanagari vowel signs and virama
    sex: z.enum(["MALE", "FEMALE", "OTHER"], { message: "Select sex" }),
    ageChanged: z.boolean(),
    ageMode: z.enum(["age", "dob"]),
    ageYears: z.coerce.number().int().min(0).max(120).optional(),
    dob: optionalText(10),
    altMobile: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => !v || MOBILE.test(v), "Enter a valid 10-digit mobile number"),
    address: optionalText(160),
    city: optionalText(60),
    pincode: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => !v || /^[1-9]\d{5}$/.test(v), "Enter a 6-digit PIN code"),
    preferredLanguage: z.enum(["en", "hi"]),
  })
  .superRefine((v, ctx) => {
    if (!v.ageChanged) return;
    if (v.ageMode === "age" && v.ageYears === undefined) {
      ctx.addIssue({ code: "custom", path: ["ageYears"], message: "Enter age in years" });
    }
    if (v.ageMode === "dob" && (!v.dob || Number.isNaN(new Date(`${v.dob}T00:00:00Z`).getTime()))) {
      ctx.addIssue({ code: "custom", path: ["dob"], message: "Enter a valid date of birth" });
    }
  });

export type UpdatePatientInput = z.input<typeof updateSchema>;
