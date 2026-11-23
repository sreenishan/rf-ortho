import type { AccountStatus } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";

export const STATUS_LABEL: Record<AccountStatus, string> = {
  PENDING_VERIFICATION: "Pending verification",
  PENDING_APPROVAL: "Pending admin approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
};

const TONE: Record<AccountStatus, string> = {
  PENDING_VERIFICATION: "bg-muted text-muted-foreground",
  PENDING_APPROVAL: "bg-warning-subtle text-foreground",
  APPROVED: "bg-brand/10 text-brand",
  REJECTED: "bg-danger-subtle text-danger",
  SUSPENDED: "bg-danger-subtle text-danger",
};

export function StatusBadge({ status }: { status: AccountStatus }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", TONE[status])}>{STATUS_LABEL[status]}</span>;
}
