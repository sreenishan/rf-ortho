"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { basePrisma } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth/session";
import { burnPasswordCheck, hashPassword, passwordProblems, verifyPassword } from "@/lib/auth/password";
import { checkToken, consumeToken, issueToken } from "@/lib/auth/tokens";
import { writeAudit } from "@/lib/scoped-db";
import { hit, reset } from "@/lib/rate-limit";
import { loginMethods } from "@/lib/integrations";
import { appUrl } from "@/lib/app-url";
import { homePath } from "@/lib/rbac";
import { mailer, maskEmail } from "@/adapters/email";
import { alreadyRegisteredMessage, resetPasswordMessage, verifyEmailMessage } from "./emails";
import { emailSchema, resetSchema, signInSchema, signUpSchema } from "./password-schema";

/**
 * Email + password sign-in, sign-up (creates a new clinic with the person as its doctor), email verification and
 * password reset. Built on the app's own sessions (src/lib/auth/session.ts), not a second auth system.
 *
 * Answers never reveal whether an email or mobile number is registered: sign-up and "forgot password" always say
 * "check your inbox", and a wrong email and a wrong password get the same message after the same amount of work.
 */
export type FormState = { ok: boolean; error?: string; fieldErrors?: Record<string, string>; unverified?: boolean; message?: string };

const EMAIL_OFF = "Email sign-in isn’t available here yet. Use a mobile code.";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const ipKey = async () => sha((await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local");
const LIMITED = "Too many attempts. Please wait a few minutes and try again.";

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0] ?? "form")] ??= i.message;
  return out;
}

async function send(kind: string, email: Parameters<typeof mailer.send>[0]) {
  const r = await mailer.send(email);
  // Never log the address or the link; the masked address is enough to trace a delivery problem.
  if (!r.ok) console.error(`[mail] ${kind} to ${maskEmail(email.to)} failed: ${r.error}`);
  return r.ok;
}

// ── Sign in ─────────────────────────────────────────────────────────────────
export async function signInWithPassword(input: unknown): Promise<FormState> {
  if (!loginMethods().email) return { ok: false, error: EMAIL_OFF };
  const v = signInSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  const { email, password, remember } = v.data;
  if (!(await hit(`pw-email:${sha(email)}`, 10, 900)) || !(await hit(`pw-ip:${await ipKey()}`, 50, 900))) return { ok: false, error: LIMITED };

  const user = await basePrisma.user.findFirst({ where: { email, deletedAt: null } });
  const ok = user?.passwordHash ? await verifyPassword(password, user.passwordHash) : (await burnPasswordCheck(password), false);
  if (!user || !ok || !user.active) return { ok: false, error: "That email and password don’t match. Check them and try again." };
  if (!user.emailVerifiedAt)
    return { ok: false, unverified: true, error: "Please confirm your email address first. Check your inbox, or send a new link." };

  await createSession(user, { remember });
  await writeAudit({ clinicId: user.clinicId, userId: user.id, role: user.role }, "LOGIN", "User", user.id, null, { via: "password" });
  await reset(`pw-email:${sha(email)}`);
  redirect(homePath[user.role]);
}

// ── Sign up: a new clinic, with this person as its doctor ───────────────────
export async function signUp(input: unknown): Promise<FormState> {
  if (!loginMethods().email) return { ok: false, error: EMAIL_OFF };
  const v = signUpSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  const d = v.data;
  const problems = passwordProblems(d.password, [d.name, d.email, d.mobile]);
  if (problems.length) return { ok: false, fieldErrors: { password: problems[0] } };
  if (!(await hit(`signup-ip:${await ipKey()}`, 5, 3600)) || !(await hit(`signup-email:${sha(d.email)}`, 3, 3600))) return { ok: false, error: LIMITED };

  const done: FormState = { ok: true, message: "Check your inbox: we’ve sent a link to confirm your email address." };
  const base = appUrl();
  const existing = await basePrisma.user.findFirst({
    where: { deletedAt: null, OR: [{ email: d.email }, { mobile: d.mobile }] },
    select: { id: true, email: true, name: true, emailVerifiedAt: true, passwordHash: true },
  });
  if (existing) {
    if (existing.email === d.email && !existing.emailVerifiedAt && existing.passwordHash) {
      // Signed up before but never confirmed: send a fresh confirmation link.
      const token = await issueToken(existing.id, "VERIFY_EMAIL");
      await send("verify", verifyEmailMessage(d.email, existing.name, `${base}/verify-email?token=${token}`));
    } else {
      await send("already-registered", alreadyRegisteredMessage(d.email, `${base}/login`, `${base}/forgot-password`));
    }
    return done; // identical answer either way
  }

  const passwordHash = await hashPassword(d.password);
  let userId: string;
  try {
    userId = await basePrisma.$transaction(async (tx) => {
      const clinic = await tx.clinic.create({
        data: {
          name: d.clinicName,
          address: "",
          letterhead: { headerLines: [d.clinicName], footer: "", accentHex: "#0F766E", showSignature: true },
          settings: { tokenPrefix: "", defaultFollowUpDays: 14 },
        },
      });
      const user = await tx.user.create({
        data: { clinicId: clinic.id, name: d.name, email: d.email, mobile: d.mobile, role: "DOCTOR", passwordHash },
      });
      await tx.auditLog.create({ data: { clinicId: clinic.id, actorId: user.id, action: "CREATE", entity: "Clinic", entityId: clinic.id, diff: { via: "sign-up" } } });
      await tx.auditLog.create({ data: { clinicId: clinic.id, actorId: user.id, action: "CREATE", entity: "User", entityId: user.id, diff: { via: "sign-up", role: "DOCTOR" } } });
      return user.id;
    });
  } catch (e) {
    // Lost a race with another sign-up for the same email/mobile: same answer as above.
    if ((e as { code?: string }).code === "P2002") return done;
    throw e;
  }
  const token = await issueToken(userId, "VERIFY_EMAIL");
  await send("verify", verifyEmailMessage(d.email, d.name, `${base}/verify-email?token=${token}`));
  return done;
}

