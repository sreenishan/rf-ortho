import type { AccountStatus } from "@/generated/prisma/client";
import { Pill, type Tone } from "@/components/patterns/misc";

export const STATUS_LABEL: Record<AccountStatus, string> = {
  PENDING_VERIFICATION: "Pending verification",
  PENDING_APPROVAL: "Pending admin approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
};

const TONE: Record<AccountStatus, Tone> = {
  PENDING_VERIFICATION: "neutral",
  PENDING_APPROVAL: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  SUSPENDED: "danger",
};

export function StatusBadge({ status }: { status: AccountStatus }) {
  return (
    <Pill tone={TONE[status]} dot>
      {STATUS_LABEL[status]}
    </Pill>
  );
}
