/** Where browsers send direct uploads (S3 storage), for the page's CSP `connect-src`. Null for local disk. Pure: safe in proxy.ts. */
export function directUploadOrigin(env: Record<string, string | undefined> = process.env): string | null {
  if (env.STORAGE_DRIVER !== "s3" || !env.S3_BUCKET) return null;
  try {
    if (env.S3_ENDPOINT) return new URL(env.S3_ENDPOINT).origin; // path-style (Supabase, MinIO, R2)
    return `https://${env.S3_BUCKET}.s3.${env.S3_REGION ?? "ap-south-1"}.amazonaws.com`;
  } catch {
    return null;
  }
}
