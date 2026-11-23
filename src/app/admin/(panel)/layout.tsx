import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin-session";
import { adminSignOut } from "@/features/admin/actions";
import { Logo } from "@/components/shell/logo";

export const metadata = { robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-dvh bg-muted/60">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-gutter">
          <Link href="/admin" className="flex items-center gap-3">
            <Logo />
            <span className="leading-tight">
              <span className="block font-semibold">RF Health Ortho</span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" aria-hidden /> Platform admin
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-muted-foreground sm:inline">{admin.name}</span>
            <form action={adminSignOut}>
              <button type="submit" className="flex min-h-11 items-center gap-2 rounded-[10px] px-3 hover:bg-muted">
                <LogOut className="size-4" aria-hidden /> Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-gutter py-6">{children}</main>
    </div>
  );
}
