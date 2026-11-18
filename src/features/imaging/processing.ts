import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import sharp from "sharp";
import { newKey, storage } from "@/adapters/storage";

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

/** Storage folder per use: X-rays/reports, or implant sticker photos (images only). */
export type UploadKind = "imaging" | "implants" | "branding";

export type StoredFile = {
  key: string;
  thumbKey?: string;
  mime: "image/jpeg" | "image/png" | "application/pdf";
  bytes: number;
  width?: number;
  height?: number;
  pages?: number;
  originalName?: string;
};

/** Identify the file from its bytes, not its name or the browser's claim. */
function sniff(buf: Buffer): "jpeg" | "png" | "webp" | "heic" | "pdf" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") return "pdf";
  const brand = buf.subarray(4, 12).toString("ascii");
  if (/^ftyp(heic|heix|mif1|msf1|hevc)/.test(brand)) return "heic";
  return null;
}

/**
 * Normalise an upload:
 * - images: auto-rotate from EXIF, cap at 3000 px, re-encode as JPEG and **strip all metadata**
 *   (phone photos carry GPS location and device details), plus a 480 px thumbnail
 * - PDFs (lab / radiology reports): stored as-is
 */
export async function processUpload(clinicId: string, buf: Buffer, originalName: string, kindArg: UploadKind = "imaging"): Promise<StoredFile> {
  if (buf.length > MAX_UPLOAD_BYTES) throw new Error("File is larger than 15 MB");
  const folder = kindArg;
  const kind = sniff(buf);
  if (!kind) throw new Error("Unsupported file. Upload a JPEG, PNG, WebP photo or a PDF.");
  const name = originalName.replace(/[^\w.\- ]+/g, "").slice(0, 80);

  if (kind === "pdf" && folder !== "imaging") throw new Error("Upload an image (JPEG or PNG)");
  if (kind === "pdf") {
    const key = newKey(clinicId, folder, "pdf");
    await storage.put(key, buf, "application/pdf");
    const pages = (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length || undefined;
    return { key, mime: "application/pdf", bytes: buf.length, pages, originalName: name };
  }

  let img = sharp(buf, { failOn: "error" });
  try {
    await img.metadata();
  } catch {
    throw new Error(
      kind === "heic"
        ? "This iPhone photo is in HEIC format. Set Camera → Formats → Most Compatible, or share it as JPEG."
        : "The image could not be read. Try exporting it again.",
    );
  }
  img = img.rotate();
  if (folder === "branding") {
    // Logos keep transparency: PNG, max 600 px.
    const out = await img.resize({ width: 600, height: 600, fit: "inside", withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true });
    const key = newKey(clinicId, folder, "png");
    await storage.put(key, out.data, "image/png");
    return { key, mime: "image/png" as const, bytes: out.info.size, width: out.info.width, height: out.info.height, originalName: name };
  }
  const full = await img
    .clone()
    .resize({ width: 3000, height: 3000, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  const thumb = await img.clone().resize({ width: 480, height: 480, fit: "inside" }).jpeg({ quality: 74 }).toBuffer();

  const key = newKey(clinicId, folder, "jpg");
  const thumbKey = key.replace(/\.jpg$/, ".thumb.jpg");
  await storage.put(key, full.data, "image/jpeg");
  await storage.put(thumbKey, thumb, "image/jpeg");
  return { key, thumbKey, mime: "image/jpeg", bytes: full.info.size, width: full.info.width, height: full.info.height, originalName: name };
}

// Upload receipts: the browser uploads files first, then creates the study with these signed receipts,
// so a client can't attach arbitrary storage keys (e.g. another clinic's files) to a study.

const secret = () => process.env.SESSION_SECRET!;
const payload = (clinicId: string, f: StoredFile, exp: number) => `${clinicId}|${f.key}|${f.thumbKey ?? ""}|${f.mime}|${exp}`;

export function signReceipt(clinicId: string, f: StoredFile) {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60;
  return `${exp}.${createHmac("sha256", secret()).update(payload(clinicId, f, exp)).digest("base64url")}`;
}

export function verifyReceipt(clinicId: string, f: StoredFile, receipt: string, kind: UploadKind = "imaging") {
  const [e, sig] = receipt.split(".");
  const exp = Number(e);
  if (!exp || exp < Date.now() / 1000 || !sig || !f.key.startsWith(`${clinicId}/${kind}/`)) return false;
  const expected = createHmac("sha256", secret()).update(payload(clinicId, f, exp)).digest("base64url");
  return expected.length === sig.length && timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}
