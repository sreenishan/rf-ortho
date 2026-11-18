"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { bookAppointment } from "@/features/appointments/actions";
import { useIntegrations } from "@/components/integrations";

const IST_MS = 330 * 60_000;
/** IST calendar date `days` from today, as YYYY-MM-DD. */
const istDate = (days: number) => new Date(Date.now() + IST_MS + days * 86_400_000).toISOString().slice(0, 10);
const label = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const pretty = (ymd: string) => label.format(new Date(`${ymd}T00:00:00Z`));

export function BookDialog({
  open,
  onOpenChange,
  patient,
  doctors,
  defaultDoctorId,
  suggestedFollowUp,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patient: { id: string; name: string; consentWhatsApp: boolean };
  doctors: { id: string; name: string }[];
  defaultDoctorId?: string;
  /** From the last prescription's follow-up advice (YYYY-MM-DD), if still ahead. */
  suggestedFollowUp: string | null;
}) {
  const router = useRouter();
  const live = useIntegrations();
  const quick = [
    ...(suggestedFollowUp ? [{ value: suggestedFollowUp, label: `Advised follow-up · ${pretty(suggestedFollowUp)}` }] : []),
    { value: istDate(1), label: "Tomorrow" },
    { value: istDate(3), label: "In 3 days" },
    { value: istDate(7), label: "1 week" },
    { value: istDate(14), label: "2 weeks" },
    { value: istDate(30), label: "1 month" },
  ].filter((o, i, all) => all.findIndex((x) => x.value === o.value) === i);
  const [date, setDate] = useState(suggestedFollowUp ?? istDate(7));
  const [doctorId, setDoctorId] = useState(defaultDoctorId ?? doctors[0]?.id ?? "");
  const [time, setTime] = useState("");
  const [kind, setKind] = useState<"SCHEDULED" | "FOLLOW_UP">(suggestedFollowUp ? "FOLLOW_UP" : "SCHEDULED");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setError(undefined);
      const res = await bookAppointment({ patientId: patient.id, doctorId, date, time: time || null, kind, reason: reason || undefined });
      if (!res.ok) return setError(res.error);
      toast.success(`Booked ${pretty(date)} · token ${res.data.tokenNo}`, {
        description: !live.whatsapp ? "Remind the patient by phone the day before." : patient.consentWhatsApp ? "A WhatsApp reminder goes out the day before." : "No WhatsApp consent: remind by phone.",
      });
      onOpenChange(false);
      router.refresh();
    });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Book appointment"
      description={patient.name}
      footer={
        <Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending || !doctorId || !date}>
          {pending && <Loader2 className="animate-spin" />} Book {date ? pretty(date) : ""}
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="When">
          <ChipGroup aria-label="Quick dates" size="sm" options={quick} value={quick.some((q) => q.value === date) ? date : null} onChange={(v) => v && setDate(v)} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor="book-date">
            <Input id="book-date" type="date" value={date} min={istDate(1)} max={istDate(366)} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Time" htmlFor="book-time" optional hint="Leave empty for the token queue">
            <Input id="book-time" type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        {doctors.length > 1 && (
          <Field label="Doctor">
            <ChipGroup aria-label="Doctor" options={doctors.map((d) => ({ value: d.id, label: d.name }))} value={doctorId} onChange={(v) => v && setDoctorId(v)} />
          </Field>
        )}
        <Field label="Visit">
          <ChipGroup aria-label="Visit type" options={[{ value: "SCHEDULED", label: "New / review" }, { value: "FOLLOW_UP", label: "Follow-up" }]} value={kind} onChange={(v) => v && setKind(v as typeof kind)} />
        </Field>
        <Field label="Reason" htmlFor="book-reason" optional>
          <Input id="book-reason" value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Review X-ray, suture removal" />
        </Field>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      </div>
    </ResponsiveDialog>
  );
}
