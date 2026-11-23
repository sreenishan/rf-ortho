import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth/password-rules";

// Shared by the forms (instant feedback) and the server actions (the real check).

const email = z
  .string()
  .trim()
  .min(1, "Enter your email address")
  .max(120, "That email address is too long")
  .email("Enter a valid email address, like name@clinic.in")
  .transform((v) => v.toLowerCase());

export const emailSchema = z.object({ email });

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(PASSWORD_MAX),
  remember: z.boolean().optional().default(false),
});

const password = z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`).max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`);

export const signUpSchema = z
  .object({
    clinicName: z.string().trim().min(2, "Enter your clinic’s name").max(120),
    name: z.string().trim().min(2, "Enter your full name").max(80),
    email,
    mobile: z
      .string()
      .transform((v) => v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""))
      .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number")),
    password,
    confirm: z.string(),
    accept: z.literal(true, { message: "Please accept the Terms and Privacy Policy" }),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don’t match" });

export const resetSchema = z
  .object({ token: z.string().min(1, "This reset link isn’t valid"), password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don’t match" });
