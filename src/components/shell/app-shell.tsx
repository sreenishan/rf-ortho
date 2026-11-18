"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useTheme } from "next-themes";
import {
  Search, PanelLeftClose, PanelLeftOpen, MoreHorizontal, Moon, Sun, LogOut, UserPlus, Command as CommandIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { useLocalFlag } from "@/hooks/use-local-flag";
import { signOut } from "@/features/auth/actions";
import { CommandPalette } from "./command-palette";
import { Logo } from "./logo";
import { navFor, DISPLAY_LINK, type NavItem } from "./nav";

type ShellUser = { name: string; roleLabel: string; clinicName: string; isDoctor: boolean };

const SIDEBAR_KEY = "rfo:sidebar-collapsed";

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const NAV = navFor(user.isDoctor);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, toggleCollapsed] = useLocalFlag(SIDEBAR_KEY);

  useHotkeys({
    "mod+k": () => setPaletteOpen((o) => !o),
    "/": () => setPaletteOpen(true),
    n: () => router.push("/patients/new"),
    "g t": () => router.push("/today"),
    "g p": () => router.push("/patients"),
    "g s": () => router.push("/surgeries"),
    ...(user.isDoctor ? { "g d": () => router.push("/dashboard") } : {}),
    "g o": () => router.push("/outbox"),
    "[": () => toggleCollapsed(),
  }, [router, toggleCollapsed]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const initials = user.name.replace(/^Dr\.?\s*/, "").split(" ").map((w) => w[0]).slice(0, 2).join("");

  return (
    <div className="flex min-h-dvh">
      {/* Sidebar: icon rail on tablet, full on laptop+ (collapsible) */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar pt-safe transition-[width] duration-200 md:flex",
          collapsed ? "w-[72px]" : "w-[72px] lg:w-[248px]",
        )}
        aria-label="Main navigation"
      >
        <div className="flex h-16 items-center gap-3 px-4">
          <Logo />
          <div className={cn("min-w-0 flex-1", collapsed ? "hidden" : "hidden lg:block")}>
            <div className="truncate text-sm font-semibold leading-tight">RF Health Ortho</div>
            <div className="truncate text-caption text-subtle-foreground">{user.clinicName}</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3 py-2">
          <SideLink
            item={{ href: "#search", label: "Search", icon: Search, shortcut: "Ctrl K" }}
            collapsed={collapsed}
            onClick={() => setPaletteOpen(true)}
          />
          <div className="my-2 h-px bg-sidebar-border" />
          {NAV.map((item) => (
            <SideLink key={item.href} item={item} active={isActive(item.href)} collapsed={collapsed} />
          ))}
          <div className="flex-1" />
          <SideLink item={DISPLAY_LINK} collapsed={collapsed} />
          <button
            type="button"
            onClick={toggleCollapsed}
            className="hidden h-10 items-center gap-3 rounded-[10px] px-3 text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground lg:flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </nav>
        <div className="border-t border-sidebar-border p-3 pb-safe">
          <UserMenu user={user} initials={initials} collapsed={collapsed} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b bg-background/85 pt-safe backdrop-blur supports-[backdrop-filter]:bg-background/70">
          <div className="mx-auto flex h-14 w-full max-w-[1920px] items-center gap-3 px-gutter md:h-16">
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <Logo />
              <span className="truncate text-base font-semibold">{user.clinicName}</span>
            </div>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="ml-auto flex size-11 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-muted md:ml-0 md:h-10 md:w-full md:max-w-md md:justify-start md:gap-2 md:border md:bg-card md:px-3"
            >
              <Search className="size-5 md:size-4" />
              <span className="text-sm max-md:sr-only">Search patients, mobile, UHID…</span>
              <kbd aria-hidden className="ml-auto hidden items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[11px] lg:inline-flex">
                <CommandIcon className="size-3" />K
              </kbd>
            </button>
            <div className="hidden flex-1 md:block" />
            <Button asChild size="sm" className="hidden md:inline-flex">
              <Link href="/patients/new">
                <UserPlus /> New patient
              </Link>
            </Button>
            <ThemeButton className="hidden md:inline-flex" />
          </div>
        </header>

        <main
          id="main"
          className="mx-auto w-full max-w-[1920px] flex-1 px-gutter pt-4 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] md:pt-6 md:pb-10"
        >
          {children}
        </main>
      </div>

      {/* Bottom tab bar (mobile) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-safe backdrop-blur md:hidden"
        aria-label="Main navigation"
      >
        <ul className="grid h-[var(--tabbar-h)] grid-cols-4">
          {NAV.filter((n) => n.mobileTab).map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-[12px] font-medium",
                  isActive(item.href) ? "text-brand" : "text-muted-foreground",
                )}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                <item.icon className="size-6" strokeWidth={isActive(item.href) ? 2.25 : 1.75} />
                {item.label}
              </Link>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex h-full w-full flex-col items-center justify-center gap-1 text-[12px] font-medium text-muted-foreground"
            >
              <MoreHorizontal className="size-6" strokeWidth={1.75} />
              More
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-safe">
          <SheetHeader>
            <SheetTitle>{user.name}</SheetTitle>
            <p className="text-sm text-muted-foreground">{user.roleLabel} · {user.clinicName}</p>
          </SheetHeader>
          <div className="grid gap-1 px-4 pb-4">
            {[...NAV.filter((n) => !n.mobileTab), DISPLAY_LINK].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className="flex h-12 items-center gap-3 rounded-[10px] px-3 text-base hover:bg-muted"
              >
                <item.icon className="size-5 text-muted-foreground" /> {item.label}
              </Link>
            ))}
            <Link href="/patients/new" onClick={() => setMoreOpen(false)} className="flex h-12 items-center gap-3 rounded-[10px] px-3 text-base hover:bg-muted">
              <UserPlus className="size-5 text-muted-foreground" /> New patient
            </Link>
            <ThemeRow />
            <form action={signOut}>
              <button type="submit" className="flex h-12 w-full items-center gap-3 rounded-[10px] px-3 text-base text-danger hover:bg-muted">
                <LogOut className="size-5" /> Sign out
              </button>
            </form>
          </div>
        </SheetContent>
      </Sheet>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} isDoctor={user.isDoctor} />
    </div>
  );
}

function SideLink({ item, active, collapsed, onClick }: { item: NavItem; active?: boolean; collapsed: boolean; onClick?: () => void }) {
  const inner = (
    <>
      <item.icon className="size-5 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
      {/* Label stays in the accessibility tree when the rail shows icons only. */}
      <span className={cn("flex-1 truncate", collapsed ? "sr-only" : "max-lg:sr-only")}>{item.label}</span>
      {item.shortcut && (
        <kbd aria-hidden className={cn("font-mono text-[11px] text-subtle-foreground", collapsed ? "hidden" : "hidden lg:inline")}>{item.shortcut}</kbd>
      )}
    </>
  );
  const cls = cn(
    "flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors",
    active ? "bg-brand-subtle text-brand" : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
  );
  const el = onClick ? (
    <button type="button" onClick={onClick} className={cls}>{inner}</button>
  ) : (
    <Link href={item.href} className={cls} aria-current={active ? "page" : undefined}>{inner}</Link>
  );
  return (
    <Tooltip>
      <TooltipTrigger asChild>{el}</TooltipTrigger>
      <TooltipContent side="right" className={collapsed ? "" : "lg:hidden"}>{item.label}</TooltipContent>
    </Tooltip>
  );
}

function UserMenu({ user, initials, collapsed }: { user: ShellUser; initials: string; collapsed: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-[10px] p-1.5 text-left hover:bg-sidebar-accent">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-sm font-semibold text-brand">
          {initials}
        </span>
        <span className={cn("min-w-0 flex-1", collapsed ? "hidden" : "hidden lg:block")}>
          <span className="block truncate text-sm font-medium">{user.name}</span>
          <span className="block truncate text-caption text-subtle-foreground">{user.roleLabel}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="text-sm font-medium">{user.name}</div>
          <div className="text-caption text-muted-foreground">{user.roleLabel} · {user.clinicName}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <form action={signOut} className="w-full">
            <button type="submit" className="flex w-full items-center gap-2 text-danger">
              <LogOut className="size-4" /> Sign out
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeButton({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle dark mode"
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  );
}

function ThemeRow() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="flex h-12 items-center gap-3 rounded-[10px] px-3 text-base hover:bg-muted"
    >
      <Moon className="size-5 text-muted-foreground dark:hidden" />
      <Sun className="hidden size-5 text-muted-foreground dark:block" />
      Dark mode
    </button>
  );
}
