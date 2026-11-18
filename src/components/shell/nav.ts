import {
  BarChart3, CalendarCheck2, Users, Stethoscope, Settings, MonitorPlay, MessageCircle, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; shortcut?: string; mobileTab?: boolean; doctorOnly?: boolean };

export const NAV: NavItem[] = [
  { href: "/today", label: "Today", icon: CalendarCheck2, shortcut: "G T", mobileTab: true },
  { href: "/patients", label: "Patients", icon: Users, shortcut: "G P", mobileTab: true },
  { href: "/surgeries", label: "Surgeries", icon: Stethoscope, shortcut: "G S", mobileTab: true },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3, shortcut: "G D", doctorOnly: true },
  { href: "/outbox", label: "WhatsApp outbox", icon: MessageCircle },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const DISPLAY_LINK: NavItem = { href: "/display", label: "Clinic display", icon: MonitorPlay };

/** Navigation for a role (the dashboard is for doctors). */
export const navFor = (isDoctor: boolean) => NAV.filter((n) => !n.doctorOnly || isDoctor);
