import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { storage } from "@/adapters/storage";
import { MAX_UPLOAD_BYTES } from "@/features/imaging/processing";
import { DIRECT_TYPES, newIncoming, uploadKind, UploadError } from "@/features/imaging/direct-upload";

const schema = z.object({
  kind: z.string().max(20),
  type: z.string().max(60),
  size: z.number().int().positive(),
});

/**
 * Step 1 of an upload. With S3 storage: a presigned PUT link straight to storage (bypasses the 4.5 MB serverless body
 * limit). With local disk: { mode: "form" }, i.e. post the file to /api/uploads as before.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  try {
    const v = schema.parse(await req.json());
    const kind = uploadKind(v.kind, user);
    if (v.size > MAX_UPLOAD_BYTES) throw new UploadError("File is larger than 15 MB", 413);
    if (!storage.presignUpload) return NextResponse.json({ mode: "form" });
    const type = DIRECT_TYPES.includes(v.type) ? v.type : "application/octet-stream";
    const { key, token, ttl } = newIncoming(user, kind);
    const url = await storage.presignUpload(key, type, v.size, ttl);
    return NextResponse.json({ mode: "direct", url, key, token, contentType: type }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const status = e instanceof UploadError ? e.status : 400;
    return NextResponse.json({ error: e instanceof Error && !(e instanceof z.ZodError) ? e.message : "Invalid upload request" }, { status });
  }
}
