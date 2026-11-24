"use server";

import { createHash } from "node:crypto";
import { z } from "zod";
import { basePrisma } from "@/lib/db";
import { createSession, requireActionUser } from "@/lib/auth/session";
import { hashPassword, passwordProblems, verifyPassword } from "@/lib/auth/password";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth/password-rules";
import { hit, reset } from "@/lib/rate-limit";
import { writeAudit } from "@/lib/scoped-db";

export type ChangePasswordState = { ok: boolean; error?: string; fieldErrors?: Record<string, string>; message?: string };

const schema = z
  .object({
    current: z.string().min(1, "Enter your current password").max(PASSWORD_MAX),
    password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`).max(PASSWORD_MAX),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don’t match" })
  .refine((v) => v.password !== v.current, { path: ["password"], message: "Choose a password different from the current one" });

/**
 * Change your own password while signed in. Needs the current password (an unattended open session can't be used to
 * take over the account), signs out every other device, and keeps this one signed in.
 */
export async function changePassword(input: unknown): Promise<ChangePasswordState> {
  const { user, ctx } = await requireActionUser();
  const v = schema.safeParse(input);
  if (!v.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of v.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ok: false, fieldErrors };
  }
  const key = `pw-change:${createHash("sha256").update(user.id).digest("hex")}`;
  if (!(await hit(key, 5, 900))) return { ok: false, error: "Too many attempts. Please wait 15 minutes." };

  const me = await basePrisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true, name: true, email: true, mobile: true, username: true } });
  if (!me.passwordHash) return { ok: false, error: "You don’t have a password yet. Use “Forgot password” on the sign-in page to set one." };
  if (!(await verifyPassword(v.data.current, me.passwordHash))) return { ok: false, fieldErrors: { current: "That isn’t your current password" } };
  const problems = passwordProblems(v.data.password, [me.name, me.email ?? "", me.mobile, me.username ?? ""]);
  if (problems.length) return { ok: false, fieldErrors: { password: problems[0] } };

  const updated = await basePrisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(v.data.password), sessionVersion: { increment: 1 } },
  });
  await basePrisma.authToken.updateMany({ where: { userId: user.id, kind: "RESET_PASSWORD", usedAt: null }, data: { usedAt: new Date() } });
  await createSession(updated); // this device stays signed in; all others are signed out
  await writeAudit(ctx, "UPDATE", "User", user.id, null, { field: "password", via: "settings" });
  await reset(key);
  return { ok: true, message: "Password changed. You’ve been signed out on your other devices." };
}
