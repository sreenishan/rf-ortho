import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getClinicSettings } from "@/features/settings/queries";
import { getFees } from "@/features/billing/queries";
import { ClinicForm } from "./clinic-form";
import { FeesForm } from "./fees-form";
import { DictationForm } from "./dictation-form";

export const metadata: Metadata = { title: "Clinic & letterhead" };

export default async function ClinicSettingsPage() {
  const { user, ctx } = await requireUser();
  const [clinic, fees] = await Promise.all([getClinicSettings(ctx), getFees(ctx)]);
  const initial = {
    name: clinic.name, tagline: clinic.tagline, address: clinic.address, phone: clinic.phone, email: clinic.email,
    hfrId: clinic.hfrId, footer: clinic.footer, accentHex: clinic.accentHex, logoUrl: clinic.logoUrl,
  };
  return (
    <div className="grid grid-cols-1 gap-5">
      <ClinicForm initial={initial} canEdit={user.role === "DOCTOR"} />
      {/* Same width as the form column (the letterhead preview sits to its right on wide screens). */}
      <div className="min-w-0 xl:mr-[440px]">
        <FeesForm initial={fees} canEdit={user.role === "DOCTOR"} />
        <div className="mt-5">
          <DictationForm initial={((clinic.settings as { dictation?: "device" | "cloud" | "off" }).dictation) ?? "device"} canEdit={user.role === "DOCTOR"} />
        </div>
      </div>
    </div>
  );
}
