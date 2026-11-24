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
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">Your sign-in details</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[140px_1fr]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-sm text-muted-foreground">{k}</dt>
              <dd className="break-words">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted-foreground">
          {user.role === "DOCTOR"
            ? "To change your username, email or mobile, contact the RF Health Ortho team."
            : "To change your username, email or mobile, ask a doctor in your clinic (Settings → Users)."}
        </p>
      </section>
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">Change password</h2>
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
