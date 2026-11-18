import { describe, expect, it } from "vitest";
import { GetObjectCommand, NoSuchKey, PutObjectCommand } from "@aws-sdk/client-s3";
import { S3Storage, verifySignature, newKey } from "@/adapters/storage";

/** In-memory stand-in for S3Client.send — records the commands and serves stored bytes back. */
function fakeS3() {
  const objects = new Map<string, { body: Uint8Array; type?: string }>();
  const sent: unknown[] = [];
  return {
    sent,
    objects,
    async send(cmd: unknown) {
      sent.push(cmd);
      if (cmd instanceof PutObjectCommand) {
        objects.set(cmd.input.Key!, { body: cmd.input.Body as Uint8Array, type: cmd.input.ContentType });
        return {};
      }
      if (cmd instanceof GetObjectCommand) {
        const o = objects.get(cmd.input.Key!);
        if (!o) throw new NoSuchKey({ message: "missing", $metadata: {} });
        return { Body: { transformToByteArray: async () => o.body }, ContentType: o.type };
      }
      throw new Error("unexpected command");
    },
  };
}

describe("S3Storage", () => {
  it("round-trips an object under the prefix with SSE-S3 by default", async () => {
    const s3 = fakeS3();
    const store = new S3Storage(s3, "rfo-ap-south-1", { prefix: "prod/" });
    await store.put("cli1/imaging/a.jpg", Buffer.from("xray"), "image/jpeg");
    const put = s3.sent[0] as PutObjectCommand;
    expect(put.input).toMatchObject({ Bucket: "rfo-ap-south-1", Key: "prod/cli1/imaging/a.jpg", ServerSideEncryption: "AES256", CacheControl: "private, no-store" });
    const got = await store.get("cli1/imaging/a.jpg");
    expect(got?.body.toString()).toBe("xray");
    expect(got?.contentType).toBe("image/jpeg");
  });

  it("uses SSE-KMS when a key id is given", async () => {
    const s3 = fakeS3();
    await new S3Storage(s3, "b", { kmsKeyId: "arn:aws:kms:ap-south-1:1:key/x" }).put("k.pdf", Buffer.from("x"), "application/pdf");
    expect((s3.sent[0] as PutObjectCommand).input).toMatchObject({ ServerSideEncryption: "aws:kms", SSEKMSKeyId: "arn:aws:kms:ap-south-1:1:key/x" });
  });

  it("returns null for missing objects and rejects path tricks", async () => {
    const store = new S3Storage(fakeS3(), "b");
    expect(await store.get("nope.jpg")).toBeNull();
    await expect(store.put("../other-clinic/x.jpg", Buffer.from("x"), "image/jpeg")).rejects.toThrow(/Invalid key/);
  });

  it("serves files only through app-signed /api/files URLs", () => {
    const store = new S3Storage(fakeS3(), "b");
    const key = newKey("cli1", "imaging", "jpg");
    const url = new URL(store.signedUrl(key, 60), "http://x");
    expect(url.pathname).toBe(`/api/files/${key}`);
    const exp = Number(url.searchParams.get("exp"));
    expect(verifySignature(key, exp, url.searchParams.get("sig")!)).toBe(true);
    expect(verifySignature(`${key}x`, exp, url.searchParams.get("sig")!)).toBe(false);
    expect(verifySignature(key, Math.floor(Date.now() / 1000) - 1, url.searchParams.get("sig")!)).toBe(false);
  });
});
