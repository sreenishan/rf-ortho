import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { passwordProblems, passwordStrength } from "@/lib/auth/password-rules";
import { doctorSignUpSchema, forgotSchema, resetSchema, signInSchema, username } from "@/features/auth/password-schema";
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
  it("usernames: lower-cased, unique-friendly, never an email, no reserved names", () => {
    expect(username.parse("  Dr.Kumar ")).toBe("dr.kumar");
    for (const bad of ["ab", "kumar@clinic.in", "1kumar", "dr..kumar", "kumar.", "admin", "dr kumar", "x".repeat(31)])
      expect(username.safeParse(bad).success, bad).toBe(false);
    for (const good of ["dr.kumar", "s_kumar", "kumar-ortho", "kumar2026"]) expect(username.safeParse(good).success, good).toBe(true);
  });

  it("sign-in by username (case-insensitive)", () => {
    expect(signInSchema.parse({ username: "  Dr.Kumar ", password: "x" }).username).toBe("dr.kumar");
    expect(signInSchema.safeParse({ username: "", password: "x" }).success).toBe(false);
    expect(signInSchema.safeParse({ username: "dr.kumar", password: "" }).success).toBe(false);
  });

  const doctor = {
    name: "Dr. S Kumar", username: "dr.kumar", email: "Kumar@Clinic.in", mobile: "+91 98765 43210", password: "Tr4ction-Splint!", confirm: "Tr4ction-Splint!",
    registrationNo: "TNMC 123456", medicalCouncil: "Tamil Nadu Medical Council", qualifications: ["MBBS", "MS (Orthopaedics)"],
    specialization: "Spine Surgery", experienceYears: "8", clinicName: "Sree Ortho", city: "Chennai", acceptTerms: true, acceptPrivacy: true,
  };
  it("doctor registration: professional details, matching passwords, both consents", () => {
    const v = doctorSignUpSchema.parse(doctor);
    expect([v.mobile, v.email, v.experienceYears]).toEqual(["9876543210", "kumar@clinic.in", 8]);
    expect(doctorSignUpSchema.safeParse({ ...doctor, registrationNo: "" }).success).toBe(false);
    expect(doctorSignUpSchema.safeParse({ ...doctor, medicalCouncil: "Made-up Council" }).success).toBe(false);
    expect(doctorSignUpSchema.safeParse({ ...doctor, qualifications: [] }).success).toBe(false);
    expect(doctorSignUpSchema.safeParse({ ...doctor, experienceYears: "-1" }).success).toBe(false);
    expect(doctorSignUpSchema.safeParse({ ...doctor, confirm: "different" }).error?.issues[0].path).toEqual(["confirm"]);
    expect(doctorSignUpSchema.safeParse({ ...doctor, acceptPrivacy: false }).success).toBe(false);
    expect(doctorSignUpSchema.safeParse({ ...doctor, mobile: "12345" }).success).toBe(false);
    // Nobody can choose a role or status at registration: unknown fields are dropped.
    const extra = doctorSignUpSchema.parse({ ...doctor, role: "DOCTOR", accountStatus: "APPROVED" });
    expect("role" in extra || "accountStatus" in extra).toBe(false);
  });

  it("forgot password needs username and a valid email; reset passwords must match", () => {
    expect(forgotSchema.safeParse({ username: "dr.kumar", email: "nope" }).success).toBe(false);
    expect(forgotSchema.parse({ username: "Dr.Kumar", email: "K@Clinic.in" })).toEqual({ username: "dr.kumar", email: "k@clinic.in" });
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
