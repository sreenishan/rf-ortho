import "server-only";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { pgConfig } from "./pg-config.mjs";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // Serverless (Vercel) keeps many small instances: a few connections each, through the provider's pooler
  // (Supabase: the transaction pooler on port 6543). Long-lived servers can hold more.
  const adapter = new PrismaPg({
    ...pgConfig(process.env.DATABASE_URL!),
    max: Number(process.env.DB_POOL_MAX ?? (process.env.VERCEL ? 3 : 10)),
    idleTimeoutMillis: 10_000,
  });
  return new PrismaClient({ adapter });
}

/**
 * Unscoped client. Only use from `scoped.ts`, auth bootstrap and the seed.
 * Feature code must use `db(ctx)` so every query is clinic-scoped and audited.
 */
export const basePrisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = basePrisma;
