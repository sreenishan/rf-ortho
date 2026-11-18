import { afterAll, describe, expect, it } from "vitest";
import { checkEnvironment } from "@/lib/env";
import { scrub } from "@/lib/observability";
import { basePrisma } from "@/lib/db";
import { hit, reset } from "@/lib/rate-limit";

const good = {
  APP_URL: "https://ortho.example.in",
  DATABASE_URL: "postgresql://x",
  SESSION_SECRET: "a".repeat(40),
  OTP_PROVIDER: "msg91",
  MSG91_AUTH_KEY: "test-key",
  MSG91_OTP_TEMPLATE_ID: "tpl",
  STORAGE_DRIVER: "s3",
  S3_BUCKET: "b",
  CRON_SECRET: "c".repeat(20),
  BACKUP_KEY: "k",
  ERROR_WEBHOOK_URL: "https://hooks.example/x",
};

describe("startup configuration check", () => {
  it("passes a complete deployment", () => {
    const r = checkEnvironment(good);
    expect(r.deployed).toBe(true);
    expect(r.errors).toEqual([]);
  });

  it("blocks the mock OTP, dev secret and http on a real deployment", () => {
    const r = checkEnvironment({ ...good, OTP_PROVIDER: "mock", SESSION_SECRET: "dev-only-change-me-32-bytes-minimum-secret!!", APP_URL: "http://ortho.example.in" });
    expect(r.errors.join("\n")).toMatch(/mock/);
    expect(r.errors.join("\n")).toMatch(/development value/);
    expect(r.errors.join("\n")).toMatch(/https/);
  });

  it("allows the mock OTP on staging only when explicitly accepted", () => {
    expect(checkEnvironment({ ...good, OTP_PROVIDER: "mock", ALLOW_MOCK_OTP: "yes" }).errors).toEqual([]);
  });

  it("only warns on localhost, so production builds still run on a laptop", () => {
    const r = checkEnvironment({ APP_URL: "http://localhost:3000", DATABASE_URL: "x", SESSION_SECRET: "dev-only-change-me-32-bytes-minimum-secret!!" });
    expect(r.deployed).toBe(false);
    expect(r.errors).toEqual([]);
    expect(r.warnings.length).toBeGreaterThan(0);
  });

  it("requires a bucket for S3 storage", () => {
    expect(checkEnvironment({ ...good, S3_BUCKET: "" }).errors).toContain("STORAGE_DRIVER=s3 needs S3_BUCKET");
  });
});

describe("error scrubbing", () => {
  it("removes phones, ABHA, emails and long numbers", () => {
    const out = scrub("Failed for 9876543210 / +91 98765 43210, ABHA 91-1234-5678-9012, mail a.b@x.in, aadhaar 123412341234");
    expect(out).not.toMatch(/9876543210|98765 43210|1234-5678|a\.b@x\.in|123412341234/);
    expect(out).toContain("[phone]");
    expect(out).toContain("[abha]");
    expect(out).toContain("[email]");
  });

  it("keeps ordinary error text", () => {
    expect(scrub("Cannot read properties of undefined (reading 'id')")).toBe("Cannot read properties of undefined (reading 'id')");
  });
});

const reachable = await basePrisma.$queryRaw`select 1`.then(() => true, () => false);
afterAll(async () => {
  if (reachable) {
    await reset("unit-test:a", "unit-test:b");
    await basePrisma.$disconnect();
  }
});

describe.skipIf(!reachable)("shared rate limit", () => {
  it("allows up to the limit, then blocks, and reset clears it", async () => {
    await reset("unit-test:a");
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await hit("unit-test:a", 3, 60));
    expect(results).toEqual([true, true, true, false]);
    await reset("unit-test:a");
    expect(await hit("unit-test:a", 3, 60)).toBe(true);
  });

  it("is atomic under concurrent hits", async () => {
    await reset("unit-test:b");
    const results = await Promise.all(Array.from({ length: 10 }, () => hit("unit-test:b", 5, 60)));
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("has row-level security on every table (Supabase Data API sees nothing)", async () => {
    const rows = await basePrisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity`;
    // A new table needs: ALTER TABLE "<name>" ENABLE ROW LEVEL SECURITY; in its migration.
    expect(rows.map((r) => r.tablename)).toEqual([]);
  });

  it("never stores the raw key", async () => {
    await hit("unit-test:a", 3, 60);
    const rows = await basePrisma.rateLimit.findMany({ select: { key: true } });
    expect(rows.some((r) => r.key.includes("unit-test"))).toBe(false);
  });
});
