"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { basePrisma } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth/session";
import { writeAudit } from "@/lib/scoped-db";
import { otp } from "@/adapters/otp";
import { hit, reset } from "@/lib/rate-limit";
import { loginMethods } from "@/lib/integrations";
import { homePath } from "@/lib/rbac";

const mobileSchema = z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number");
const codeSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

// 5 codes sent and 5 tries per number per 10 minutes, shared by all app servers (DB-backed).
async function throttle(key: string) {
  if (!(await hit(key, 5, 600))) throw new Error("Too many attempts. Try again in 10 minutes.");
}

export type OtpState = { ok: boolean; error?: string; requestId?: string; devHint?: string };

const ipKey = async () => {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return createHash("sha256").update(ip).digest("hex");
};

const MOBILE_OFF = "Sign-in with a mobile code isn’t available here. Use your email and password.";

export async function requestOtp(mobileRaw: string): Promise<OtpState> {
  if (!loginMethods().mobile) return { ok: false, error: MOBILE_OFF };
  const parsed = mobileSchema.safeParse(mobileRaw.replace(/\D/g, "").slice(-10));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    await throttle(`send:${parsed.data}`);
    // Per-IP cap as well: stops one client from cycling through numbers (SMS pumping).
    if (!(await hit(`send-ip:${await ipKey()}`, 20, 3600))) throw new Error("Too many attempts. Try again later.");
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  // Same response whether or not the number is registered (no account enumeration), but a real SMS goes only to
  // active users, so strangers can't make the clinic pay for texts to arbitrary numbers.
  const registered = await basePrisma.user.findFirst({ where: { mobile: parsed.data, active: true, deletedAt: null, accountStatus: "APPROVED" }, select: { id: true } });
  try {
    const { requestId, devHint } = registered || otp.name === "mock"
      ? await otp.send(parsed.data)
      : { requestId: `noop-${Date.now().toString(36)}`, devHint: undefined };
    return { ok: true, requestId, devHint: process.env.NODE_ENV !== "production" ? devHint : undefined };
  } catch (e) {
    console.error("[otp] send failed:", e instanceof Error ? e.message : "unknown error");
    return { ok: false, error: "Couldn’t send the code right now. Please try again in a minute." };
  }
}

export async function verifyOtp(mobileRaw: string, requestId: string, codeRaw: string): Promise<OtpState> {
  if (!loginMethods().mobile) return { ok: false, error: MOBILE_OFF };
  const mobile = mobileSchema.safeParse(mobileRaw.replace(/\D/g, "").slice(-10));
  const code = codeSchema.safeParse(codeRaw);
  if (!mobile.success) return { ok: false, error: mobile.error.issues[0].message };
  if (!code.success) return { ok: false, error: code.error.issues[0].message };
  try {
    await throttle(`verify:${mobile.data}`);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const user = await basePrisma.user.findFirst({ where: { mobile: mobile.data, active: true, deletedAt: null, accountStatus: "APPROVED" } });
  // Unregistered numbers never received a code; answer exactly like a wrong code.
  const result = user ? await otp.verify(requestId, mobile.data, code.data) : ({ ok: false, reason: "mismatch" } as const);
  if (!result.ok) {
    const error =
      result.reason === "expired"
        ? "That code has expired. Send a new one."
        : result.reason === "unavailable"
          ? "Couldn’t check the code right now. Please try again."
          : "That code didn’t work. Check the number and try again.";
    return { ok: false, error };
  }

  await createSession(user!);
  await writeAudit({ clinicId: user!.clinicId, userId: user!.id, role: user!.role }, "LOGIN", "User", user!.id, null, null);
  // A successful sign-in clears this number's counters.
  await reset(`verify:${mobile.data}`, `send:${mobile.data}`);
  redirect(homePath[user!.role]);
}

export async function signOut() {
  await destroySession();
  redirect("/login");
}

/** Dev-only: list demo accounts on the login screen. */
export async function demoAccounts() {
  if (process.env.NODE_ENV === "production") return [];
  return basePrisma.user.findMany({
    where: { active: true, deletedAt: null, passwordHash: { not: null } },
    select: { name: true, mobile: true, role: true, username: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    take: 8,
  });
}
