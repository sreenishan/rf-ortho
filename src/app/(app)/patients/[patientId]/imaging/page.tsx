import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { CLINICAL_ROLES, can } from "@/lib/rbac";
import { getPatientImaging } from "@/features/imaging/queries";
import { ImagingWorkspace } from "./imaging-workspace";

export const metadata: Metadata = { title: "Imaging" };

export default async function ImagingPage({
  params,
  searchParams,
}: {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ study?: string; upload?: string }>;
}) {
  const [{ patientId }, sp] = await Promise.all([params, searchParams]);
  const { user, ctx } = await requireUser(CLINICAL_ROLES);
  const data = await getPatientImaging(ctx, patientId);
  return (
    <ImagingWorkspace
      key={`${patientId}-${sp.study ?? ""}`}
      data={data}
      canEdit={can.uploadImaging(user.role)}
      focusStudyId={sp.study}
      openUpload={sp.upload === "1"}
    />
  );
}
