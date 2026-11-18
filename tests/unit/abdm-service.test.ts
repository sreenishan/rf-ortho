import { afterAll, describe, expect, it } from "vitest";
import { basePrisma } from "@/lib/db";
import type { Ctx } from "@/lib/scoped-db";
import { bundleFor, careContextsFor } from "@/features/abdm/service";
import { validateBundle } from "@/adapters/abdm/fhir";

/** Every signed record in the seeded clinic must map to a valid FHIR document. Read-only; skips without a DB. */
const reachable = await basePrisma.$queryRaw`select 1`.then(() => true, () => false);
const doctor = reachable ? await basePrisma.user.findFirst({ where: { role: "DOCTOR" }, select: { id: true, clinicId: true } }) : null;

afterAll(async () => {
  if (reachable) await basePrisma.$disconnect();
});

describe.skipIf(!doctor)("ABDM care contexts from seeded data", () => {
  const ctx: Ctx = { clinicId: doctor!.clinicId, userId: doctor!.id, role: "DOCTOR" };

  it("builds a valid bundle for every signed visit, prescription and op note", async () => {
    const patients = await basePrisma.patient.findMany({ where: { clinicId: ctx.clinicId, deletedAt: null }, select: { id: true } });
    const kinds = { opConsult: 0, prescription: 0, opNote: 0 };
    for (const p of patients) {
      for (const r of await careContextsFor(ctx, p.id)) {
        const b = await bundleFor(ctx, p.id, r);
        expect(validateBundle(b), `${r.referenceNumber}`).toEqual([]);
        kinds[r.kind]++;
      }
    }
    expect(kinds.opConsult).toBeGreaterThan(0);
    expect(kinds.prescription).toBeGreaterThan(0);
    expect(kinds.opNote).toBeGreaterThan(0);
  });

  it("refuses draft visits", async () => {
    const draft = await basePrisma.encounter.findFirst({ where: { clinicId: ctx.clinicId, status: "DRAFT", deletedAt: null }, select: { id: true, patientId: true } });
    if (!draft) return;
    await expect(bundleFor(ctx, draft.patientId, { kind: "opConsult", sourceId: draft.id })).rejects.toThrow(/signed/);
  });
});
