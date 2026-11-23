"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { basePrisma } from "@/lib/db";
import { burnPasswordCheck, verifyPassword } from "@/lib/auth/password";
import { createAdminSession, destroyAdminSession, requireAdminAction } from "@/lib/auth/admin-session";
import { hit, reset } from "@/lib/rate-limit";
import { appUrl } from "@/lib/app-url";
import { mailer, maskEmail } from "@/adapters/email";
import { accountApprovedMessage, accountRejectedMessage, accountSuspendedMessage } from "@/features/auth/emails";
import { username as usernameRule } from "@/features/auth/password-schema";
import type { AccountStatus } from "@/generated/prisma/client";

export type AdminState = { ok: boolean; error?: string; message?: string };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

// ── Admin sign-in ───────────────────────────────────────────────────────────
const signInSchema = z.object({ username: z.string().trim().min(1).max(60).transform((v) => v.toLowerCase()), password: z.string().min(1).max(128) });

export async function adminSignIn(input: unknown): Promise<AdminState> {
  const v = signInSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Enter your admin username and password." };
  const ip = await clientIp();
  if (!(await hit(`admin-user:${sha(v.data.username)}`, 5, 900)) || !(await hit(`admin-ip:${sha(ip)}`, 20, 900)))
    return { ok: false, error: "Too many attempts. Please wait 15 minutes." };
  const admin = await basePrisma.platformAdmin.findUnique({ where: { username: v.data.username } });
  const ok = admin ? await verifyPassword(v.data.password, admin.passwordHash) : (await burnPasswordCheck(v.data.password), false);
  if (!admin || !ok || !admin.active) {
    await basePrisma.platformAudit.create({ data: { adminId: admin?.id ?? null, action: "LOGIN_FAILED", detail: { username: sha(v.data.username).slice(0, 12) }, ip } });
    return { ok: false, error: "That username and password don’t match." };
  }
  await createAdminSession(admin);
  await basePrisma.platformAdmin.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
  await basePrisma.platformAudit.create({ data: { adminId: admin.id, action: "LOGIN", ip } });
  await reset(`admin-user:${sha(v.data.username)}`);
  redirect("/admin");
}

export async function adminSignOut() {
  await destroyAdminSession();
  redirect("/admin/login");
}

// ── Account decisions ───────────────────────────────────────────────────────
const decisionSchema = z.object({
  userId: z.string().min(1).max(40),
  decision: z.enum(["APPROVE", "REJECT", "SUSPEND", "REACTIVATE"]),
  reason: z.string().trim().max(300).optional().transform((v) => v || null),
});

// Which decisions are allowed from which status.
const ALLOWED: Record<z.infer<typeof decisionSchema>["decision"], { from: AccountStatus[]; to: AccountStatus; needsReason: boolean }> = {
  APPROVE: { from: ["PENDING_APPROVAL", "REJECTED"], to: "APPROVED", needsReason: false },
  REJECT: { from: ["PENDING_APPROVAL", "PENDING_VERIFICATION"], to: "REJECTED", needsReason: true },
  SUSPEND: { from: ["APPROVED"], to: "SUSPENDED", needsReason: true },
  REACTIVATE: { from: ["SUSPENDED"], to: "APPROVED", needsReason: false },
};

export async function decideDoctor(input: unknown): Promise<AdminState> {
  const admin = await requireAdminAction();
  const v = decisionSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Something in the request isn’t right. Reload and try again." };
  const { userId, decision, reason } = v.data;
  const rule = ALLOWED[decision];
  if (rule.needsReason && !reason) return { ok: false, error: "Please give a reason. The doctor will see it." };
  const ip = await clientIp();

  const result = await basePrisma.$transaction(async (tx) => {
    const before = await tx.user.findFirst({ where: { id: userId, role: "DOCTOR", deletedAt: null } });
    if (!before) return { error: "Doctor not found." };
    if (!rule.from.includes(before.accountStatus)) return { error: `Can’t ${decision.toLowerCase()} an account that is ${before.accountStatus.replace("_", " ").toLowerCase()}.` };
    // Only move from the status we read (two admins clicking at once can't both apply a decision).
    const moved = await tx.user.updateMany({
      where: { id: userId, accountStatus: before.accountStatus },
      data: {
        accountStatus: rule.to,
        statusReason: rule.to === "APPROVED" ? null : reason,
        statusChangedAt: new Date(),
        statusChangedBy: admin.id,
        // Suspending or rejecting signs the doctor out everywhere immediately.
        ...(rule.to === "APPROVED" ? {} : { sessionVersion: { increment: 1 } }),
      },
    });
    if (moved.count !== 1) return { error: "Someone else changed this account just now. Reload to see the latest." };
    await tx.platformAudit.create({ data: { adminId: admin.id, action: decision, targetId: userId, detail: { from: before.accountStatus, to: rule.to, reason }, ip } });
    await tx.auditLog.create({
      data: { clinicId: before.clinicId, actorId: `admin:${admin.id}`, action: "UPDATE", entity: "User", entityId: userId, diff: { accountStatus: [before.accountStatus, rule.to], reason }, ip },
    });
    return { user: before };
  });
  if ("error" in result) return { ok: false, error: result.error };

  const u = result.user!;
  if (u.email) {
    const msg =
      rule.to === "APPROVED"
        ? accountApprovedMessage(u.email, u.name, u.username ?? "", `${appUrl()}/login`)
        : rule.to === "REJECTED"
          ? accountRejectedMessage(u.email, u.name, reason)
          : accountSuspendedMessage(u.email, u.name, reason);
    const sent = await mailer.send(msg);
    if (!sent.ok) console.error(`[mail] account-${decision.toLowerCase()} to ${maskEmail(u.email)} failed: ${sent.error}`);
  }
  revalidatePath("/admin");
  revalidatePath(`/admin/doctors/${userId}`);
  const done = { APPROVE: "approved", REJECT: "rejected", SUSPEND: "suspended", REACTIVATE: "reactivated" }[decision];
  return { ok: true, message: `${u.name} ${done}. ${u.email ? "They’ve been emailed." : ""}`.trim() };
}

// ── Username change (only here: doctors can't change their own) ─────────────
export async function changeDoctorUsername(input: unknown): Promise<AdminState> {
  const admin = await requireAdminAction();
  const v = z.object({ userId: z.string().min(1).max(40), username: usernameRule }).safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the username." };
  const { userId, username } = v.data;
  const ip = await clientIp();
  try {
    const before = await basePrisma.user.findFirstOrThrow({ where: { id: userId, deletedAt: null }, select: { username: true, clinicId: true } });
    if (before.username === username) return { ok: true, message: "No change." };
    await basePrisma.$transaction([
      basePrisma.user.update({ where: { id: userId }, data: { username } }),
      basePrisma.platformAudit.create({ data: { adminId: admin.id, action: "USERNAME_CHANGE", targetId: userId, detail: { from: before.username, to: username }, ip } }),
      basePrisma.auditLog.create({ data: { clinicId: before.clinicId, actorId: `admin:${admin.id}`, action: "UPDATE", entity: "User", entityId: userId, diff: { username: [before.username, username] }, ip } }),
    ]);
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { ok: false, error: "That username is already taken." };
    throw e;
  }
  revalidatePath(`/admin/doctors/${userId}`);
  return { ok: true, message: `Username changed to ${username}.` };
}
