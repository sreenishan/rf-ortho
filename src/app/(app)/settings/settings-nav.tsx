"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, LayoutTemplate, Star, Users, Dumbbell, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/settings/clinic", label: "Clinic & letterhead", icon: Building2, doctorOnly: false },
  { href: "/settings/favourites", label: "My favourites", icon: Star, doctorOnly: true },
  { href: "/settings/templates", label: "Templates", icon: LayoutTemplate, doctorOnly: true },
  { href: "/settings/exercises", label: "Exercise handouts", icon: Dumbbell, doctorOnly: false },
  { href: "/settings/users", label: "Users & roles", icon: Users, doctorOnly: true },
  { href: "/settings/account", label: "My account", icon: KeyRound, doctorOnly: false },
];

export function SettingsNav({ isDoctor }: { isDoctor: boolean }) {
  const path = usePathname();
  const items = ITEMS.filter((i) => isDoctor || !i.doctorOnly);
  return (
    <nav aria-label="Settings sections" className="-mx-[var(--gutter)] overflow-x-auto px-gutter scrollbar-none md:sticky md:top-24 md:mx-0 md:px-0">
      <ul className="flex gap-2 md:flex-col md:gap-1">
        {items.map((i) => {
          const active = path.startsWith(i.href);
          return (
            <li key={i.href} className="shrink-0">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-2.5 rounded-md border px-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-10 md:border-0 md:px-3",
                  active
                    ? "border-brand/40 bg-brand-subtle text-brand md:shadow-[inset_3px_0_0_var(--brand)]"
                    : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground md:bg-transparent",
                )}
              >
                <i.icon className="size-4 shrink-0" strokeWidth={active ? 2 : 1.75} /> {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
