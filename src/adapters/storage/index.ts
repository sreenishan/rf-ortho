import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * S3-compatible storage. Dev uses local disk; prod swaps in S3 (Mumbai, SSE) with the same interface.
 * Keys are opaque (no patient names) and files are only served through short-lived signed URLs.
 */
export interface StorageAdapter {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: Buffer; contentType: string } | null>;
  delete(key: string): Promise<void>;
  signedUrl(key: string, ttlSeconds?: number): string;
  /**
   * Browser → storage upload link for exactly this key, type and size (S3 only). Lets big files bypass the app server
   * (Vercel caps request bodies at 4.5 MB). Undefined for local disk, where uploads go through /api/uploads.
   */
  presignUpload?(key: string, contentType: string, bytes: number, ttlSeconds?: number): Promise<string>;
}

const secret = () => process.env.SESSION_SECRET!;

export function newKey(clinicId: string, kind: string, ext: string) {
  return `${clinicId}/${kind}/${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
}

function sign(key: string, exp: number) {
  return createHmac("sha256", secret()).update(`${key}:${exp}`).digest("base64url");
}

export function verifySignature(key: string, exp: number, sig: string) {
  if (Date.now() / 1000 > exp) return false;
  const expected = Buffer.from(sign(key, exp));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf", heic: "image/heic",
};

class LocalDiskStorage implements StorageAdapter {
  constructor(private root: string) {}
  private resolve(key: string) {
    const p = path.resolve(this.root, key);
    if (!p.startsWith(path.resolve(this.root))) throw new Error("Invalid key");
    return p;
  }
  async put(key: string, body: Buffer) {
    const p = this.resolve(key);
    await mkdir(path.dirname(p), { recursive: true });
    await writeFile(p, body);
  }
  async get(key: string) {
    try {
      const body = await readFile(this.resolve(key));
      const ext = key.split(".").pop()?.toLowerCase() ?? "";
      return { body, contentType: MIME_BY_EXT[ext] ?? "application/octet-stream" };
    } catch {
      return null;
    }
  }
  async delete(key: string) {
    await rm(this.resolve(key), { force: true });
  }
  signedUrl(key: string, ttlSeconds = 60 * 30) {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    return `/api/files/${key}?exp=${exp}&sig=${sign(key, exp)}`;
  }
}

/** Minimal surface of `S3Client` we use, so tests can pass a fake. */
export type S3Like = { send(command: unknown): Promise<unknown> };

/**
 * S3-compatible object storage (AWS S3 ap-south-1, or any S3 API: MinIO, R2, Wasabi with an endpoint).
 * Objects are private and encrypted at rest (SSE-S3 by default, SSE-KMS with S3_KMS_KEY_ID). The browser never gets
 * a bucket URL: files still go through /api/files, which checks the session and clinic before streaming.
 */
export class S3Storage implements StorageAdapter {
  constructor(
    private client: S3Like,
    private bucket: string,
    private opts: { prefix?: string; sse?: "AES256" | "aws:kms" | "none"; kmsKeyId?: string; presignClient?: () => Promise<unknown> } = {},
  ) {}
  private k(key: string) {
    if (key.includes("..") || key.startsWith("/")) throw new Error("Invalid key");
    return `${this.opts.prefix ?? ""}${key}`;
  }
  async put(key: string, body: Buffer, contentType: string) {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const sse = this.opts.sse ?? (this.opts.kmsKeyId ? "aws:kms" : "AES256");
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: this.k(key),
        Body: body,
        ContentType: contentType,
        CacheControl: "private, no-store",
        ...(sse === "none" ? {} : { ServerSideEncryption: sse }),
        ...(sse === "aws:kms" && this.opts.kmsKeyId ? { SSEKMSKeyId: this.opts.kmsKeyId } : {}),
      }),
    );
  }
  async get(key: string) {
    const { GetObjectCommand, NoSuchKey } = await import("@aws-sdk/client-s3");
    try {
      const res = (await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: this.k(key) }))) as {
        Body?: { transformToByteArray(): Promise<Uint8Array> };
        ContentType?: string;
      };
      if (!res.Body) return null;
      const ext = key.split(".").pop()?.toLowerCase() ?? "";
      return { body: Buffer.from(await res.Body.transformToByteArray()), contentType: res.ContentType ?? MIME_BY_EXT[ext] ?? "application/octet-stream" };
    } catch (e) {
      if (e instanceof NoSuchKey || (e as { name?: string })?.name === "NoSuchKey") return null;
      throw e;
    }
  }
  async delete(key: string) {
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: this.k(key) }));
  }
  signedUrl(key: string, ttlSeconds = 60 * 30) {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    return `/api/files/${key}?exp=${exp}&sig=${sign(key, exp)}`;
  }
  async presignUpload(key: string, contentType: string, bytes: number, ttlSeconds = 600) {
    if (!this.opts.presignClient) throw new Error("Direct uploads are not configured");
    const [{ PutObjectCommand }, { getSignedUrl }, client] = await Promise.all([
      import("@aws-sdk/client-s3"),
      import("@aws-sdk/s3-request-presigner"),
      this.opts.presignClient(),
    ]);
    // Type and exact length are signed: the browser can't upload anything else to this key.
    const cmd = new PutObjectCommand({ Bucket: this.bucket, Key: this.k(key), ContentType: contentType, ContentLength: bytes });
    return getSignedUrl(client as import("@aws-sdk/client-s3").S3Client, cmd, { expiresIn: ttlSeconds, signableHeaders: new Set(["content-type", "content-length"]) });
  }
}

export { directUploadOrigin } from "@/lib/storage-origin";

/**
 * S3 client settings shared by the app (and mirrored in scripts/backup.mjs).
 * Checksums only "when required": recent AWS SDKs otherwise put an empty-body CRC32 into presigned upload links, so
 * every browser upload would be rejected, and several S3-compatible stores (Supabase among them) reject the new
 * checksum headers anyway.
 */
export function s3ClientOptions(env: Record<string, string | undefined> = process.env) {
  return {
    region: env.S3_REGION ?? "ap-south-1",
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
    requestChecksumCalculation: "WHEN_REQUIRED" as const,
    responseChecksumValidation: "WHEN_REQUIRED" as const,
  };
}

function createStorage(): StorageAdapter {
  if (process.env.STORAGE_DRIVER !== "s3") return new LocalDiskStorage(process.env.STORAGE_DIR ?? "./storage");
  const bucket = process.env.S3_BUCKET;
  if (!bucket) throw new Error("STORAGE_DRIVER=s3 needs S3_BUCKET");
  // The SDK loads on first use, keeping it out of the dev path. Credentials come from the default AWS chain
  // (env vars, instance/task role, profile) — never from app config.
  let real: import("@aws-sdk/client-s3").S3Client | null = null;
  const getReal = async () => {
    if (!real) {
      const { S3Client } = await import("@aws-sdk/client-s3");
      real = new S3Client(s3ClientOptions());
    }
    return real;
  };
  const client: S3Like = {
    async send(command) {
      const c = await getReal();
      return c.send(command as Parameters<typeof c.send>[0]);
    },
  };
  return new S3Storage(client, bucket, {
    prefix: process.env.S3_PREFIX,
    sse: (process.env.S3_SSE as "AES256" | "aws:kms" | "none" | undefined) ?? undefined,
    kmsKeyId: process.env.S3_KMS_KEY_ID,
    presignClient: getReal,
  });
}

export const storage: StorageAdapter = createStorage();
