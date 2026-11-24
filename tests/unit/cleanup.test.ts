import { afterAll, describe, expect, it } from "vitest";
import { basePrisma } from "@/lib/db";
import { cleanUpUnconfirmedRegistrations } from "@/features/ops/cleanup";

// Uses the local database (like platform.test.ts); creates its own clinics/users and soft-deletes nothing else.
const run = Date.now().toString(36);
const DAY = 86_400_000;
const created: string[] = [];

async function registration(tag: string, daysAgo: number, status: "PENDING_VERIFICATION" | "APPROVED" = "PENDING_VERIFICATION", withPatient = false) {
  const clinic = await basePrisma.clinic.create({ data: { name: `Cleanup ${tag}`, address: "", letterhead: {}, settings: {} } });
  const user = await basePrisma.user.create({
    data: {
      clinicId: clinic.id, name: `Dr. ${tag}`, role: "DOCTOR", accountStatus: status,
      username: `cleanup.${tag}.${run}`, email: `${tag}.${run}@cleanup.example`, mobile: `7${String(Date.now() + created.length).slice(-9)}`,
      createdAt: new Date(Date.now() - daysAgo * DAY),
    },
  });
  if (withPatient) {
    await basePrisma.patient.create({ data: { clinicId: clinic.id, name: "Kept Patient", mobile: "9000000000", sex: "MALE", uhid: `CL-${run}-${tag}`, createdById: user.id } as never });
  }
  created.push(user.id);
  return user.id;
}

describe("clean-up of unconfirmed registrations", () => {
  afterAll(async () => {
    await basePrisma.user.updateMany({ where: { id: { in: created } }, data: { deletedAt: new Date() } });
  });

  it("soft-deletes only registrations unconfirmed for more than 7 days, with no patients", async () => {
    const old = await registration("old", 8);
    const recent = await registration("recent", 6);
    const approved = await registration("approved", 30, "APPROVED");
    const withPatients = await registration("patients", 30, "PENDING_VERIFICATION", true);

    const removed = await cleanUpUnconfirmedRegistrations();
    expect(removed).toBeGreaterThanOrEqual(1);

    const state = async (id: string) => basePrisma.user.findUniqueOrThrow({ where: { id }, select: { deletedAt: true, active: true } });
    expect((await state(old)).deletedAt).not.toBeNull();
    expect((await state(old)).active).toBe(false);
    expect((await state(recent)).deletedAt).toBeNull();
    expect((await state(approved)).deletedAt).toBeNull();
    expect((await state(withPatients)).deletedAt).toBeNull();

    // Soft delete only (row still there), audited, and the username is free again.
    const audit = await basePrisma.auditLog.count({ where: { entityId: old, action: "SOFT_DELETE", actorId: "system:cleanup" } });
    expect(audit).toBe(1);
    const reuse = await basePrisma.user.findFirst({ where: { username: `cleanup.old.${run}`, deletedAt: null } });
    expect(reuse).toBeNull();
  });
});
