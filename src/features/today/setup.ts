import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";

/**
 * "Set up your clinic" for a newly approved doctor. Each step is worked out from data the clinic already has, so it
 * ticks itself off; the card disappears once everything is done.
 */
export type SetupStep = { key: string; label: string; hint: string; href: string; done: boolean };

export async function getClinicSetup(ctx: Ctx): Promise<SetupStep[]> {
  const d = db(ctx);
  const [clinic, staff, patients] = await Promise.all([
    d.clinic.findFirstOrThrow({ select: { address: true, city: true, phone: true, letterhead: true, settings: true } }),
    d.user.count({ where: { deletedAt: null, active: true } }),
    d.patient.count({ where: { deletedAt: null } }),
  ]);
  const lh = (clinic.letterhead ?? {}) as { logoKey?: string };
  const settings = (clinic.settings ?? {}) as { fees?: unknown[] };
  // A sign-up stores only the city as the address; a real address is longer than that and has a phone.
  const addressDone = !!clinic.phone && clinic.address.trim().length > 12 && clinic.address.trim() !== (clinic.city ?? "").trim();
  return [
    { key: "clinic", label: "Clinic address and phone", hint: "Printed on every prescription", href: "/settings/clinic", done: addressDone },
    { key: "logo", label: "Letterhead logo", hint: "Your clinic’s logo on prescriptions and receipts", href: "/settings/clinic", done: !!lh.logoKey },
    { key: "fees", label: "Consultation fees", hint: "Used for receipts at the front desk", href: "/settings/clinic", done: Array.isArray(settings.fees) && settings.fees.length > 0 },
    { key: "staff", label: "Add your staff", hint: "Assistants and front desk, each with their own sign-in", href: "/settings/users", done: staff > 1 },
    { key: "patient", label: "Register your first patient", hint: "Gives a token for today’s queue", href: "/patients/new", done: patients > 0 },
  ];
}
