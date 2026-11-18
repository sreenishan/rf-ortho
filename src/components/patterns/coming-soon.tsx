import { Construction } from "lucide-react";
import { EmptyState, PageHeader } from "./misc";

export function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="rounded-xl border bg-card">
        <EmptyState icon={Construction} title={`Coming in ${phase}`}>
          This screen is part of the build plan and lands in the phase above.
        </EmptyState>
      </div>
    </>
  );
}
