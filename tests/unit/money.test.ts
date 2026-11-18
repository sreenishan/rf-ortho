import { describe, expect, it } from "vitest";
import { financialYear, formatInr, inrInWords } from "@/lib/money";
import { receiptSchema } from "@/features/billing/schema";

describe("rupee helpers", () => {
  it.each([
    [0, "Rupees Zero Only"],
    [7, "Rupees Seven Only"],
    [15, "Rupees Fifteen Only"],
    [600, "Rupees Six Hundred Only"],
    [1250, "Rupees One Thousand Two Hundred Fifty Only"],
    [99_999, "Rupees Ninety Nine Thousand Nine Hundred Ninety Nine Only"],
    [1_20_500, "Rupees One Lakh Twenty Thousand Five Hundred Only"],
    [2_15_00_000, "Rupees Two Crore Fifteen Lakh Only"],
  ])("%i in words", (n, words) => {
    expect(inrInWords(n)).toBe(words);
  });

  it("formats with Indian grouping", () => {
    expect(formatInr(120500).replace(/\s/g, "")).toBe("₹1,20,500");
  });

  it("uses the April–March financial year", () => {
    expect(financialYear(new Date("2026-11-17T00:00:00Z"))).toBe("2026-27");
    expect(financialYear(new Date("2027-03-31T00:00:00Z"))).toBe("2026-27");
    expect(financialYear(new Date("2027-04-01T00:00:00Z"))).toBe("2027-28");
    expect(financialYear(new Date("2099-04-01T00:00:00Z"))).toBe("2099-00");
  });
});

describe("receipt schema", () => {
  const base = { patientId: "cmwkh61y10000pgtaquw9mmzl", items: [{ label: "Consultation", amountInr: 600 }], mode: "CASH" } as const;
  it("accepts a normal receipt", () => {
    expect(receiptSchema.safeParse(base).success).toBe(true);
  });
  it("rejects a zero total, paise, negative and huge amounts", () => {
    expect(receiptSchema.safeParse({ ...base, items: [{ label: "Free", amountInr: 0 }] }).success).toBe(false);
    expect(receiptSchema.safeParse({ ...base, items: [{ label: "X", amountInr: 10.5 }] }).success).toBe(false);
    expect(receiptSchema.safeParse({ ...base, items: [{ label: "X", amountInr: -5 }] }).success).toBe(false);
    expect(receiptSchema.safeParse({ ...base, items: [{ label: "X", amountInr: 600_000 }] }).success).toBe(false);
  });
  it("rejects unknown payment modes and empty labels", () => {
    expect(receiptSchema.safeParse({ ...base, mode: "CRYPTO" }).success).toBe(false);
    expect(receiptSchema.safeParse({ ...base, items: [{ label: " ", amountInr: 100 }] }).success).toBe(false);
  });
});
