import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth/password-rules";
import { MEDICAL_COUNCILS, QUALIFICATIONS, RESERVED_USERNAMES, SPECIALIZATIONS } from "./doctor-options";

// Shared by the forms (instant feedback) and the server actions (the real check).

export const USERNAME_HELP = "3–30 characters: lower-case letters, numbers, dots, hyphens or underscores, starting with a letter.";

/** Sign-in name. Stored and compared lower-case, so "Dr.Kumar" and "dr.kumar" are the same username. */
export const username = z
  .string()
  .trim()
  .min(1, "Enter your username")
  .transform((v) => v.toLowerCase())
  .pipe(
    z
      .string()
      .min(3, "Use at least 3 characters")
      .max(30, "Use at most 30 characters")
      .refine((v) => !v.includes("@"), "Don’t use an email address as your username")
      .refine((v) => /^[a-z][a-z0-9._-]*$/.test(v), USERNAME_HELP)
      .refine((v) => !/[._-]{2}/.test(v) && !/[._-]$/.test(v), "Don’t end with, or repeat, dots, hyphens or underscores")
      .refine((v) => !RESERVED_USERNAMES.has(v), "That username is reserved. Please choose another"),
  );

const email = z
  .string()
  .trim()
  .min(1, "Enter your email address")
  .max(120, "That email address is too long")
  .email("Enter a valid email address, like name@clinic.in")
  .transform((v) => v.toLowerCase());

const mobile = z
  .string()
  .transform((v) => v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"));

const password = z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`).max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`);

/** Sign-in: only the basic shape is checked, so a malformed username gets the same answer as a wrong one. */
export const signInSchema = z.object({
  username: z.string().trim().min(1, "Enter your username").max(60).transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Enter your password").max(PASSWORD_MAX),
  remember: z.boolean().optional().default(false),
});

export const usernameOnlySchema = z.object({ username: z.string().trim().min(1, "Enter your username").max(60).transform((v) => v.toLowerCase()) });

export const forgotSchema = z.object({
  username: z.string().trim().min(1, "Enter your username").max(60).transform((v) => v.toLowerCase()),
  email,
});

export const doctorSignUpSchema = z
  .object({
    // Personal
    name: z.string().trim().min(3, "Enter your full name").max(80),
    username,
    email,
    mobile,
    password,
    confirm: z.string(),
    // Professional
    registrationNo: z
      .string()
      .trim()
      .min(3, "Enter your medical registration number")
      .max(40)
      .regex(/^[A-Za-z0-9][A-Za-z0-9 ./-]*$/, "Use letters, numbers, spaces, / . or - only"),
    medicalCouncil: z.enum(MEDICAL_COUNCILS, { message: "Choose your medical council" }),
    qualifications: z.array(z.enum(QUALIFICATIONS)).min(1, "Choose at least one qualification").max(QUALIFICATIONS.length),
    specialization: z.enum(SPECIALIZATIONS, { message: "Choose your specialization" }),
    experienceYears: z.coerce.number({ message: "Enter your years of experience" }).int("Use whole years").min(0, "Can’t be negative").max(60, "Check the years of experience"),
    clinicName: z.string().trim().min(2, "Enter your hospital or clinic name").max(120),
    city: z.string().trim().min(2, "Enter your city").max(60),
    // Consent
    acceptTerms: z.literal(true, { message: "Please accept the Terms and Conditions" }),
    acceptPrivacy: z.literal(true, { message: "Please accept the Privacy Policy" }),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don’t match" });

export const resetSchema = z
  .object({ token: z.string().min(1, "This reset link isn’t valid"), password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don’t match" });

export const emailSchema = z.object({ email });
