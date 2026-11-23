import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { basePrisma } from "@/lib/db";

/**
 * Platform admin sessions: a separate cookie (path /admin only), a separate audience, and a separate table, so a clinic
 * session can never act as an admin and an admin session can't open clinic records.
 */
export const ADMIN_COOKIE = "rfo_admin";
const TTL_SECONDS = 60 * 60 * 8;
const AUDIENCE = "rfo-platform-admin";
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET!);

export async function createAdminSession(admin: { id: string; sessionVersion: number }) {
  const token = await new SignJWT({ sv: admin.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(admin.id)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${TTL_SECONDS}s`)
    .sign(key());
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: TTL_SECONDS,
  });
}

export async function destroyAdminSession() {
  (await cookies()).set(ADMIN_COOKIE, "", { path: "/admin", maxAge: 0 });
}

export const getCurrentAdmin = cache(async () => {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { audience: AUDIENCE });
    return await basePrisma.platformAdmin.findFirst({
      where: { id: payload.sub as string, active: true, sessionVersion: typeof payload.sv === "number" ? payload.sv : -1 },
      select: { id: true, username: true, name: true, email: true },
    });
  } catch {
    return null;
  }
});

/** For admin pages: redirects to the admin sign-in. */
export async function requireAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** For admin server actions: throws instead of redirecting. */
export async function requireAdminAction() {
  const admin = await getCurrentAdmin();
  if (!admin) throw new Error("Your admin session has ended. Sign in again.");
  return admin;
}