// ── Email verification ──────────────────────────────────────────────────────
export async function resendVerification(input: unknown): Promise<FormState> {
  if (!loginMethods().email) return { ok: false, error: EMAIL_OFF };
  const v = emailSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  const email = v.data.email;
  if (!(await hit(`verify-email:${sha(email)}`, 3, 3600)) || !(await hit(`verify-ip:${await ipKey()}`, 20, 3600))) return { ok: false, error: LIMITED };
  const user = await basePrisma.user.findFirst({ where: { email, deletedAt: null, active: true, emailVerifiedAt: null } });
  if (user) {
    const token = await issueToken(user.id, "VERIFY_EMAIL");
    await send("verify", verifyEmailMessage(email, user.name, `${appUrl()}/verify-email?token=${token}`));
  }
  return { ok: true, message: "If that address needs confirming, a new link is on its way." };
}

/** Called by the button on /verify-email (never on page load, so link scanners in mail apps can't use it up). */
export async function confirmEmail(token: string): Promise<FormState> {
  const result = await basePrisma.$transaction(async (tx) => {
    const t = await consumeToken(tx, String(token), "VERIFY_EMAIL");
    if (t.state !== "valid") return t;
    const user = await tx.user.update({ where: { id: t.userId }, data: { emailVerifiedAt: new Date() } });
    await tx.auditLog.create({ data: { clinicId: user.clinicId, actorId: user.id, action: "UPDATE", entity: "User", entityId: user.id, diff: { field: "emailVerifiedAt" } } });
    return t;
  });
  if (result.state !== "valid") return { ok: false, error: linkProblem(result.state, "confirmation") };
  redirect("/login?verified=1");
}

// ── Forgot / reset password ─────────────────────────────────────────────────
export async function requestPasswordReset(input: unknown): Promise<FormState> {
  if (!loginMethods().email) return { ok: false, error: EMAIL_OFF };
  const v = emailSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  const email = v.data.email;
  if (!(await hit(`reset-email:${sha(email)}`, 3, 3600)) || !(await hit(`reset-ip:${await ipKey()}`, 20, 3600))) return { ok: false, error: LIMITED };
  // Staff added by a doctor (no password yet) use this same link to set their first password.
  const user = await basePrisma.user.findFirst({ where: { email, deletedAt: null, active: true } });
  if (user) {
    const token = await issueToken(user.id, "RESET_PASSWORD");
    await send("reset", resetPasswordMessage(email, user.name, `${appUrl()}/reset-password?token=${token}`));
  }
  return { ok: true, message: "If an account uses that email, we’ve sent a link to reset the password. It expires in 30 minutes." };
}

export async function resetPassword(input: unknown): Promise<FormState> {
  const v = resetSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  if (!(await hit(`reset-submit-ip:${await ipKey()}`, 20, 3600))) return { ok: false, error: LIMITED };
  const check = await checkToken(v.data.token, "RESET_PASSWORD");
  if (check.state !== "valid") return { ok: false, error: linkProblem(check.state, "reset") };
  const owner = await basePrisma.user.findUniqueOrThrow({ where: { id: check.userId }, select: { name: true, email: true, mobile: true } });
  const problems = passwordProblems(v.data.password, [owner.name, owner.email ?? "", owner.mobile]);
  if (problems.length) return { ok: false, fieldErrors: { password: problems[0] } };

  const passwordHash = await hashPassword(v.data.password);
  const result = await basePrisma.$transaction(async (tx) => {
    const t = await consumeToken(tx, v.data.token, "RESET_PASSWORD");
    if (t.state !== "valid") return t;
    // Opening the emailed link proves the address, and bumping the session version signs out every device.
    const before = await tx.user.findUniqueOrThrow({ where: { id: t.userId }, select: { emailVerifiedAt: true } });
    const user = await tx.user.update({
      where: { id: t.userId },
      data: { passwordHash, sessionVersion: { increment: 1 }, emailVerifiedAt: before.emailVerifiedAt ?? new Date() },
    });
    await tx.authToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
    await tx.auditLog.create({ data: { clinicId: user.clinicId, actorId: user.id, action: "UPDATE", entity: "User", entityId: user.id, diff: { field: "password", via: "reset-link" } } });
    return t;
  });
  if (result.state !== "valid") return { ok: false, error: linkProblem(result.state, "reset") };
  await destroySession();
  redirect("/login?reset=1");
}

function linkProblem(state: "invalid" | "expired" | "used", kind: "reset" | "confirmation") {
  const again = kind === "reset" ? "Ask for a new reset link." : "Send a new confirmation link from the sign-in page.";
  if (state === "expired") return `This ${kind} link has expired. ${again}`;
  if (state === "used") return `This ${kind} link has already been used. ${kind === "reset" ? "Sign in with your new password, or ask for a new link." : "You can sign in now."}`;
  return `This ${kind} link isn’t valid. Check you used the whole link from the email. ${again}`;
}
