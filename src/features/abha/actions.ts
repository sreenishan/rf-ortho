"use server";

import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db } from "@/lib/scoped-db";
import { abha, signAbhaLink, ABHA_MOCK_OTP, type AbhaProfile } from "@/adapters/abdm/abha";

const ABHA_NUMBER = /^\d{14}$/;
const ABHA_ADDRESS = /^[a-z0-9][a-z0-9._]{2,30}@(abdm|sbx)$/;

const identifier = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => (v.includes("@") ? ABHA_ADDRESS.test(v) : ABHA_NUMBER.test(v.replace(/\D/g, ""))), {
    message: "Enter a 14-digit ABHA number or an ABHA address like name@abdm",
  });

const otp = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP");
const devHint = () => (process.env.NODE_ENV !== "production" ? ABHA_MOCK_OTP : undefined);

export type AbhaLinked = AbhaProfile & { linkToken: string };

async function assertNotLinked(ctx: Parameters<typeof db>[0], abhaNumber: string) {
  const existing = await db(ctx).patient.findFirst({ where: { abhaNumber }, select: { uhid: true, name: true } });
  if (existing) throw new Error(`This ABHA is already linked to ${existing.name} (${existing.uhid}).`);
}

// ── Verify an existing ABHA ──────────────────────────────────

export async function abhaStartVerify(raw: string) {
  return run(async () => {
    await requireActionUser();
    const id = identifier.parse(raw);
    const res = await abha.startVerify(id.includes("@") ? id : id.replace(/\D/g, ""));
    return { ...res, devHint: devHint() };
  });
}

export async function abhaFinishVerify(txnId: string, code: string) {
  return run(async (): Promise<AbhaLinked> => {
    const { ctx } = await requireActionUser();
    const profile = await abha.finishVerify(z.string().uuid().parse(txnId), otp.parse(code));
    await assertNotLinked(ctx, profile.abhaNumber);
    return { ...profile, linkToken: signAbhaLink(ctx.clinicId, profile.abhaNumber, profile.abhaAddress) };
  });
}

// ── Create a new ABHA via Aadhaar OTP ───────────────────────

const aadhaar = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .refine((v) => /^[2-9]\d{11}$/.test(v), "Enter the patient’s 12-digit Aadhaar number");

export async function abhaStartCreate(rawAadhaar: string, patientConsented: boolean) {
  return run(async () => {
    await requireActionUser();
    if (!patientConsented) throw new Error("Confirm the patient consents to Aadhaar-based ABHA creation");
    // Aadhaar is passed straight to the adapter; it is never stored or logged.
    const res = await abha.startCreate(aadhaar.parse(rawAadhaar));
    return { ...res, devHint: devHint() };
  });
}

const demographics = z.object({
  name: z.string().trim().min(2, "Enter the patient’s name first").max(80),
  sex: z.enum(["MALE", "FEMALE", "OTHER"], { message: "Select sex first" }),
  yearOfBirth: z.number().int().min(1900).max(2100).nullable(),
  mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter the patient’s mobile first"),
});

export async function abhaFinishCreate(txnId: string, code: string, demo: z.input<typeof demographics>) {
  return run(async () => {
    await requireActionUser();
    const res = await abha.finishCreate(z.string().uuid().parse(txnId), otp.parse(code), demographics.parse(demo));
    return res;
  });
}

/** Finish creation: reserve the chosen ABHA address (or none) and return a link token. */
export async function abhaChooseAddress(abhaNumber: string, address: string | null, profile: AbhaProfile) {
  return run(async (): Promise<AbhaLinked> => {
    const { ctx } = await requireActionUser();
    const num = z.string().regex(/^\d{2}-\d{4}-\d{4}-\d{4}$/).parse(abhaNumber);
    await assertNotLinked(ctx, num);
    const saved = address
      ? await abha.setAddress(num, z.string().trim().toLowerCase().regex(ABHA_ADDRESS, "Choose a valid ABHA address").parse(address))
      : null;
    return { ...profile, abhaNumber: num, abhaAddress: saved, linkToken: signAbhaLink(ctx.clinicId, num, saved) };
  });
}
