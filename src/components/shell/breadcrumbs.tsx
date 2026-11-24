"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Fixed labels for route segments. IDs never appear: a record's segment is named by its parent (see RECORD). */
const LABEL: Record<string, string> = {
  today: "Today",
  appointments: "Appointments",
  patients: "Patients",
  new: "New patient",
  imaging: "Imaging",
  consult: "Consultation",
  surgeries: "Surgeries",
  dashboard: "Dashboard",
  outbox: "WhatsApp outbox",
  settings: "Settings",
  account: "My account",
  clinic: "Clinic & letterhead",
  exercises: "Exercise handouts",
  favourites: "My favourites",
  templates: "Templates",
  users: "Users & roles",
  help: "Help & guide",
};
const RECORD: Record<string, string> = { patients: "Patient record", surgeries: "Surgery case", consult: "Consultation" };
/** Segments that have no page of their own: link to where they are reached from instead. */
const PARENT_HREF: Record<string, string> = { consult: "/today" };

export function Breadcrumbs({ className }: { className?: string }) {
  const parts = usePathname().split("/").filter(Boolean);
  const crumbs: { label: string; href: string }[] = [];
  parts.forEach((seg, i) => {
    const href = `/${parts.slice(0, i + 1).join("/")}`;
    if (i === 0 && PARENT_HREF[seg]) {
      crumbs.push({ label: "Today", href: PARENT_HREF[seg] });
      return;
    }
    const label = LABEL[seg] ?? RECORD[parts[i - 1]] ?? "Details";
    crumbs.push({ label, href });
  });
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 items-center gap-1 text-sm">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={c.href + i} className={cn("flex min-w-0 items-center gap-1", !last && "shrink-0")}>
              {i > 0 && <ChevronRight aria-hidden className="size-3.5 shrink-0 text-subtle-foreground" />}
              {last ? (
                <span aria-current="page" className="truncate font-medium text-foreground">{c.label}</span>
              ) : (
                <Link href={c.href} className="inline-flex items-center rounded-sm text-muted-foreground hover:text-foreground coarse:min-h-11 coarse:min-w-11">{c.label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
