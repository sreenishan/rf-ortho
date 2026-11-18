import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/patterns/misc";
import { SettingsNav } from "./settings-nav";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader
        title="Settings"
        subtitle={user.role === "DOCTOR" ? "Clinic, letterhead, favourites, templates and team." : "Clinic details. Ask a doctor to change settings."}
      />
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)]">
        <SettingsNav isDoctor={user.role === "DOCTOR"} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
