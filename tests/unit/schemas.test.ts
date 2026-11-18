import { describe, expect, it } from "vitest";
import { registerSchema } from "@/features/patients/schema";
import { implantSchema, checklistUpdateSchema } from "@/features/surgery/schema";
import { formatAbha } from "@/adapters/abdm/abha";

const valid = {
  mobile: "9876543210",
  name: "Ramesh Kulkarni",
  sex: "MALE",
  ageMode: "age",
  ageYears: 58,
  preferredLanguage: "hi",
  abha: null,
  consentTreatment: true,
  consentDataProcessing: true,
  consentWhatsApp: true,
  consentAbdmSharing: false,
  queue: null,
} as const;

const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.path.join("."));

describe("patient registration schema", () => {
  it("accepts a minimal valid registration", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts Devanagari and apostrophes in names", () => {
    expect(registerSchema.safeParse({ ...valid, name: "रमेश कुलकर्णी" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, name: "D’Souza Anita" }).success).toBe(true);
  });

  it.each(["12345", "5876543210", "98765432101", "98765abcde"])("rejects mobile %s", (mobile) => {
    expect(issues(registerSchema.safeParse({ ...valid, mobile }))).toContain("mobile");
  });

  it("rejects names with digits or markup", () => {
    expect(issues(registerSchema.safeParse({ ...valid, name: "<script>x</script>" }))).toContain("name");
    expect(issues(registerSchema.safeParse({ ...valid, name: "Ram 2" }))).toContain("name");
  });

  it("requires treatment and data-processing consent", () => {
    expect(issues(registerSchema.safeParse({ ...valid, consentTreatment: false }))).toContain("consentTreatment");
    expect(issues(registerSchema.safeParse({ ...valid, consentDataProcessing: false }))).toContain("consentDataProcessing");
  });

  it("does not allow ABDM sharing consent without a linked ABHA", () => {
    expect(issues(registerSchema.safeParse({ ...valid, consentAbdmSharing: true }))).toContain("consentAbdmSharing");
  });

  it("rejects a future date of birth", () => {
    expect(issues(registerSchema.safeParse({ ...valid, ageMode: "dob", ageYears: undefined, dob: "2999-01-01" }))).toContain("dob");
  });

  it("validates PIN codes", () => {
    expect(issues(registerSchema.safeParse({ ...valid, pincode: "011038" }))).toContain("pincode");
    expect(registerSchema.safeParse({ ...valid, pincode: "411038" }).success).toBe(true);
  });
});

describe("surgery schemas", () => {
  it("requires brand, model, size and lot for implants", () => {
    const r = implantSchema.safeParse({ brand: "", model: "", size: "", lotNumber: "", sticker: null });
    expect(issues(r).sort()).toEqual(["brand", "lotNumber", "model", "size"]);
  });

  it("only accepts known checklist statuses", () => {
    expect(checklistUpdateSchema.safeParse({ key: "cbc", status: "DONE" }).success).toBe(true);
    expect(checklistUpdateSchema.safeParse({ key: "cbc", status: "MAYBE" }).success).toBe(false);
  });
});

describe("ABHA number formatting", () => {
  it("formats 14 digits and ignores separators", () => {
    expect(formatAbha("91123456789012")).toBe("91-1234-5678-9012");
    expect(formatAbha("91-1234-5678-9012")).toBe("91-1234-5678-9012");
    expect(formatAbha("91 1234 5678 9012")).toBe("91-1234-5678-9012");
  });
});
