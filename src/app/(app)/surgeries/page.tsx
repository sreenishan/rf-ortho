import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/rbac";
import { getBoard } from "@/features/surgery/queries";
import { PageHeader } from "@/components/patterns/misc";
import { SurgeryBoard } from "./board";

export const metadata: Metadata = { title: "Surgeries" };

export default async function SurgeriesPage() {
  const { user, ctx } = await requireUser();
  const { cards, surgeons } = await getBoard(ctx);
  return (
    <>
      <PageHeader
        title="Surgeries"
        subtitle="Every surgical patient from advice to one-year follow-up. Drag a card, or use its move button."
      />
      <SurgeryBoard cards={cards} surgeons={surgeons} userId={user.id} isDoctor={user.role === "DOCTOR"} canEdit={can.manageSurgeryCase(user.role)} />
    </>
  );
}
