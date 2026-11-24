"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Card with a header. On phones the body collapses (tap the header); from tablet up it is always open.
 */
export function SectionCard({
  title,
  count,
  action,
  children,
  defaultOpen = true,
  className,
  bodyClassName,
  mobileAction = true,
  variant = "default",
}: {
  title: string;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  bodyClassName?: string;
  /** Repeat the header action at the bottom of the card on phones */
  mobileAction?: boolean;
  /** "soft" = subtle soft-UI depth, for the one key panel on a screen. */
  variant?: "default" | "soft";
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className={cn(variant === "soft" ? "surface-soft" : "surface", "min-w-0", className)}>
      <header className="flex min-h-13 items-center gap-2 px-4 md:px-5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="-ml-1 flex min-h-11 flex-1 items-center gap-2 rounded-md px-1 text-left md:pointer-events-none"
          aria-expanded={open}
          aria-controls={bodyId}
        >
          <h2 className="text-base font-semibold tracking-tight md:text-[1.0625rem]">{title}</h2>
          {count !== undefined && (
            <span className="num rounded-full bg-navy-subtle px-2 py-0.5 text-caption font-semibold text-navy">{count}</span>
          )}
          <ChevronDown className={cn("ml-auto size-5 text-muted-foreground transition-transform md:hidden", !open && "-rotate-90")} />
        </button>
        {action && <div className="hidden md:block">{action}</div>}
      </header>
      <div id={bodyId} className={cn("border-t", !open && "max-md:hidden", bodyClassName)}>
        {children}
        {action && mobileAction && <div className="border-t px-4 py-2 md:hidden">{action}</div>}
      </div>
    </section>
  );
}
