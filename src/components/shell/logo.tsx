import Image from "next/image";
import { cn } from "@/lib/utils";
import rfLogo from "@/assets/rf-logo.png";

/** RF brand mark. Decorative: every caller shows the "RF Health Ortho" name beside it. */
export function Logo({ className }: { className?: string }) {
  return (
    <Image
      src={rfLogo}
      alt=""
      aria-hidden
      priority
      sizes="56px"
      className={cn("size-9 shrink-0 select-none rounded-lg object-contain", className)}
    />
  );
}
