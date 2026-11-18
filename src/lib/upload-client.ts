"use client";

import type { StoredFile, UploadKind } from "@/features/imaging/processing";

export type UploadResult = { file: StoredFile; receipt: string };

/** Serverless hosts cap request bodies (Vercel: 4.5 MB); only files below this may take the form-upload fallback. */
const FORM_FALLBACK_MAX = 4 * 1024 * 1024;

/**
 * Upload one file and get back the processed, signed result.
 *  - S3 storage: ask for a presigned link, PUT the file straight to storage (with progress), then let the server
 *    process it. Nothing big ever passes through the app server.
 *  - Local disk: post the file to /api/uploads (as before).
 * If the browser can't reach storage directly (e.g. storage CORS not set up yet), small files fall back to the form path.
 */
export async function uploadFile(file: File, kind: UploadKind, onProgress?: (p: number) => void): Promise<UploadResult> {
  const startRes = await fetch("/api/uploads/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, type: file.type, size: file.size }),
  });
  const start = await startRes.json().catch(() => ({ error: "Upload failed" }));
  if (!startRes.ok) throw new Error(start.error ?? "Upload failed");
  if (start.mode !== "direct") return formUpload(file, kind, onProgress);

  try {
    await xhr("PUT", start.url, file, { "Content-Type": start.contentType }, onProgress);
  } catch (e) {
    if (e instanceof NetworkError && file.size <= FORM_FALLBACK_MAX) return formUpload(file, kind, onProgress);
    throw e instanceof NetworkError ? new Error("Couldn’t reach file storage. Check the connection (or the storage CORS setting).") : e;
  }
  const doneRes = await fetch("/api/uploads/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, key: start.key, token: start.token, name: file.name }),
  });
  const done = await doneRes.json().catch(() => ({ error: "Upload failed" }));
  if (!doneRes.ok) throw new Error(done.error ?? "Upload failed");
  return done as UploadResult;
}

class NetworkError extends Error {}

async function formUpload(file: File, kind: UploadKind, onProgress?: (p: number) => void): Promise<UploadResult> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  const text = await xhr("POST", "/api/uploads", fd, {}, onProgress).catch((e) => {
    throw e instanceof NetworkError ? new Error("Network error — check the connection") : e;
  });
  return JSON.parse(text) as UploadResult;
}

/** XHR, because fetch can't report upload progress. Resolves with the response text. */
function xhr(method: string, url: string, body: Blob | FormData, headers: Record<string, string>, onProgress?: (p: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open(method, url);
    for (const [k, v] of Object.entries(headers)) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return resolve(x.responseText);
      let msg = `Upload failed (${x.status})`;
      try {
        msg = JSON.parse(x.responseText).error ?? msg;
      } catch {
        // storage error pages are XML/HTML
      }
      reject(new Error(x.status === 413 ? "File is too large to upload here" : msg));
    };
    x.onerror = () => reject(new NetworkError("network"));
    x.send(body);
  });
}
