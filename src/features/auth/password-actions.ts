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
import { adminReviewMessage, alreadyRegisteredMessage, resetPasswordMessage, verifyEmailMessage } from "./emails";
import { doctorSignUpSchema, forgotSchema, resetSchema, signInSchema, usernameOnlySchema } from "./password-schema";

/**
 * Username + password sign-in, Orthopaedic doctor registration (new clinic, Pending Verification → Pending Approval →
 * approved by a platform admin), email verification and password reset. Built on the app's own sessions
 * (src/lib/auth/session.ts), not a second auth system. Only APPROVED accounts get a session.
 *
 * Answers never reveal whether an account exists: "forgot password" and "resend confirmation" always give the same
 * reply, and a wrong username and a wrong password get the same message after the same amount of work. (A taken
 * username at registration is the one exception: a unique name can't be chosen any other way.)
 */
export type FormState = {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  status?: "PENDING_VERIFICATION" | "PENDING_APPROVAL" | "REJECTED" | "SUSPENDED";
  message?: string;
};

const PASSWORD_OFF = "Password sign-in isn’t available here yet. Use a mobile code.";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
const ipKey = async () => sha(await clientIp());
const LIMITED = "Too many attempts. Please wait a few minutes and try again.";
const WRONG = "That username and password don’t match. Check them and try again.";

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
  if (!loginMethods().email) return { ok: false, error: PASSWORD_OFF };
  const v = signInSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  const { username, password, remember } = v.data;
  if (!(await hit(`pw-user:${sha(username)}`, 10, 900)) || !(await hit(`pw-ip:${await ipKey()}`, 50, 900))) return { ok: false, error: LIMITED };

  const user = await basePrisma.user.findFirst({ where: { username, deletedAt: null } });
  const ok = user?.passwordHash ? await verifyPassword(password, user.passwordHash) : (await burnPasswordCheck(password), false);
  if (!user || !ok || !user.active) return { ok: false, error: WRONG };

  // The password was right, so it's safe to say why the account can't sign in yet.
  const reason = user.statusReason ? ` Reason: ${user.statusReason}` : "";
  switch (user.accountStatus) {
    case "PENDING_VERIFICATION":
      return { ok: false, status: user.accountStatus, error: "Please confirm your email address first. Check your inbox, or send a new link." };
    case "PENDING_APPROVAL":
      return { ok: false, status: user.accountStatus, error: "Your registration is being reviewed. We’ll email you as soon as your account is approved." };
    case "REJECTED":
      return { ok: false, status: user.accountStatus, error: `Your registration wasn’t approved.${reason} Please contact support.` };
    case "SUSPENDED":
      return { ok: false, status: user.accountStatus, error: `This account is suspended.${reason} Please contact support.` };
  }

  await createSession(user, { remember });
  await writeAudit({ clinicId: user.clinicId, userId: user.id, role: user.role }, "LOGIN", "User", user.id, null, { via: "password" });
  await reset(`pw-user:${sha(username)}`);
  redirect(homePath[user.role]);
}

