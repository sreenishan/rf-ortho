import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { basePrisma } from "@/lib/db";
import { roleLabel } from "@/lib/rbac";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const { user } = await requireUser();
  const me = await basePrisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { username: true, email: true, mobile: true, passwordHash: true } });
  const rows: [string, string][] = [
    ["Name", user.name],
    ["Role", roleLabel[user.role]],
    ["Username", me.username ?? "Not set"],
    ["Email", me.email ?? "Not set"],
    ["Mobile", `+91 ${me.mobile}`],
  ];
  return (
    <div className="grid gap-5">
      <section className="surface min-w-0 p-4 md:p-6">
        <h2 className="text-base font-semibold">Your sign-in details</h2>
        <dl className="mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-y-3">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="kv-label max-sm:mt-2 sm:self-center">{k}</dt>
              <dd className="kv-value break-words">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
          {user.role === "DOCTOR"
            ? "To change your username, email or mobile, contact the RF Health Ortho team."
            : "To change your username, email or mobile, ask a doctor in your clinic (Settings → Users)."}
        </p>
      </section>
      <section className="surface min-w-0 p-4 md:p-6">
        <h2 className="text-base font-semibold">Change password</h2>
        {me.passwordHash ? (
          <ChangePasswordForm context={[user.name, me.email ?? "", me.mobile, me.username ?? ""]} />
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            You sign in with a mobile code and don’t have a password yet. To set one, sign out and use “Forgot password” on the sign-in page
            {me.username && me.email ? "." : " (your username and email need to be set first)."}
          </p>
        )}
      </section>
    </div>
  );
}
