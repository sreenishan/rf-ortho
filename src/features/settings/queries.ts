import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { storage } from "@/adapters/storage";
import type { RxItem } from "@/clinical/types";
import type { Region, Role } from "@/generated/prisma/enums";

export type Letterhead = {
  headerLines?: string[];
  footer?: string;
  accentHex?: string;
  logoKey?: string;
  showSignature?: boolean;
};
export type ClinicSettings = {
  templateOverrides?: Record<string, { hiddenFields: string[] }>;
  [k: string]: unknown;
};
export type Preferences = { defaultRegion?: Region | null; pinnedDx?: string[] };

export async function getClinicSettings(ctx: Ctx) {
  const clinic = await db(ctx).clinic.findFirstOrThrow({});
  const lh = (clinic.letterhead ?? {}) as Letterhead;
  return {
    name: clinic.name,
    tagline: lh.headerLines?.[1] ?? "",
    address: clinic.address,
    phone: clinic.phone ?? "",
    email: clinic.email ?? "",
    hfrId: clinic.hfrId ?? "",
    footer: lh.footer ?? "",
    accentHex: lh.accentHex ?? "#0F766E",
    logoUrl: lh.logoKey ? storage.signedUrl(lh.logoKey, 3600) : null,
    settings: (clinic.settings ?? {}) as ClinicSettings,
  };
}

export async function getDrugSets(ctx: Ctx) {
  const d = db(ctx);
  const [sets, users] = await Promise.all([
    d.drugSet.findMany({ where: { OR: [{ ownerId: null }, { ownerId: ctx.userId }] }, orderBy: [{ usageCount: "desc" }, { name: "asc" }] }),
    d.user.findMany({ select: { id: true, preferences: true }, where: { id: ctx.userId } }),
  ]);
  return {
    sets: sets.map((s) => ({
      id: s.id,
      name: s.name,
      region: s.region,
      items: s.items as RxItem[],
      investigations: (s.investigations as string[]) ?? [],
      advice: s.advice ?? "",
      shared: s.ownerId === null,
      usageCount: s.usageCount,
    })),
    prefs: ((users[0]?.preferences ?? {}) as Preferences),
  };
}

export type DrugSetRow = Awaited<ReturnType<typeof getDrugSets>>["sets"][number];

export async function getUsers(ctx: Ctx) {
  const users = await db(ctx).user.findMany({
    where: { deletedAt: undefined },
    orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, mobile: true, email: true, username: true, role: true, active: true, qualifications: true, registrationNo: true, hprId: true, createdAt: true },
  });
  return users.map((u) => ({ ...u, role: u.role as Role, createdAt: u.createdAt.toISOString() }));
}

export type UserRow = Awaited<ReturnType<typeof getUsers>>[number];
