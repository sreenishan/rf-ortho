import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/scoped-db";
import { PageHeader } from "@/components/patterns/misc";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "New patient" };

export default async function NewPatientPage() {
  const { user, ctx } = await requireUser();
  const d = db(ctx);
  const [doctors, clinic] = await Promise.all([
    d.user.findMany({ where: { role: "DOCTOR", active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    d.clinic.findFirst({ select: { address: true } }),
  ]);
  // Default city from the clinic address ("…, Pune 411038" → "Pune").
  const city = clinic?.address.match(/,\s*([A-Za-z .-]+?)\s+\d{6}\s*$/)?.[1] ?? "";
  const defaultDoctorId = user.role === "DOCTOR" ? user.id : doctors[0]?.id ?? "";

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <PageHeader title="New patient" subtitle="Mobile first. Everything except consent can be completed later." />
      <RegisterForm doctors={doctors} defaultDoctorId={defaultDoctorId} defaultCity={city} />
    </div>
  );
}
