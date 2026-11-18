// Shared helpers for scripts/backup.mjs and scripts/restore.mjs.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export function loadEnv() {
  try {
    process.loadEnvFile(".env");
  } catch {
    // Env may come from the host.
  }
}

/** BACKUP_KEY: 32 random bytes, base64. Optional; without it backups are gzip only. */
export function backupKey() {
  const raw = process.env.BACKUP_KEY;
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("BACKUP_KEY must be 32 bytes, base64-encoded");
  return key;
}

// File layout when encrypted: "RFOB1" | 12-byte IV | ciphertext | 16-byte GCM tag
const MAGIC = Buffer.from("RFOB1");

export function encrypt(buf, key) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([MAGIC, iv, body, c.getAuthTag()]);
}

export function decrypt(buf, key) {
  if (!buf.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Not an encrypted RF Ortho backup");
  const iv = buf.subarray(MAGIC.length, MAGIC.length + 12);
  const tag = buf.subarray(buf.length - 16);
  const d = createDecipheriv("aes-256-gcm", key, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(buf.subarray(MAGIC.length + 12, buf.length - 16)), d.final()]);
}

export const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

/** Log a connection string without its password. */
export const redactUrl = (u) => u.replace(/\/\/([^:@/]+):[^@/]*@/, "//$1:***@");
