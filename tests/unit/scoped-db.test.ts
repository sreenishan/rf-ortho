import { afterAll, describe, expect, it } from "vitest";
import { basePrisma } from "@/lib/db";
import { audit, db, type Ctx } from "@/lib/scoped-db";

/**
 * Tenancy and audit guarantees, checked against the real (seeded) database.
 * Read-only: nothing here writes clinical data, so it is safe to run against the dev DB.
 * Skips when no database is reachable.
 */
const reachable = await basePrisma.$queryRaw`select 1`.then(() => true, () => false);
const seeded = reachable ? await basePrisma.patient.findFirst({ where: { deletedAt: null }, select: { id: true, clinicId: true } }) : null;
const doctor = seeded ? await basePrisma.user.findFirst({ where: { clinicId: seeded.clinicId, role: "DOCTOR" }, select: { id: true } }) : null;

afterAll(async () => {
  if (reachable) await basePrisma.$disconnect();
});

describe.skipIf(!seeded || !doctor)("clinic-scoped client (db)", () => {
  const own: Ctx = { clinicId: seeded!.clinicId, userId: doctor!.id, role: "DOCTOR" };
  const other: Ctx = { clinicId: "clinic_that_does_not_exist", userId: doctor!.id, role: "DOCTOR" };

  it("sees its own clinic's patients", async () => {
    expect(await db(own).patient.count()).toBeGreaterThan(0);
    expect(await db(own).patient.findFirst({ where: { id: seeded!.id } })).not.toBeNull();
  });

  it("never returns another clinic's rows, even by id", async () => {
    expect(await db(other).patient.count()).toBe(0);
    expect(await db(other).patient.findFirst({ where: { id: seeded!.id } })).toBeNull();
    expect(await db(other).patient.findUnique({ where: { id: seeded!.id } })).toBeNull();
    expect(await db(other).encounter.findMany({ where: { patientId: seeded!.id } })).toEqual([]);
  });

  it("cannot update another clinic's rows", async () => {
    await expect(db(other).patient.update({ where: { id: seeded!.id }, data: { city: "Hacked" } })).rejects.toThrow(/not found/i);
    const after = await basePrisma.patient.findUnique({ where: { id: seeded!.id }, select: { city: true } });
    expect(after?.city).not.toBe("Hacked");
  });

  it("rejects creates for a different clinic", async () => {
    await expect(
      db(own).patient.create({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data: { clinicId: other.clinicId, uhid: "X", name: "X", sex: "MALE", mobile: "9999999999", createdById: own.userId } as any,
      }),
    ).rejects.toThrow(/clinicId mismatch/);
  });

  it("blocks hard deletes", async () => {
    await expect(db(own).patient.delete({ where: { id: seeded!.id } })).rejects.toThrow(/not allowed/);
    await expect(db(own).encounter.deleteMany({ where: { patientId: seeded!.id } })).rejects.toThrow(/not allowed/);
  });

  it("hides soft-deleted rows by default", async () => {
    const deleted = await basePrisma.encounter.findFirst({ where: { clinicId: own.clinicId, deletedAt: { not: null } }, select: { id: true } });
    if (!deleted) return; // nothing soft-deleted in this dataset
    expect(await db(own).encounter.findFirst({ where: { id: deleted.id } })).toBeNull();
  });

  it("keeps audit_log append-only, even for the raw client", async () => {
    // A real (harmless) audit row: this test reading the patient is itself a view.
    await audit.view(own, "Patient", seeded!.id, seeded!.id);
    const row = await basePrisma.auditLog.findFirst({ where: { clinicId: own.clinicId }, select: { id: true } });
    expect(row).not.toBeNull();
    await expect(basePrisma.$executeRawUnsafe(`UPDATE audit_log SET action = 'VIEW' WHERE id = $1`, row!.id)).rejects.toThrow();
    await expect(basePrisma.$executeRawUnsafe(`DELETE FROM audit_log WHERE id = $1`, row!.id)).rejects.toThrow();
  });
});
