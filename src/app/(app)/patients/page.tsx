import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listPatients } from "@/features/patients/queries";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/patterns/misc";
import { db } from "@/lib/scoped-db";
import { PatientsList } from "./patients-list";

export const metadata: Metadata = { title: "Patients" };

export default async function PatientsPage() {
  const { ctx } = await requireUser();
  const [initial, total] = await Promise.all([listPatients(ctx), db(ctx).patient.count()]);
  return (
    <>
      <PageHeader
        title="Patients"
        subtitle={<span className="num">{total} registered</span>}
        actions={
          <Button asChild className="md:hidden">
            <Link href="/patients/new"><UserPlus /> New patient</Link>
          </Button>
        }
      />
      <PatientsList initial={initial} />
    </>
  );
}
