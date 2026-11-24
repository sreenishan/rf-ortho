import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin-session";
import { adminSignOut } from "@/features/admin/actions";
import { Logo } from "@/components/shell/logo";

export const metadata = { robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] md:pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="glass mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-2xl px-4 md:h-16 md:px-5">
          <Link href="/admin" className="flex min-w-0 items-center gap-3 rounded-md">
            <Logo />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold">RF Health Ortho</span>
              <span className="flex items-center gap-1 text-caption text-muted-foreground">
                <ShieldCheck className="size-3.5 text-brand" strokeWidth={1.75} aria-hidden /> Platform admin
              </span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2 text-sm">
            <span className="hidden font-medium text-foreground sm:inline">{admin.name}</span>
            <span aria-hidden className="hidden h-5 w-px bg-border sm:block" />
            <form action={adminSignOut}>
              <button type="submit" className="flex min-h-11 items-center gap-2 rounded-md px-3 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-9">
                <LogOut className="size-4" strokeWidth={1.75} aria-hidden /> Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-gutter pt-4 pb-10 md:pt-6">{children}</main>
    </div>
  );
}
