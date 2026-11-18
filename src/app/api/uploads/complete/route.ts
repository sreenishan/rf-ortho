import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { storage } from "@/adapters/storage";
import { MAX_UPLOAD_BYTES, processUpload, signReceipt } from "@/features/imaging/processing";
import { checkIncoming, uploadKind, UploadError } from "@/features/imaging/direct-upload";

const schema = z.object({ kind: z.string().max(20), key: z.string().max(200), token: z.string().max(200), name: z.string().max(200) });

/**
 * Step 2 of a direct upload: fetch what the browser put in storage, process it exactly like a form upload (type sniffing,
 * EXIF/GPS stripping, resize, thumbnail), then delete the raw original.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  let key: string | null = null;
  try {
    const v = schema.parse(await req.json());
    const kind = uploadKind(v.kind, user);
    checkIncoming(user, kind, v.key, v.token);
    key = v.key;
    const obj = await storage.get(v.key);
    if (!obj) throw new UploadError("The upload didn’t arrive. Try again.");
    if (obj.body.length > MAX_UPLOAD_BYTES) throw new UploadError("File is larger than 15 MB", 413);
    const stored = await processUpload(user.clinicId, obj.body, v.name, kind);
    return NextResponse.json({ file: stored, receipt: signReceipt(user.clinicId, stored) });
  } catch (e) {
    const status = e instanceof UploadError ? e.status : 400;
    return NextResponse.json({ error: e instanceof Error && !(e instanceof z.ZodError) ? e.message : "Upload failed" }, { status });
  } finally {
    // The raw original (with its EXIF/GPS) never stays in storage.
    if (key) await storage.delete(key).catch(() => {});
  }
}
