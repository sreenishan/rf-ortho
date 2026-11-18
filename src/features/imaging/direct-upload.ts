import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { CurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/rbac";
import type { UploadKind } from "./processing";

/**
 * Direct (browser → storage) uploads. The server hands out a one-off key under `<clinic>/incoming/` plus a short-lived
 * token binding that key to this user, clinic and kind; `complete` only processes a key whose token checks out.
 * Content is still sniffed by processUpload (magic bytes), so the declared type is a hint, not trust.
 */
export const DIRECT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
const TTL = 10 * 60;

export function uploadKind(raw: unknown, user: CurrentUser): UploadKind {
  if (!can.manageSurgeryCase(user.role)) throw new UploadError("Not allowed", 403);
  const kind: UploadKind = raw === "implants" ? "implants" : raw === "branding" ? "branding" : "imaging";
  if (kind === "branding" && user.role !== "DOCTOR") throw new UploadError("Only doctors can change branding", 403);
  return kind;
}

export class UploadError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const sig = (payload: string) => createHmac("sha256", process.env.SESSION_SECRET!).update(`direct-upload:${payload}`).digest("base64url");

export function newIncoming(user: CurrentUser, kind: UploadKind) {
  const key = `${user.clinicId}/incoming/${Date.now().toString(36)}-${randomBytes(9).toString("hex")}`;
  const exp = Math.floor(Date.now() / 1000) + TTL;
  return { key, token: `${exp}.${sig(`${user.clinicId}|${user.id}|${kind}|${key}|${exp}`)}`, ttl: TTL };
}

export function checkIncoming(user: CurrentUser, kind: UploadKind, key: string, token: string) {
  const [expStr, given] = String(token).split(".");
  const exp = Number(expStr);
  // 60 s grace: a slow phone upload may finish just after the link expires.
  if (!exp || !given || exp + 60 < Date.now() / 1000) throw new UploadError("Upload link expired. Try again.");
  if (!key.startsWith(`${user.clinicId}/incoming/`)) throw new UploadError("Invalid upload");
  const want = Buffer.from(sig(`${user.clinicId}|${user.id}|${kind}|${key}|${exp}`));
  const got = Buffer.from(given);
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw new UploadError("Invalid upload");
}
