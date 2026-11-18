import { Bone } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-brand text-brand-foreground", className)}
      aria-hidden
    >
      <Bone className="size-5" strokeWidth={2.2} />
    </span>
  );
}
