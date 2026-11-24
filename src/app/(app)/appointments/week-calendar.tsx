"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarX2, Clock } from "lucide-react";
import type { CalendarAppt, CalendarWeek } from "@/features/appointments/calendar";
import { cancelAppointment, setAppointmentStatus } from "@/features/appointments/actions";
import { EmptyState, Pill, ageSex, type Tone } from "@/components/patterns/misc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });
const dayNum = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
const d = (ymd: string) => new Date(`${ymd}T00:00:00Z`);

const KIND: Record<CalendarAppt["kind"], string> = { WALK_IN: "Walk-in", SCHEDULED: "Appointment", FOLLOW_UP: "Follow-up" };
const STATUS: Record<CalendarAppt["status"], { label: string; tone: Tone }> = {
  BOOKED: { label: "Booked", tone: "brand" },
  WAITING: { label: "Waiting", tone: "warning" },
  IN_CONSULT: { label: "In consult", tone: "brand" },
  DONE: { label: "Seen", tone: "success" },
  NO_SHOW: { label: "No-show", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

/** Week of appointments: seven columns from laptop width, a day-by-day agenda below that. */
export function WeekCalendar({ week, showDoctor }: { week: CalendarWeek; showDoctor: boolean }) {
  const total = week.days.reduce((n, x) => n + x.appts.length, 0);
  if (total === 0) {
    return (
      <div className="surface">
        <EmptyState icon={CalendarX2} title="No appointments this week">
          Book a visit with <b>Book appointment</b>, or from a patient’s record.
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      {/* Laptop and up: 7 columns */}
      <div className="hidden gap-2 lg:grid lg:grid-cols-7">
        {week.days.map(({ day, appts }) => {
          const isToday = day === week.today;
          return (
            <section key={day} aria-label={longDay.format(d(day))} className={cn("surface flex min-h-64 min-w-0 flex-col", isToday && "ring-2 ring-brand/40")}>
              <header className="flex items-baseline justify-between gap-2 border-b px-3 py-2.5">
                <span className={cn("text-sm font-semibold", isToday && "text-brand")}>
                  {weekday.format(d(day))} <span className="num font-normal text-muted-foreground">{dayNum.format(d(day))}</span>
                </span>
                {appts.length > 0 && <span className="num text-caption text-muted-foreground">{appts.length}</span>}
              </header>
              <ol className="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5 p-1.5">
                {appts.map((a) => (
                  <li key={a.id} className="min-w-0">
                    <ApptCard a={a} today={week.today} showDoctor={showDoctor} compact />
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>

      {/* Phones and tablets: agenda */}
      <div className="grid gap-4 lg:hidden">
        {week.days.map(({ day, appts }) => (
          <section key={day} aria-label={longDay.format(d(day))} className="min-w-0">
            <h2 className={cn("mb-2 text-sm font-semibold", day === week.today && "text-brand")}>
              {longDay.format(d(day))}
              {day === week.today && " · Today"}
              <span className="num ml-2 font-normal text-muted-foreground">{appts.length || "No appointments"}</span>
            </h2>
            {appts.length > 0 && (
              <ol className="surface divide-y">
                {appts.map((a) => (
                  <li key={a.id}>
                    <ApptCard a={a} today={week.today} showDoctor={showDoctor} />
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

function ApptCard({ a, today, showDoctor, compact }: { a: CalendarAppt; today: string; showDoctor: boolean; compact?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const st = STATUS[a.status];
  const canCancel = a.status === "BOOKED" && a.day > today;

  const cancel = () =>
    start(async () => {
      const res = await cancelAppointment(a.id);
      if (!res.ok) return void toast.error(res.error);
      router.refresh();
      toast.success(`Cancelled · ${a.patient.name}`, {
        action: {
          label: "Undo",
          onClick: async () => {
            const undo = await setAppointmentStatus(a.id, "BOOKED");
            if (!undo.ok) toast.error(undo.error);
            router.refresh();
          },
        },
      });
    });

  return (
    <div className={cn("min-w-0", compact ? "rounded-lg border bg-card p-2" : "px-4 py-3", pending && "opacity-60")}>
      <div className="flex items-center gap-1.5 text-caption text-muted-foreground">
        {a.slotAt ? (
          <span className="num inline-flex shrink-0 items-center gap-1 font-semibold whitespace-nowrap text-foreground">
            <Clock className="size-3.5 shrink-0" aria-hidden /> {time.format(new Date(a.slotAt))}
          </span>
        ) : (
          <span className="num shrink-0 font-semibold whitespace-nowrap text-foreground">Token {a.tokenNo}</span>
        )}
        <span aria-hidden>·</span>
        <span className="min-w-0 truncate">{KIND[a.kind]}</span>
      </div>
      <Link href={`/patients/${a.patient.id}`} className="mt-1 block text-sm font-semibold break-words hover:text-brand coarse:-my-1 coarse:py-2.5">
        {a.patient.name}
        <span className="num ml-1.5 font-normal whitespace-nowrap text-muted-foreground">{ageSex(a.patient.age, a.patient.sex)}</span>
      </Link>
      {a.reason && <p className="truncate text-caption text-muted-foreground">{a.reason}</p>}
      {showDoctor && <p className="truncate text-caption text-muted-foreground">{a.doctorName}</p>}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
        <Pill tone={st.tone} dot>{st.label}</Pill>
        {canCancel && (
          <Button variant="ghost" size="xs" className="-mr-1.5 text-muted-foreground hover:text-danger" onClick={cancel} disabled={pending} aria-label={`Cancel appointment for ${a.patient.name}`}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
