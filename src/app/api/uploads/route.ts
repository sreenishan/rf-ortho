import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { uploadKind, UploadError } from "@/features/imaging/direct-upload";
import { MAX_UPLOAD_BYTES, processUpload, signReceipt } from "@/features/imaging/processing";

/** Form upload (local disk, or small-file fallback). One file per request so phones get real progress and a failed file doesn't sink the batch. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) return NextResponse.json({ error: "File is larger than 15 MB" }, { status: 413 });

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
    const kind = uploadKind(form.get("kind"), user);
    const stored = await processUpload(user.clinicId, Buffer.from(await file.arrayBuffer()), file.name, kind);
    return NextResponse.json({ file: stored, receipt: signReceipt(user.clinicId, stored) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: e instanceof UploadError ? e.status : 400 });
  }
}
