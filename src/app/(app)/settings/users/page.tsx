import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getUsers } from "@/features/settings/queries";
import { UsersManager } from "./users-manager";

export const metadata: Metadata = { title: "Users & roles" };

export default async function UsersPage() {
  const { user, ctx } = await requireUser(["DOCTOR"]);
  const users = await getUsers(ctx);
  return <UsersManager users={users} meId={user.id} />;
}
