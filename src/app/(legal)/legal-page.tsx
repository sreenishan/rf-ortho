import Link from "next/link";
import { Logo } from "@/components/shell/logo";

/** Plain reading layout for the Terms and Privacy pages (public, linked from sign-up). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh px-gutter py-8 pt-safe pb-safe">
      <article className="surface mx-auto max-w-2xl p-6 sm:p-10">
        <Link href="/login" className="mb-6 flex w-fit items-center gap-3 rounded-md">
          <Logo />
          <span className="font-semibold">RF Health Ortho</span>
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Last updated {updated}</p>
        <div className="mt-6 grid gap-4 border-t pt-6 text-sm leading-relaxed [&_h2]:mt-2 [&_h2]:text-base [&_h2]:font-semibold [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
      </article>
    </main>
  );
}
