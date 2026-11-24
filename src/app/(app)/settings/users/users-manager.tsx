"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, ShieldCheck, UserX, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSection, Field } from "@/components/patterns/field";
import { ChipGroup } from "@/components/patterns/chip-group";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { Pill } from "@/components/patterns/misc";
import { cn } from "@/lib/utils";
import { roleLabel } from "@/lib/rbac";
import { createUser, setUserActive, updateUser } from "@/features/settings/actions";
import { userSchema } from "@/features/settings/schema";
import type { UserRow } from "@/features/settings/queries";
import type { Role } from "@/generated/prisma/enums";

const ROLES: { value: Role; label: string }[] = [
  { value: "DOCTOR", label: "Doctor" },
  { value: "ASSISTANT", label: "Assistant" },
  { value: "FRONT_DESK", label: "Front desk" },
];

const PERMISSIONS: { label: string; roles: Role[] }[] = [
  { label: "Register patients, ABHA, token queue", roles: ["DOCTOR", "ASSISTANT", "FRONT_DESK"] },
  { label: "See clinical notes, imaging", roles: ["DOCTOR", "ASSISTANT"] },
  { label: "Draft consults, upload X-rays, checklists, implants", roles: ["DOCTOR", "ASSISTANT"] },
  { label: "Sign consults and op notes, advise surgery", roles: ["DOCTOR"] },
  { label: "Settings, letterhead, users", roles: ["DOCTOR"] },
  { label: "Patient access log (who opened a record)", roles: ["DOCTOR"] },
];

