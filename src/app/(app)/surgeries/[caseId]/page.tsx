import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { CLINICAL_ROLES } from "@/lib/rbac";
import { getCase } from "@/features/surgery/queries";
import { getCaseOutcomes } from "@/features/outcomes/queries";
import { CaseWorkspace } from "./case-workspace";

export const metadata: Metadata = { title: "Surgery case" };

export default async function SurgeryCasePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  const { user, ctx } = await requireUser(CLINICAL_ROLES);
  const data = await getCase(ctx, caseId);
  const outcomes = await getCaseOutcomes(ctx, data.id, data.procedureCode);
  return <CaseWorkspace key={data.id} data={data} outcomes={outcomes} role={user.role} />;
}
