"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Braces, CalendarPlus, Download, FileImage, History, ImagePlus, ReceiptIndianRupee, Link2, Loader2, MoreHorizontal, Pencil, Play, Scissors, ShieldCheck, ShieldPlus, Ticket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Pill } from "@/components/patterns/misc";
import { addToQueue } from "@/features/appointments/actions";
import { exportPatientData, linkAbha, startConsultForPatient } from "@/features/patients/actions";
import { exportFhirBundles, linkRecordsToAbha } from "@/features/abdm/actions";
import type { PatientProfile } from "@/features/patients/queries";
import { AbhaDialog } from "../new/abha-dialog";
import { EditPatientDialog } from "./edit-patient-dialog";
import { ConsentDialog } from "./consent-dialog";
import { AccessLogDialog } from "./access-log-dialog";
import { useBilling } from "./billing-provider";
import { useIntegrations } from "@/components/integrations";

export function ProfileActions({
  profile,
  role,
  userId,
}: {
  profile: PatientProfile;
  role: "DOCTOR" | "ASSISTANT" | "FRONT_DESK";
  userId: string;
}) {
  const router = useRouter();
  const { patient, todayAppt, doctors } = profile;
  const [pending, start] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [abhaOpen, setAbhaOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const billing = useBilling();
  const live = useIntegrations();
  const clinical = role !== "FRONT_DESK";

  const consult = () =>
    start(async () => {
      const res = await startConsultForPatient(patient.id);
      if (!res.ok) return void toast.error(res.error);
      router.push(`/consult/${res.data.encounterId}`);
    });

  const giveToken = () =>
    start(async () => {
      const doctorId = role === "DOCTOR" ? userId : doctors[0]?.id;
      if (!doctorId) return void toast.error("No doctor available");
      const res = await addToQueue({ patientId: patient.id, doctorId });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Token ${res.data.tokenNo} · ${patient.name}`);
      router.refresh();
    });

  const saveJson = (data: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const download = () =>
    start(async () => {
      const res = await exportPatientData(patient.id);
      if (!res.ok) return void toast.error(res.error);
      saveJson(res.data, `${patient.uhid}-record.json`);
      toast.success("Record downloaded. The export is logged.");
    });

  const downloadFhir = () =>
    start(async () => {
      const res = await exportFhirBundles(patient.id);
      if (!res.ok) return void toast.error(res.error);
      saveJson(res.data, `${patient.uhid}-fhir-r4.json`);
      toast.success(`${res.data.bundles.length} FHIR documents downloaded. The export is logged.`);
    });

  const linkRecords = () =>
    start(async () => {
      const res = await linkRecordsToAbha(patient.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${res.data.linked} records linked to ABHA`, { description: "The patient can now see them in their ABHA app." });
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {todayAppt ? (
          <Pill tone="brand" className="num h-9 px-3 text-sm">
            <Ticket className="size-4" /> Token {todayAppt.tokenNo}
          </Pill>
        ) : (
          <Button variant="outline" size="sm" onClick={giveToken} disabled={pending}>
            <Ticket /> Give token
          </Button>
        )}
        {clinical && (
          <Button size="sm" onClick={consult} disabled={pending} className="max-md:hidden">
            {pending ? <Loader2 className="animate-spin" /> : <Play />} Start consult
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" onClick={() => setEditOpen(true)} aria-label="Edit patient details">
          <Pencil />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="More patient actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="text-caption text-subtle-foreground">Patient</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => setEditOpen(true)}><Pencil /> Edit details</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setConsentOpen(true)}><ShieldCheck /> Consent &amp; privacy</DropdownMenuItem>
            {live.abdm && !patient.abhaNumber && <DropdownMenuItem onSelect={() => setAbhaOpen(true)}><ShieldPlus /> Link ABHA</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => billing?.openBook()}><CalendarPlus /> Book appointment</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => billing?.openReceipt()}><ReceiptIndianRupee /> New receipt</DropdownMenuItem>
            {clinical && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-caption text-subtle-foreground">Clinical</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => router.push(`/patients/${patient.id}/imaging?upload=1`)}><ImagePlus /> Add imaging</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push(`/patients/${patient.id}/imaging`)}><FileImage /> X-rays &amp; compare</DropdownMenuItem>
                <DropdownMenuItem disabled><Scissors /> Advise surgery (from a consult)</DropdownMenuItem>
                {live.abdm && patient.abhaNumber && <DropdownMenuItem onSelect={linkRecords}><Link2 /> Link records to ABHA</DropdownMenuItem>}
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={download}><Download /> Download record (JSON)</DropdownMenuItem>
            {clinical && <DropdownMenuItem onSelect={downloadFhir}><Braces /> Download FHIR R4 (ABDM)</DropdownMenuItem>}
            {role === "DOCTOR" && <DropdownMenuItem onSelect={() => setLogOpen(true)}><History /> Access log</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Sticky primary action on phones */}
      {clinical && (
        <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-30 px-4 pb-3 md:hidden">
          <Button onClick={consult} disabled={pending} className="h-12! w-full rounded-xl text-base shadow-float">
            {pending ? <Loader2 className="animate-spin" /> : <Play />} Start consult
          </Button>
        </div>
      )}

      {role === "DOCTOR" && logOpen && <AccessLogDialog open={logOpen} onOpenChange={setLogOpen} patientId={patient.id} />}
      <EditPatientDialog open={editOpen} onOpenChange={setEditOpen} patient={patient} />
      <ConsentDialog open={consentOpen} onOpenChange={setConsentOpen} patient={patient} onLinkAbha={() => { setConsentOpen(false); setAbhaOpen(true); }} />
      <AbhaDialog
        open={abhaOpen}
        onOpenChange={setAbhaOpen}
        demographics={{ name: patient.name, sex: patient.sex as "MALE", yearOfBirth: patient.dob ? Number(patient.dob.slice(0, 4)) : null, mobile: patient.mobile }}
        onLinked={async (l) => {
          const res = await linkAbha(patient.id, { abhaNumber: l.abhaNumber, abhaAddress: l.abhaAddress, linkToken: l.linkToken });
          if (!res.ok) return void toast.error(res.error);
          toast.success("ABHA linked");
          router.refresh();
        }}
      />
    </>
  );
}
