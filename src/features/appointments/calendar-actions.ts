"use server";

import { z } from "zod";
import { run } from "@/lib/action";
import { requireActionUser } from "@/lib/auth/session";
import { db } from "@/lib/scoped-db";

/** What the booking dialog needs for a patient picked from the calendar. */
export async function bookingPatient(patientId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const p = await db(ctx).patient.findFirstOrThrow({
      where: { id: z.string().cuid().parse(patientId) },
      select: { id: true, name: true, consentWhatsApp: true },
    });
    return p;
  });
}
