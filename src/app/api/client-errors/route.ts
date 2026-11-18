import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { reportError } from "@/lib/observability";
import { hit } from "@/lib/rate-limit";

const schema = z.object({ message: z.string().max(300), path: z.string().max(200) });

/** Browser error reports (from instrumentation-client.ts). Public but tiny, scrubbed and rate-limited per IP. */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > 2048) return new NextResponse(null, { status: 413 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!(await hit(`client-error:${createHash("sha256").update(ip).digest("hex")}`, 30, 600))) return new NextResponse(null, { status: 429 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const v = schema.safeParse(body);
  if (!v.success) return new NextResponse(null, { status: 400 });
  await reportError({ source: "client", message: v.data.message, path: v.data.path });
  return new NextResponse(null, { status: 204 });
}