// ── Orthopaedic doctor registration ─────────────────────────────────────────
export async function registerDoctor(input: unknown): Promise<FormState> {
  if (!loginMethods().email) return { ok: false, error: "Registration isn’t available here yet." };
  const v = doctorSignUpSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  const d = v.data;
  const problems = passwordProblems(d.password, [d.name, d.username, d.email, d.mobile]);
  if (problems.length) return { ok: false, fieldErrors: { password: problems[0] } };
  if (!(await hit(`signup-ip:${await ipKey()}`, 5, 3600)) || !(await hit(`signup-email:${sha(d.email)}`, 3, 3600))) return { ok: false, error: LIMITED };

  const done: FormState = { ok: true, message: "Registration received. Check your inbox to confirm your email address." };
  const taken = { ok: false, fieldErrors: { username: "That username is already taken. Please choose another." } } satisfies FormState;
  if (await basePrisma.user.findFirst({ where: { username: d.username, deletedAt: null }, select: { id: true } })) return taken;

  const base = appUrl();
  const existing = await basePrisma.user.findFirst({
    where: { deletedAt: null, OR: [{ email: d.email }, { mobile: d.mobile }] },
    select: { id: true },
  });
  if (existing) {
    // Email or mobile already belongs to an account: tell whoever owns this inbox, and answer exactly as for success.
    await send("already-registered", alreadyRegisteredMessage(d.email, `${base}/login`, `${base}/forgot-password`));
    return done;
  }

  const passwordHash = await hashPassword(d.password);
  let userId: string;
  try {
    userId = await basePrisma.$transaction(async (tx) => {
      const clinic = await tx.clinic.create({
        data: {
          name: d.clinicName,
          address: d.city,
          city: d.city,
          letterhead: { headerLines: [d.clinicName], footer: "", accentHex: "#0F766E", showSignature: true },
          settings: { tokenPrefix: "", defaultFollowUpDays: 14 },
        },
      });
      const user = await tx.user.create({
        data: {
          clinicId: clinic.id,
          name: d.name,
          username: d.username,
          email: d.email,
          mobile: d.mobile,
          role: "DOCTOR", // the only role a self-registered account can have; never taken from the form
          accountStatus: "PENDING_VERIFICATION",
          passwordHash,
          registrationNo: d.registrationNo,
          medicalCouncil: d.medicalCouncil,
          qualifications: d.qualifications.join(", "),
          specialization: d.specialization,
          experienceYears: d.experienceYears,
        },
      });
      const ip = await clientIp();
      await tx.auditLog.create({ data: { clinicId: clinic.id, actorId: user.id, action: "CREATE", entity: "Clinic", entityId: clinic.id, diff: { via: "doctor-registration" }, ip } });
      await tx.auditLog.create({ data: { clinicId: clinic.id, actorId: user.id, action: "CREATE", entity: "User", entityId: user.id, diff: { via: "doctor-registration", role: "DOCTOR", status: "PENDING_VERIFICATION" }, ip } });
      return user.id;
    });
  } catch (e) {
    // Lost a race for the same username / email / mobile.
    if ((e as { code?: string }).code === "P2002") {
      return (await basePrisma.user.findFirst({ where: { username: d.username }, select: { id: true } })) ? taken : done;
    }
    throw e;
  }
  const token = await issueToken(userId, "VERIFY_EMAIL");
  await send("verify", verifyEmailMessage(d.email, d.name, `${base}/verify-email?token=${token}`));
  return done;
}

// ── Email verification ──────────────────────────────────────────────────────
export async function resendVerification(input: unknown): Promise<FormState> {
  if (!loginMethods().email) return { ok: false, error: PASSWORD_OFF };
  const v = usernameOnlySchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  const { username } = v.data;
  if (!(await hit(`verify-user:${sha(username)}`, 3, 3600)) || !(await hit(`verify-ip:${await ipKey()}`, 20, 3600))) return { ok: false, error: LIMITED };
  const user = await basePrisma.user.findFirst({ where: { username, deletedAt: null, active: true, accountStatus: "PENDING_VERIFICATION" } });
  if (user?.email) {
    const token = await issueToken(user.id, "VERIFY_EMAIL");
    await send("verify", verifyEmailMessage(user.email, user.name, `${appUrl()}/verify-email?token=${token}`));
  }
  return { ok: true, message: "If that account needs confirming, a new link is on its way to its registered email." };
}

/** Called by the button on /verify-email (never on page load, so link scanners in mail apps can't use it up). */
export async function confirmEmail(token: string): Promise<FormState> {
  const result = await basePrisma.$transaction(async (tx) => {
    const t = await consumeToken(tx, String(token), "VERIFY_EMAIL");
    if (t.state !== "valid") return { ...t, user: null };
    const before = await tx.user.findUniqueOrThrow({ where: { id: t.userId } });
    const next = before.accountStatus === "PENDING_VERIFICATION" ? "PENDING_APPROVAL" : before.accountStatus;
    const user = await tx.user.update({ where: { id: t.userId }, data: { emailVerifiedAt: before.emailVerifiedAt ?? new Date(), accountStatus: next } });
    await tx.auditLog.create({ data: { clinicId: user.clinicId, actorId: user.id, action: "UPDATE", entity: "User", entityId: user.id, diff: { field: "emailVerifiedAt", status: [before.accountStatus, next] } } });
    return { ...t, user: before.accountStatus === "PENDING_VERIFICATION" ? user : null };
  });
  if (result.state !== "valid") return { ok: false, error: linkProblem(result.state, "confirmation") };
  if (result.user) await notifyAdmins(result.user.id);
  redirect("/login?verified=1");
}

