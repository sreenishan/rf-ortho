import { NextResponse, type NextRequest } from "next/server";
import { storage, verifySignature } from "@/adapters/storage";
import { getCurrentUser } from "@/lib/auth/session";

/** Serves stored files only with a valid, unexpired signature AND a signed-in user of the owning clinic. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  const key = parts.map(decodeURIComponent).join("/");
  const exp = Number(req.nextUrl.searchParams.get("exp"));
  const sig = req.nextUrl.searchParams.get("sig") ?? "";
  if (!exp || !verifySignature(key, exp, sig)) return new NextResponse("Link expired", { status: 403 });

  const user = await getCurrentUser();
  if (!user || !key.startsWith(`${user.clinicId}/`)) return new NextResponse("Forbidden", { status: 403 });

  const file = await storage.get(key);
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(file.body), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, max-age=1800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
