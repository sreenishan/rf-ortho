import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { basePrisma } from "@/lib/db";
import type { AuthTokenKind } from "@/generated/prisma/client";

/** How long each kind of link stays valid. */
export const TOKEN_TTL_MIN: Record<AuthTokenKind, number> = { VERIFY_EMAIL: 24 * 60, RESET_PASSWORD: 30 };

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/**
 * New single-use link token for a user. Any earlier unused token of the same kind is cancelled, so only the newest
 * email works. Returns the raw token (goes into the email only; the database keeps its SHA-256).
 */
export async function issueToken(userId: string, kind: AuthTokenKind): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await basePrisma.$transaction([
    basePrisma.authToken.updateMany({ where: { userId, kind, usedAt: null }, data: { usedAt: now } }),
    basePrisma.authToken.create({
      data: { userId, kind, tokenHash: hash(token), expiresAt: new Date(now.getTime() + TOKEN_TTL_MIN[kind] * 60_000) },
    }),
  ]);
  return token;
}

export type TokenCheck = { state: "valid"; userId: string } | { state: "invalid" | "expired" | "used" };

/** Look a token up without using it (to decide what the reset page shows). */
export async function checkToken(token: string, kind: AuthTokenKind): Promise<TokenCheck> {
  if (!TOKEN_RE.test(token)) return { state: "invalid" };
  const row = await basePrisma.authToken.findUnique({ where: { tokenHash: hash(token) } });
  if (!row || row.kind !== kind) return { state: "invalid" };
  if (row.usedAt) return { state: "used" };
  if (row.expiresAt < new Date()) return { state: "expired" };
  return { state: "valid", userId: row.userId };
}

/**
 * Use a token exactly once. The conditional update means two clicks (or a replayed link) can't both succeed.
 * Runs inside the caller's transaction so the token is only spent if the change it authorises is saved.
 */
export async function consumeToken(
  tx: Pick<typeof basePrisma, "authToken">,
  token: string,
  kind: AuthTokenKind,
): Promise<TokenCheck> {
  const check = await checkToken(token, kind);
  if (check.state !== "valid") return check;
  const claimed = await tx.authToken.updateMany({
    where: { tokenHash: hash(token), kind, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  return claimed.count === 1 ? check : { state: "used" };
}
