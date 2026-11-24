import {
  BarChart3, CalendarCheck2, CalendarDays, Users, Stethoscope, Settings, MonitorPlay, MessageCircle, LifeBuoy, type LucideIcon,
} from "lucide-react";

export type NavGroup = "Clinical" | "Practice" | "Administration";
export type NavItem = { href: string; label: string; icon: LucideIcon; shortcut?: string; mobileTab?: boolean; doctorOnly?: boolean; group?: NavGroup };

export const NAV: NavItem[] = [
  { href: "/today", label: "Today", icon: CalendarCheck2, shortcut: "G T", mobileTab: true, group: "Clinical" },
  { href: "/patients", label: "Patients", icon: Users, shortcut: "G P", mobileTab: true, group: "Clinical" },
  { href: "/appointments", label: "Appointments", icon: CalendarDays, shortcut: "G A", group: "Clinical" },
  { href: "/surgeries", label: "Surgeries", icon: Stethoscope, shortcut: "G S", mobileTab: true, group: "Clinical" },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3, shortcut: "G D", doctorOnly: true, group: "Practice" },
  { href: "/outbox", label: "WhatsApp outbox", icon: MessageCircle, group: "Practice" },
  { href: "/settings", label: "Settings", icon: Settings, group: "Administration" },
  { href: "/help", label: "Help & guide", icon: LifeBuoy, group: "Administration" },
];

export const DISPLAY_LINK: NavItem = { href: "/display", label: "Clinic display", icon: MonitorPlay };

/** Navigation for a role (the dashboard is for doctors). */
export const navFor = (isDoctor: boolean) => NAV.filter((n) => !n.doctorOnly || isDoctor);

/** Sidebar sections, in order, each with its items for this role. */
export const navGroups = (isDoctor: boolean) =>
  (["Clinical", "Practice", "Administration"] as const)
    .map((group) => ({ group, items: navFor(isDoctor).filter((n) => n.group === group) }))
    .filter((g) => g.items.length > 0);
