import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";

export type InsurancePolicy = {
  id: string;
  insurer: string;
  tpa: string | null;
  policyNumber: string;
  memberIdNo: string | null;
  policyHolderName: string;
  policyType: "INDIVIDUAL" | "FLOATER" | "CORPORATE" | "GOVERNMENT";
  validFrom: string;
  validTo: string;
  sumInsured: number;
  roomRentLimit: number | null;
  copayPct: number | null;
  notes: string | null;
  isActive: boolean;
};

export async function listInsurance(ctx: Ctx, patientId: string): Promise<InsurancePolicy[]> {
  const rows = await db(ctx).patientInsurance.findMany({
    where: { patientId, deletedAt: null },
    orderBy: [{ validTo: "desc" }, { createdAt: "desc" }],
  });
  const today = new Date().toISOString().slice(0, 10);
  return rows.map((r) => ({
    id: r.id,
    insurer: r.insurer,
    tpa: r.tpa,
    policyNumber: r.policyNumber,
    memberIdNo: r.memberIdNo,
    policyHolderName: r.policyHolderName,
    policyType: r.policyType as InsurancePolicy["policyType"],
    validFrom: r.validFrom.toISOString().slice(0, 10),
    validTo: r.validTo.toISOString().slice(0, 10),
    sumInsured: r.sumInsured,
    roomRentLimit: r.roomRentLimit,
    copayPct: r.copayPct,
    notes: r.notes,
    isActive: r.validTo.toISOString().slice(0, 10) >= today,
  }));
}