/** Tell the platform admins a doctor is waiting (ADMIN_NOTIFY_EMAIL, or every active admin). */
async function notifyAdmins(userId: string) {
  const u = await basePrisma.user.findUnique({ where: { id: userId }, include: { clinic: { select: { city: true } } } });
  if (!u) return;
  const to = process.env.ADMIN_NOTIFY_EMAIL
    ? [process.env.ADMIN_NOTIFY_EMAIL]
    : (await basePrisma.platformAdmin.findMany({ where: { active: true }, select: { email: true } })).map((a) => a.email);
  const url = `${appUrl()}/admin/doctors/${u.id}`;
  for (const addr of to) {
    await send("admin-review", adminReviewMessage(addr, { name: u.name, registrationNo: u.registrationNo ?? "", council: u.medicalCouncil ?? "", city: u.clinic.city ?? "" }, url));
  }
}

// ── Forgot / reset password (username + registered email) ───────────────────
export async function requestPasswordReset(input: unknown): Promise<FormState> {
  if (!loginMethods().email) return { ok: false, error: PASSWORD_OFF };
  const v = forgotSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  const { username, email } = v.data;
  if (!(await hit(`reset-user:${sha(username)}`, 3, 3600)) || !(await hit(`reset-ip:${await ipKey()}`, 20, 3600))) return { ok: false, error: LIMITED };
  // Both must match one account. Staff added by a doctor (no password yet) use this same link to set their first one.
  const user = await basePrisma.user.findFirst({ where: { username, email, deletedAt: null, active: true } });
  if (user && user.accountStatus !== "REJECTED") {
    const token = await issueToken(user.id, "RESET_PASSWORD");
    await send("reset", resetPasswordMessage(email, user.name, `${appUrl()}/reset-password?token=${token}`));
  }
  return { ok: true, message: "If the username and email match an account, we’ve sent a link to reset the password. It expires in 30 minutes." };
}

export async function resetPassword(input: unknown): Promise<FormState> {
  const v = resetSchema.safeParse(input);
  if (!v.success) return { ok: false, fieldErrors: fieldErrors(v.error.issues) };
  if (!(await hit(`reset-submit-ip:${await ipKey()}`, 20, 3600))) return { ok: false, error: LIMITED };
  const check = await checkToken(v.data.token, "RESET_PASSWORD");
  if (check.state !== "valid") return { ok: false, error: linkProblem(check.state, "reset") };
  const owner = await basePrisma.user.findUniqueOrThrow({ where: { id: check.userId }, select: { name: true, email: true, mobile: true, username: true } });
  const problems = passwordProblems(v.data.password, [owner.name, owner.email ?? "", owner.mobile, owner.username ?? ""]);
  if (problems.length) return { ok: false, fieldErrors: { password: problems[0] } };

  const passwordHash = await hashPassword(v.data.password);
  const result = await basePrisma.$transaction(async (tx) => {
    const t = await consumeToken(tx, v.data.token, "RESET_PASSWORD");
    if (t.state !== "valid") return t;
    const before = await tx.user.findUniqueOrThrow({ where: { id: t.userId }, select: { emailVerifiedAt: true, accountStatus: true } });
    // Opening the emailed link proves the address; bumping the session version signs out every device.
    // Account status is never raised past "pending approval" here: only an admin approves.
    const user = await tx.user.update({
      where: { id: t.userId },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        emailVerifiedAt: before.emailVerifiedAt ?? new Date(),
        ...(before.accountStatus === "PENDING_VERIFICATION" ? { accountStatus: "PENDING_APPROVAL" as const } : {}),
      },
    });
    await tx.authToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
    await tx.auditLog.create({ data: { clinicId: user.clinicId, actorId: user.id, action: "UPDATE", entity: "User", entityId: user.id, diff: { field: "password", via: "reset-link" } } });
    return { ...t, nowAwaitingApproval: before.accountStatus === "PENDING_VERIFICATION" };
  });
  if (result.state !== "valid") return { ok: false, error: linkProblem(result.state, "reset") };
  if ("nowAwaitingApproval" in result && result.nowAwaitingApproval) await notifyAdmins(result.userId);
  await destroySession();
  redirect("/login?reset=1");
}

function linkProblem(state: "invalid" | "expired" | "used", kind: "reset" | "confirmation") {
  const again = kind === "reset" ? "Ask for a new reset link." : "Send a new confirmation link from the sign-in page.";
  if (state === "expired") return `This ${kind} link has expired. ${again}`;
  if (state === "used") return `This ${kind} link has already been used. ${kind === "reset" ? "Sign in with your new password, or ask for a new link." : "You can sign in once your account is approved."}`;
  return `This ${kind} link isn’t valid. Check you used the whole link from the email. ${again}`;
}