export function UsersManager({ users, meId }: { users: UserRow[]; meId: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<UserRow | "new" | null>(null);
  const [, start] = useTransition();

  const toggleActive = (u: UserRow) =>
    start(async () => {
      const res = await setUserActive(u.id, !u.active);
      if (!res.ok) return void toast.error(res.error);
      toast.success(u.active ? `${u.name} can no longer sign in` : `${u.name} re-activated`);
      router.refresh();
    });

  return (
    <div className="grid grid-cols-1 gap-5">
      <FormSection
        title="Team"
        description="People sign in with their mobile number (one-time code) or with a username and password: add a username and email, and they set their own password using “Forgot password”. A doctor’s username can only be changed by the RF Health Ortho team. Deactivated users keep their name on past records."
        aside={<Button size="sm" onClick={() => setEditing("new")}><Plus strokeWidth={1.75} /> Add user</Button>}
      >
        {/* One table at every width: phones fold role, mobile and reg. no. under the name; tablets and up get columns. */}
        <div className="relative overflow-x-auto rounded-[10px] border focus-visible:outline-2 focus-visible:outline-ring" tabIndex={0} role="region" aria-label="Team members">
          <table className="data-table">
            <caption className="sr-only">Team members</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col" className="max-md:hidden">Role</th>
                <th scope="col" className="max-md:hidden">Mobile</th>
                <th scope="col" className="max-lg:hidden">Reg. no.</th>
                <th scope="col" className="w-px text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={cn(!u.active && "bg-muted/50 text-muted-foreground")}>
                  <td className="py-2.5">
                    <div className="flex items-center gap-3">
                      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-subtle text-caption font-semibold text-navy">
                        {u.name.replace(/^Dr\.?\s*/, "").split(" ").map((w) => w[0]).slice(0, 2).join("")}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{u.name}</span>
                          {u.id === meId && <Pill tone="brand">You</Pill>}
                          {!u.active && <Pill dot>Inactive</Pill>}
                        </div>
                        <p className="num truncate text-caption text-muted-foreground md:hidden">
                          {roleLabel[u.role]} · ••{u.mobile.slice(-4)}{u.registrationNo ? ` · Reg. ${u.registrationNo}` : ""}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="max-md:hidden">{roleLabel[u.role]}</td>
                  <td className="num text-muted-foreground max-md:hidden">••{u.mobile.slice(-4)}</td>
                  <td className="num text-muted-foreground max-lg:hidden">{u.registrationNo ?? "—"}</td>
                  <td className="text-right">
                    <span className="inline-flex gap-1">
                      <Button size="icon-sm" variant="ghost" onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`}><Pencil strokeWidth={1.75} /></Button>
                      {u.id !== meId && (
                        <Button size="icon-sm" variant="ghost" onClick={() => toggleActive(u)} aria-label={u.active ? `Deactivate ${u.name}` : `Re-activate ${u.name}`}>
                          {u.active ? <UserX strokeWidth={1.75} /> : <UserCheck strokeWidth={1.75} />}
                        </Button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </FormSection>

      <FormSection title="What each role can do">
        {/* Focusable so keyboard users can scroll the table sideways on narrow screens. */}
        <div className="overflow-x-auto rounded-[10px] border focus-visible:outline-2 focus-visible:outline-ring" tabIndex={0} role="region" aria-label="Permissions by role">
          <table className="data-table min-w-[480px]">
            <thead>
              <tr>
                <th scope="col">Permission</th>
                {ROLES.map((r) => <th key={r.value} scope="col" className="text-center!">{r.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((p) => (
                <tr key={p.label}>
                  <td>{p.label}</td>
                  {ROLES.map((r) => (
                    <td key={r.value} className="text-center">
                      {p.roles.includes(r.value) ? <ShieldCheck className="mx-auto size-4 text-success" strokeWidth={1.75} aria-label="Allowed" /> : <span className="text-subtle-foreground" aria-label="Not allowed">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </FormSection>

      {editing && <UserDialog user={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function UserDialog({ user, onClose }: { user: UserRow | null; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({
    name: user?.name ?? "", mobile: user?.mobile ?? "", username: user?.username ?? "", email: user?.email ?? "", role: (user?.role ?? "ASSISTANT") as Role,
    qualifications: user?.qualifications ?? "", registrationNo: user?.registrationNo ?? "", hprId: user?.hprId ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  const save = () => {
    const parsed = userSchema.safeParse(f);
    if (!parsed.success) {
      const e: Record<string, string> = {};
      for (const i of parsed.error.issues) e[String(i.path[0])] ??= i.message;
      return setErrors(e);
    }
    start(async () => {
      const res = user ? await updateUser(user.id, f) : await createUser(f);
      if (!res.ok) return void toast.error(res.error);
      toast.success(user ? "User updated" : `${f.name} added. They can sign in with ${f.mobile.slice(0, 2)}••••${f.mobile.slice(-2)}.`);
      onClose();
      router.refresh();
    });
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={user ? "Edit user" : "Add user"}
      footer={<Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button>}
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="Role"><ChipGroup options={ROLES} value={f.role} onChange={(v) => v && set("role", v)} /></Field>
        <Field label="Full name" htmlFor="u-name" error={errors.name}>
          <Input id="u-name" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={f.role === "DOCTOR" ? "Dr. First Last" : ""} />
        </Field>
        <Field label="Mobile (sign-in)" htmlFor="u-mobile" error={errors.mobile}>
          <Input id="u-mobile" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))} className="num" />
        </Field>
        <Field label="Username (for password sign-in)" htmlFor="u-username" error={errors.username} optional>
          <Input id="u-username" autoCapitalize="none" spellCheck={false} autoComplete="off" value={f.username ?? ""} disabled={!!user && user.role === "DOCTOR" && !!user.username} onChange={(e) => set("username", e.target.value)} />
        </Field>
        <Field label="Email (for password sign-in)" htmlFor="u-email" error={errors.email} optional>
          <Input id="u-email" type="email" inputMode="email" autoComplete="off" value={f.email ?? ""} onChange={(e) => set("email", e.target.value)} />
        </Field>
        {f.role === "DOCTOR" && (
          <>
            <Field label="Qualifications" htmlFor="u-qual" optional hint="Printed on prescriptions."><Input id="u-qual" value={f.qualifications} onChange={(e) => set("qualifications", e.target.value)} placeholder="MS (Ortho)" /></Field>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="Medical council reg. no." htmlFor="u-reg" optional><Input id="u-reg" value={f.registrationNo} onChange={(e) => set("registrationNo", e.target.value)} /></Field>
              <Field label="HPR ID (ABDM)" htmlFor="u-hpr" optional><Input id="u-hpr" value={f.hprId} onChange={(e) => set("hprId", e.target.value)} className="num" /></Field>
            </div>
          </>
        )}
      </div>
    </ResponsiveDialog>
  );
}
