import "server-only";
import { basePrisma } from "@/lib/db";

/**
 * Registrations whose email was never confirmed are soft-deleted after 7 days (never hard-deleted), which frees their
 * username, email and mobile for a genuine sign-up. Only accounts that never got past PENDING_VERIFICATION and have no
 * clinical records are touched. Runs from the daily job.
 */
export const UNCONFIRMED_DAYS = 7;

export async function cleanUpUnconfirmedRegistrations(now = new Date()) {
  const cutoff = new Date(now.getTime() - UNCONFIRMED_DAYS * 86_400_000);
  const stale = await basePrisma.user.findMany({
    where: { accountStatus: "PENDING_VERIFICATION", emailVerifiedAt: null, deletedAt: null, createdAt: { lt: cutoff } },
    select: { id: true, clinicId: true },
  });
  let removed = 0;
  for (const u of stale) {
    // Belt and braces: never touch a clinic that has patients.
    if (await basePrisma.patient.count({ where: { clinicId: u.clinicId } })) continue;
    await basePrisma.$transaction([
      basePrisma.user.update({ where: { id: u.id }, data: { deletedAt: now, active: false } }),
      basePrisma.authToken.updateMany({ where: { userId: u.id, usedAt: null }, data: { usedAt: now } }),
      basePrisma.auditLog.create({
        data: { clinicId: u.clinicId, actorId: "system:cleanup", action: "SOFT_DELETE", entity: "User", entityId: u.id, diff: { reason: `email not confirmed within ${UNCONFIRMED_DAYS} days` } },
      }),
    ]);
    removed++;
  }
  return removed;
}
