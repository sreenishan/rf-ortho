import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { basePrisma } from "@/lib/db";
import type { Role } from "@/generated/prisma/client";
import type { Ctx } from "@/lib/scoped-db";

export const SESSION_COOKIE = "rfo_session";
const TTL_SECONDS = 60 * 60 * 12; // one OPD day
const REMEMBER_SECONDS = 60 * 60 * 24 * 30; // "Remember me" on a personal device

const key = () => new TextEncoder().encode(process.env.SESSION_SECRET!);

// sv = the user's session version when signed in. A password reset bumps it, which signs out every device.
type Claims = { sub: string; cid: string; role: Role; sv: number };

export async function createSession(
  user: { id: string; clinicId: string; role: Role; sessionVersion?: number },
  opts: { remember?: boolean } = {},
) {
  const ttl = opts.remember ? REMEMBER_SECONDS : TTL_SECONDS;
  const token = await new SignJWT({ cid: user.clinicId, role: user.role, sv: user.sessionVersion ?? 0 })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(key());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Without "Remember me" the cookie ends with the browser session (and the token itself after 12 hours).
    ...(opts.remember ? { maxAge: ttl } : {}),
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

async function readClaims(): Promise<Claims | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return { sub: payload.sub as string, cid: payload.cid as string, role: payload.role as Role, sv: typeof payload.sv === "number" ? payload.sv : 0 };
  } catch {
    return null;
  }
}

/** Current user (re-checked against the DB once per request). */
export const getCurrentUser = cache(async () => {
  const claims = await readClaims();
  if (!claims) return null;
  const user = await basePrisma.user.findFirst({
    // Only approved accounts: suspending or rejecting a doctor ends their open sessions on the next request.
    where: { id: claims.sub, clinicId: claims.cid, active: true, deletedAt: null, sessionVersion: claims.sv, accountStatus: "APPROVED" },
    select: { id: true, name: true, role: true, clinicId: true, mobile: true, qualifications: true, preferences: true,
      clinic: { select: { id: true, name: true, settings: true } } },
  });
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** Require a signed-in user (optionally with one of `roles`). Returns user + scoped ctx. */
export async function requireUser(roles?: Role[]): Promise<{ user: CurrentUser; ctx: Ctx }> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/today?denied=1");
  const h = await headers();
  const ctx: Ctx = {
    clinicId: user.clinicId,
    userId: user.id,
    role: user.role,
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    ua: h.get("user-agent"),
  };
  return { user, ctx };
}

/** For server actions: throws instead of redirecting. */
export async function requireActionUser(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  if (roles && !roles.includes(user.role)) throw new Error("You don't have access to this action");
  const h = await headers();
  const ctx: Ctx = {
    clinicId: user.clinicId,
    userId: user.id,
    role: user.role,
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    ua: h.get("user-agent"),
  };
  return { user, ctx };
}
