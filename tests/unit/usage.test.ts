import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Email } from "@/adapters/email";

const sent: Email[] = [];
let failSends = false;
vi.mock("@/adapters/email", () => ({
  maskEmail: (email: string) => `${email.slice(0, 1)}•••@${email.split("@")[1] ?? ""}`,
  mailer: {
    name: "mock",
    send: async (email: Email) => {
      if (failSends) throw new Error("boom");
      sent.push(email);
      return { ok: true, id: "test" };
    },
  },
}));

const { basePrisma } = await import("@/lib/db");
const { reset } = await import("@/lib/rate-limit");
const { measureUsage, checkUsageAndAlert } = await import("@/features/ops/usage");

const hasDb = Boolean(process.env.DATABASE_URL);
const ADMIN = "ops-admin@example.test";
const resetKeys = () => reset("usage-alert:70", "usage-alert:90");

describe.skipIf(!hasDb)("free-plan usage", () => {
  beforeEach(async () => {
    sent.length = 0;
    failSends = false;
    await resetKeys();
  });
  afterAll(async () => {
    await resetKeys();
    await basePrisma.$disconnect();
  });

  it("measures the database size against the 500 MB default", async () => {
    const usage = await measureUsage({});
    const db = usage.find((u) => u.name === "Database")!;
    expect(db.usedMb).toBeGreaterThan(0);
    expect(db.limitMb).toBe(500);
    expect(db.pct).toBe(Math.round((db.usedMb / 500) * 100));
  });

  it("uses FREE_DB_MB to change the percentage", async () => {
    const [base] = await measureUsage({});
    const [tiny] = await measureUsage({ FREE_DB_MB: "1" });
    expect(tiny.limitMb).toBe(1);
    expect(tiny.pct).toBeGreaterThan(base.pct);
    expect(tiny.pct).toBeGreaterThanOrEqual(100);
  });

  it("ignores an invalid FREE_DB_MB instead of producing NaN/Infinity", async () => {
    const [db] = await measureUsage({ FREE_DB_MB: "0" });
    expect(db.limitMb).toBe(500);
    expect(Number.isFinite(db.pct)).toBe(true);
  });

  it("returns nothing with PLAN_LIMITS=off", async () => {
    expect(await measureUsage({ PLAN_LIMITS: "off" })).toEqual([]);
  });

  it("skips Files on plain Postgres (no storage schema) rather than throwing", async () => {
    const usage = await measureUsage({});
    expect(usage.map((u) => u.name)).toEqual(["Database"]);
  });

  it("does not email below 70%", async () => {
    const r = await checkUsageAndAlert({ ADMIN_NOTIFY_EMAIL: ADMIN, FREE_DB_MB: "1000000" });
    expect(r.level).toBe(0);
    expect(r.alerted).toBe(false);
    expect(sent).toHaveLength(0);
  });

  it("emails once at 70% and not again within the week", async () => {
    // Pick a limit that puts the database between 70% and 90%.
    const [db] = await measureUsage({});
    const limit = String(db.usedMb / 0.8);
    const first = await checkUsageAndAlert({ ADMIN_NOTIFY_EMAIL: ADMIN, FREE_DB_MB: limit });
    expect(first.level).toBe(70);
    expect(first.alerted).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(ADMIN);
    expect(sent[0].text).toMatch(/Database: .* MB of .* MB/);

    const again = await checkUsageAndAlert({ ADMIN_NOTIFY_EMAIL: ADMIN, FREE_DB_MB: limit });
    expect(again.level).toBe(70);
    expect(again.alerted).toBe(false);
    expect(sent).toHaveLength(1);
  });

  it("alerts again at 90% as a separate level", async () => {
    const [db] = await measureUsage({});
    await checkUsageAndAlert({ ADMIN_NOTIFY_EMAIL: ADMIN, FREE_DB_MB: String(db.usedMb / 0.8) });
    expect(sent).toHaveLength(1);
    const r = await checkUsageAndAlert({ ADMIN_NOTIFY_EMAIL: ADMIN, FREE_DB_MB: "1" });
    expect(r.level).toBe(90);
    expect(r.alerted).toBe(true);
    expect(sent).toHaveLength(2);
    await checkUsageAndAlert({ ADMIN_NOTIFY_EMAIL: ADMIN, FREE_DB_MB: "1" });
    expect(sent).toHaveLength(2);
  });

  it("does not throw when sending fails, and retries on the next run", async () => {
    failSends = true;
    const r = await checkUsageAndAlert({ ADMIN_NOTIFY_EMAIL: ADMIN, FREE_DB_MB: "1" });
    expect(r.alerted).toBe(false);
    failSends = false;
    const retry = await checkUsageAndAlert({ ADMIN_NOTIFY_EMAIL: ADMIN, FREE_DB_MB: "1" });
    expect(retry.alerted).toBe(true);
    expect(sent).toHaveLength(1);
  });
});
