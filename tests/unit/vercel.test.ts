import { describe, expect, it } from "vitest";
import { S3Client } from "@aws-sdk/client-s3";
import { checkEnvironment } from "@/lib/env";
import { integrations, isDeployed } from "@/lib/integrations";
import { directUploadOrigin } from "@/lib/storage-origin";
import { S3Storage, s3ClientOptions } from "@/adapters/storage";
import { isSupabaseUrl, pgConfig } from "@/lib/pg-config.mjs";

describe("Vercel environment rules", () => {
  it("treats every Vercel environment (previews too) as deployed", () => {
    expect(isDeployed({ VERCEL: "1" })).toBe(true);
    expect(integrations({ VERCEL: "1" })).toEqual({ whatsapp: false, abdm: false });
    expect(checkEnvironment({ VERCEL: "1", DATABASE_URL: "x", SESSION_SECRET: "s".repeat(40), OTP_PROVIDER: "mock" }).errors.join()).toMatch(/mock/);
  });

  it("requires S3 storage on Vercel and APP_URL in production", () => {
    const base = { VERCEL: "1", DATABASE_URL: "x", SESSION_SECRET: "s".repeat(40), OTP_PROVIDER: "msg91", MSG91_AUTH_KEY: "k", MSG91_OTP_TEMPLATE_ID: "t" };
    expect(checkEnvironment(base).errors.join()).toMatch(/STORAGE_DRIVER=s3/);
    expect(checkEnvironment({ ...base, STORAGE_DRIVER: "s3", S3_BUCKET: "b", VERCEL_ENV: "production" }).errors.join()).toMatch(/APP_URL/);
    expect(checkEnvironment({ ...base, STORAGE_DRIVER: "s3", S3_BUCKET: "b", VERCEL_ENV: "production", APP_URL: "https://ortho.in" }).errors).toEqual([]);
  });
});

describe("direct uploads", () => {
  it("allows the storage origin in the CSP", () => {
    expect(directUploadOrigin({ STORAGE_DRIVER: "s3", S3_BUCKET: "files", S3_ENDPOINT: "https://abcd.supabase.co/storage/v1/s3" })).toBe("https://abcd.supabase.co");
    expect(directUploadOrigin({ STORAGE_DRIVER: "s3", S3_BUCKET: "rfo", S3_REGION: "ap-south-1" })).toBe("https://rfo.s3.ap-south-1.amazonaws.com");
    expect(directUploadOrigin({ STORAGE_DRIVER: "local" })).toBeNull();
  });

  it("presigns a PUT bound to the key, type and exact size, without leaking the secret", async () => {
    const real = new S3Client({
      ...s3ClientOptions({ S3_ENDPOINT: "https://abcd.supabase.co/storage/v1/s3", S3_REGION: "ap-south-1" }),
      credentials: { accessKeyId: "AKIATEST", secretAccessKey: "very-secret-value" },
    });
    const store = new S3Storage({ send: async () => ({}) }, "patient-files", { presignClient: async () => real });
    const url = new URL(await store.presignUpload("cli1/incoming/abc", "image/jpeg", 123456, 600));
    expect(url.origin).toBe("https://abcd.supabase.co");
    expect(url.pathname).toBe("/storage/v1/s3/patient-files/cli1/incoming/abc");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toMatch(/content-length/);
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toMatch(/content-type/);
    expect(url.toString()).not.toContain("very-secret-value");
    // No SDK default checksum of an empty body: it would make every real upload fail.
    expect([...url.searchParams.keys()].filter((k) => /checksum/i.test(k))).toEqual([]);
  });

  it("refuses path tricks for incoming keys", async () => {
    const store = new S3Storage({ send: async () => ({}) }, "b", { presignClient: async () => ({}) });
    await expect(store.presignUpload("../other/x", "image/jpeg", 10)).rejects.toThrow(/Invalid key/);
  });
});

describe("Supabase database TLS", () => {
  const url = "postgresql://postgres.abcd:p%40ss@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true";
  const pem = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";

  it("verifies against DATABASE_CA_CERT and drops URL SSL options that would override it", () => {
    const cfg = pgConfig(url, { DATABASE_CA_CERT: pem.replace(/\n/g, "\n") });
    expect(cfg.ssl).toEqual({ ca: pem, rejectUnauthorized: true });
    expect(cfg.connectionString).not.toMatch(/sslmode/);
    expect(cfg.connectionString).toMatch(/p%40ss@aws-0-ap-south-1\.pooler\.supabase\.com:6543\/postgres\?pgbouncer=true$/);
  });

  it("leaves other databases alone and rejects a non-PEM value", () => {
    expect(pgConfig("postgresql://u:p@localhost:5439/db", {})).toEqual({ connectionString: "postgresql://u:p@localhost:5439/db" });
    expect(() => pgConfig(url, { DATABASE_CA_CERT: "prod-ca-2021.crt" })).toThrow(/PEM/);
    expect(pgConfig("postgresql://u:p@127.0.0.1:5439/restore_test", { DATABASE_CA_CERT: pem })).toEqual({ connectionString: "postgresql://u:p@127.0.0.1:5439/restore_test" });
  });

  it("refuses to start against Supabase without the CA certificate", () => {
    expect(isSupabaseUrl(url)).toBe(true);
    expect(isSupabaseUrl("postgresql://postgres:p@db.abcd.supabase.co:5432/postgres")).toBe(true);
    expect(isSupabaseUrl("postgresql://u:p@evil-supabase.com.example:5432/db")).toBe(false);
    const env = { DATABASE_URL: url, SESSION_SECRET: "s".repeat(40) };
    expect(checkEnvironment(env).errors.join()).toMatch(/DATABASE_CA_CERT/);
    expect(checkEnvironment({ ...env, DATABASE_CA_CERT: pem }).errors.join()).not.toMatch(/DATABASE_CA_CERT/);
  });
});
