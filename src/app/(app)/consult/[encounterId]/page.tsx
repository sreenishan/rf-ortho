import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { CLINICAL_ROLES } from "@/lib/rbac";
import { db } from "@/lib/scoped-db";
import { getConsult } from "@/features/encounters/queries";
import { ConsultWorkspace } from "./consult-workspace";

export const metadata: Metadata = { title: "Consult" };

export default async function ConsultPage({ params }: { params: Promise<{ encounterId: string }> }) {
  const { encounterId } = await params;
  const { user, ctx } = await requireUser(CLINICAL_ROLES);
  const [data, clinic] = await Promise.all([getConsult(ctx, encounterId), db(ctx).clinic.findFirst({ select: { name: true } })]);
  // key: remount when navigating between consults so local state resets.
  return <ConsultWorkspace key={data.encounter.id} data={data} role={user.role} clinicLine={clinic?.name ?? ""} />;
}
