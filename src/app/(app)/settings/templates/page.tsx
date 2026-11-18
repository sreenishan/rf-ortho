import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getClinicSettings } from "@/features/settings/queries";
import { TemplatesManager } from "./templates-manager";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const { ctx } = await requireUser(["DOCTOR"]);
  const { settings } = await getClinicSettings(ctx);
  const overrides = Object.fromEntries(Object.entries(settings.templateOverrides ?? {}).map(([k, v]) => [k, v.hiddenFields]));
  return <TemplatesManager overrides={overrides} />;
}
