"use server";

import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, stamp, writeAudit } from "@/lib/scoped-db";
import { insuranceSchema, type InsuranceInput } from "./insurance-schema";

export async function addInsurance(patientId: string, input: InsuranceInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR", "ASSISTANT", "FRONT_DESK"]);
    const v = insuranceSchema.parse(input);
    const record = await db(ctx).patientInsurance.create({
      data: {
        ...stamp(ctx),
        patientId,
        insurer:          v.insurer,
        tpa:              v.tpa ?? null,
        policyNumber:     v.policyNumber,
        memberIdNo:       v.memberIdNo ?? null,
        policyHolderName: v.policyHolderName,
        policyType:       v.policyType,
        validFrom:        new Date(v.validFrom),
        validTo:          new Date(v.validTo),
        sumInsured:       v.sumInsured,
        roomRentLimit:    v.roomRentLimit ?? null,
        copayPct:         v.copayPct ?? null,
        notes:            v.notes ?? null,
      },
    });
    await writeAudit(ctx, "CREATE", "PatientInsurance", record.id, null, { patientId });
    return { id: record.id };
  });
}

export async function updateInsurance(id: string, input: InsuranceInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR", "ASSISTANT", "FRONT_DESK"]);
    const v = insuranceSchema.parse(input);
    await db(ctx).patientInsurance.update({
      where: { id, clinicId: ctx.clinicId, deletedAt: null },
      data: {
        insurer:          v.insurer,
        tpa:              v.tpa ?? null,
        policyNumber:     v.policyNumber,
        memberIdNo:       v.memberIdNo ?? null,
        policyHolderName: v.policyHolderName,
        policyType:       v.policyType,
        validFrom:        new Date(v.validFrom),
        validTo:          new Date(v.validTo),
        sumInsured:       v.sumInsured,
        roomRentLimit:    v.roomRentLimit ?? null,
        copayPct:         v.copayPct ?? null,
        notes:            v.notes ?? null,
      },
    });
    await writeAudit(ctx, "UPDATE", "PatientInsurance", id, null, null);
  });
}

export async function deleteInsurance(id: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR", "ASSISTANT", "FRONT_DESK"]);
    await db(ctx).patientInsurance.update({
      where: { id, clinicId: ctx.clinicId },
      data: { deletedAt: new Date() },
    });
    await writeAudit(ctx, "SOFT_DELETE", "PatientInsurance", id, null, null);
  });
}
