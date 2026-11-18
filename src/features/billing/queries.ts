import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { istDay, addDays } from "@/lib/dates";
import { DEFAULT_FEES, type FeeItem } from "./schema";

export async function getFees(ctx: Ctx): Promise<FeeItem[]> {
  const c = await db(ctx).clinic.findFirstOrThrow({ select: { settings: true } });
  const fees = (c.settings as { fees?: FeeItem[] } | null)?.fees;
  return fees?.length ? fees : DEFAULT_FEES;
}

export type ReceiptRow = {
  id: string;
  receiptNo: string;
  paidAt: string;
  totalInr: number;
  mode: string;
  items: FeeItem[];
  voided: boolean;
  voidReason: string | null;
  sharedAt: string | null;
};

export async function listReceipts(ctx: Ctx, patientId: string, take = 10): Promise<ReceiptRow[]> {
  const rows = await db(ctx).receipt.findMany({ where: { patientId }, orderBy: { paidAt: "desc" }, take });
  return rows.map((r) => ({
    id: r.id,
    receiptNo: r.receiptNo,
    paidAt: r.paidAt.toISOString(),
    totalInr: r.totalInr,
    mode: r.mode,
    items: r.items as FeeItem[],
    voided: !!r.voidedAt,
    voidReason: r.voidReason,
    sharedAt: r.sharedAt?.toISOString() ?? null,
  }));
}

/** Receipts issued today (IST) that aren't void — the front desk's day total. */
export async function todayCollections(ctx: Ctx) {
  const start = new Date(istDay().getTime() - 330 * 60_000); // IST midnight in UTC
  const rows = await db(ctx).receipt.findMany({
    where: { paidAt: { gte: start, lt: addDays(start, 1) }, voidedAt: null },
    select: { totalInr: true, mode: true, appointmentId: true },
  });
  const byMode: Record<string, number> = {};
  for (const r of rows) byMode[r.mode] = (byMode[r.mode] ?? 0) + r.totalInr;
  return {
    count: rows.length,
    totalInr: rows.reduce((a, r) => a + r.totalInr, 0),
    byMode,
    paidAppointmentIds: rows.map((r) => r.appointmentId).filter((x): x is string => !!x),
  };
}

export type UpcomingAppointment = { id: string; date: string; slotAt: string | null; tokenNo: number; kind: string; doctorName: string; reason: string | null; reminded: boolean };

export async function upcomingAppointments(ctx: Ctx, patientId: string): Promise<UpcomingAppointment[]> {
  const d = db(ctx);
  const rows = await d.appointment.findMany({
    where: { patientId, date: { gt: istDay() }, status: "BOOKED" },
    orderBy: [{ date: "asc" }, { tokenNo: "asc" }],
    take: 5,
  });
  const doctors = await d.user.findMany({ where: { id: { in: rows.map((r) => r.doctorId) }, deletedAt: undefined }, select: { id: true, name: true } });
  const name = new Map(doctors.map((u) => [u.id, u.name]));
  return rows.map((r) => ({
    id: r.id,
    date: r.date.toISOString().slice(0, 10),
    slotAt: r.slotAt?.toISOString() ?? null,
    tokenNo: r.tokenNo,
    kind: r.kind,
    doctorName: name.get(r.doctorId) ?? "Doctor",
    reason: r.reason,
    reminded: !!r.reminderSentAt,
  }));
}
