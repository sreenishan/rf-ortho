import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { passwordProblems, passwordStrength } from "@/lib/auth/password-rules";
import { signInSchema, signUpSchema, resetSchema } from "@/features/auth/password-schema";
import { loginMethods } from "@/lib/integrations";
import { checkEnvironment } from "@/lib/env";
import { appUrl } from "@/lib/app-url";

describe("password hashing", () => {
  it("stores a salted scrypt hash, never the password, and verifies it", async () => {
    const h = await hashPassword("Knee-Brace-2026");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(h).not.toContain("Knee-Brace-2026");
    expect(await verifyPassword("Knee-Brace-2026", h)).toBe(true);
    expect(await verifyPassword("knee-brace-2026", h)).toBe(false);
    expect(await hashPassword("Knee-Brace-2026")).not.toBe(h); // random salt
  });

  it("rejects malformed stored values instead of throwing", async () => {
    expect(await verifyPassword("x", "plain-text")).toBe(false);
    expect(await verifyPassword("x", "bcrypt$1$2$3$a$b")).toBe(false);
  });
});

describe("password rules", () => {
  it("needs length, variety, and nothing common or personal", () => {
    expect(passwordProblems("Short1!")).toContain("Use at least 10 characters");
    expect(passwordProblems("alllowercaseletters")[0]).toMatch(/Mix at least three/);
    expect(passwordProblems("Password@123")).toContain("This password is too common");
    expect(passwordProblems("Kumar-Ortho-77", ["Dr. S Kumar"])[0]).toMatch(/name, email or mobile/);
    expect(passwordProblems("Sreenivasan#2026", ["x", "sreenivasan@clinic.in"])[0]).toMatch(/name, email or mobile/);
    expect(passwordProblems("Femur#9876543210", ["", "", "9876543210"])[0]).toMatch(/name, email or mobile/);
    expect(passwordProblems("Tr4ction-Splint!")).toEqual([]);
  });

  it("scores strength 0–4 and caps common passwords", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("Password@123")).toBeLessThanOrEqual(1);
    expect(passwordStrength("Tr4ction-Splint!-Femur")).toBe(4);
  });
});

describe("auth form validation", () => {
  it("normalises email and checks sign-in input", () => {
    expect(signInSchema.parse({ email: "  Dr.Kumar@Clinic.IN ", password: "x" }).email).toBe("dr.kumar@clinic.in");
    expect(signInSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.in", password: "" }).success).toBe(false);
  });

  it("sign-up: mobile, matching passwords and accepted terms", () => {
    const base = { clinicName: "Sree Ortho", name: "Dr. S Kumar", email: "a@b.in", mobile: "+91 98765 43210", password: "Tr4ction-Splint!", confirm: "Tr4ction-Splint!", accept: true };
    expect(signUpSchema.parse(base).mobile).toBe("9876543210");
    expect(signUpSchema.safeParse({ ...base, mobile: "12345" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, confirm: "different" }).error?.issues[0].path).toEqual(["confirm"]);
    expect(signUpSchema.safeParse({ ...base, accept: false }).success).toBe(false);
    // Nobody can choose a role at sign-up: unknown fields are dropped.
    expect("role" in signUpSchema.parse({ ...base, role: "DOCTOR" })).toBe(false);
  });

  it("reset: passwords must match", () => {
    expect(resetSchema.safeParse({ token: "t", password: "Tr4ction-Splint!", confirm: "nope" }).success).toBe(false);
  });
});

describe("sign-in methods on a deployed server", () => {
  const live = { VERCEL: "1", DATABASE_URL: "x", SESSION_SECRET: "s".repeat(40), STORAGE_DRIVER: "s3", S3_BUCKET: "b" };
  it("hides mocks unless allowed, and never treats OTP_PROVIDER=off as the mock", () => {
    expect(loginMethods({})).toEqual({ email: true, mobile: true }); // laptop
    expect(loginMethods({ VERCEL: "1" })).toEqual({ email: false, mobile: false });
    expect(loginMethods({ VERCEL: "1", EMAIL_PROVIDER: "resend", OTP_PROVIDER: "off" })).toEqual({ email: true, mobile: false });
    expect(loginMethods({ VERCEL: "1", ALLOW_MOCK_EMAIL: "yes", ALLOW_MOCK_OTP: "yes" })).toEqual({ email: true, mobile: true });
  });

  it("refuses to start with no real sign-in method, or Resend without its keys", () => {
    expect(checkEnvironment({ ...live, OTP_PROVIDER: "off" }).errors.join()).toMatch(/No sign-in method/);
    expect(checkEnvironment({ ...live, OTP_PROVIDER: "off", EMAIL_PROVIDER: "resend" }).errors.join()).toMatch(/RESEND_API_KEY and EMAIL_FROM/);
    expect(checkEnvironment({ ...live, OTP_PROVIDER: "off", EMAIL_PROVIDER: "resend", RESEND_API_KEY: "re_x", EMAIL_FROM: "a@b.in" }).errors).toEqual([]);
  });

  it("builds email links from configuration, never from the request", () => {
    expect(appUrl({ APP_URL: "https://ortho.example.in/" })).toBe("https://ortho.example.in");
    expect(appUrl({ VERCEL_BRANCH_URL: "rf-ortho-git-staging.vercel.app", VERCEL_URL: "x.vercel.app" })).toBe("https://rf-ortho-git-staging.vercel.app");
    expect(appUrl({})).toBe("http://localhost:3000");
  });
});
