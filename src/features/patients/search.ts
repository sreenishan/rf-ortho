"use server";

import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { db } from "@/lib/scoped-db";
import { ageFromDob } from "@/lib/dates";

export type PatientHit = { id: string; name: string; uhid: string; mobileLast4: string; age: number | null; sex: string };

const q = z.string().trim().max(60);

/** Patient lookup for the command palette and quick-add flows. Matches name, mobile, UHID or ABHA number. */
export async function searchPatients(raw: string): Promise<PatientHit[]> {
  const { ctx } = await requireActionUser();
  const query = q.parse(raw);
  if (query.length < 2) return [];
  const digits = query.replace(/\D/g, "");
  const rows = await db(ctx).patient.findMany({
    where: {
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { uhid: { contains: query, mode: "insensitive" } },
        ...(digits.length >= 3 ? [{ mobile: { contains: digits } }, { abhaNumber: { contains: digits } }] : []),
      ],
    },
    select: { id: true, name: true, uhid: true, mobile: true, dob: true, sex: true },
    orderBy: { updatedAt: "desc" },
    take: 8,
  });
  return rows.map((r) => ({
    id: r.id, name: r.name, uhid: r.uhid, mobileLast4: r.mobile.slice(-4), age: ageFromDob(r.dob), sex: r.sex,
  }));
}
