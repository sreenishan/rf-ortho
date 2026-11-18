"use client";

import { createContext, useContext, useState } from "react";
import { ReceiptDialog } from "@/components/billing/receipt-dialog";
import type { FeeItem } from "@/features/billing/schema";
import type { ReceiptRow, UpcomingAppointment } from "@/features/billing/queries";
import { BookDialog } from "./book-dialog";
import { VisitsFeesCard } from "./visits-fees-card";
import { useIntegrations } from "@/components/integrations";

type Data = {
  patient: { id: string; name: string; consentWhatsApp: boolean };
  doctors: { id: string; name: string }[];
  defaultDoctorId?: string;
  suggestedFollowUp: string | null;
  fees: FeeItem[];
  todayAppt: { id: string; kind: string } | null;
  upcoming: UpcomingAppointment[];
  receipts: ReceiptRow[];
};

const Ctx = createContext<{ openBook: () => void; openReceipt: () => void } | null>(null);
export const useBilling = () => useContext(Ctx);

/** Book / receipt dialogs for the profile, opened from the header menu or the Appointments & fees card. */
export function BillingProvider({ data, children }: { data: Data; children: React.ReactNode }) {
  const [book, setBook] = useState(false);
  const [receipt, setReceipt] = useState(false);
  return (
    <Ctx.Provider value={{ openBook: () => setBook(true), openReceipt: () => setReceipt(true) }}>
      {children}
      {/* Mounted only while open so each opening starts fresh. */}
      {book && (
        <BookDialog open onOpenChange={setBook} patient={data.patient} doctors={data.doctors} defaultDoctorId={data.defaultDoctorId} suggestedFollowUp={data.suggestedFollowUp} />
      )}
      {receipt && (
        <ReceiptDialog
          open
          onOpenChange={setReceipt}
          patient={data.patient}
          appointmentId={data.todayAppt?.id ?? null}
          fees={data.fees}
          defaultFee={data.todayAppt?.kind === "FOLLOW_UP" ? "Follow-up consultation" : undefined}
          whatsAppAllowed={data.patient.consentWhatsApp}
        />
      )}
    </Ctx.Provider>
  );
}

export function BillingCard({ data }: { data: Pick<Data, "upcoming" | "receipts" | "patient"> }) {
  const b = useBilling();
  const live = useIntegrations();
  return (
    <VisitsFeesCard
      upcoming={data.upcoming}
      receipts={data.receipts}
      whatsAppAllowed={data.patient.consentWhatsApp && live.whatsapp}
      onBook={() => b?.openBook()}
      onReceipt={() => b?.openReceipt()}
    />
  );
}
