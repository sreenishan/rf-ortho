import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/scoped-db";
import { addDays } from "@/lib/dates";
import { getWeek, weekStartFrom } from "@/features/appointments/calendar";
import { PageHeader } from "@/components/patterns/misc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { WeekCalendar } from "./week-calendar";
import { BookFromCalendar } from "./book-from-calendar";

export const metadata: Metadata = { title: "Appointments" };

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const range = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const rangeY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ week?: string; doctor?: string }> }) {
  const { ctx, user } = await requireUser();
  const sp = await searchParams;
  const doctors = await db(ctx).user.findMany({
    where: { role: "DOCTOR", active: true, deletedAt: null },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  // Doctors see their own diary by default; "all" shows the whole clinic.
  const doctorParam = sp.doctor === "all" ? undefined : doctors.find((d) => d.id === sp.doctor)?.id;
  const doctorId = sp.doctor === undefined && user.role === "DOCTOR" ? user.id : doctorParam;
  const filter = doctorId ?? "all";

  const start = weekStartFrom(sp.week);
  const week = await getWeek(ctx, start, doctorId);
  const total = week.days.reduce((n, d) => n + d.appts.length, 0);
  const href = (w: Date | null, doc: string = filter) => {
    const q = new URLSearchParams();
    if (w) q.set("week", ymd(w));
    q.set("doctor", doc);
    return `/appointments?${q}`;
  };
  const end = addDays(start, 6);

  return (
    <div className="mx-auto w-full max-w-[1600px]">
      <PageHeader
        title="Appointments"
        subtitle={<>{range.format(start)} – {rangeY.format(end)} · <span className="num">{total}</span> booked</>}
        actions={
          <BookFromCalendar doctors={doctors} defaultDoctorId={user.role === "DOCTOR" ? user.id : doctorId ?? doctors[0]?.id} />
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" role="group" aria-label="Week">
          <Button asChild variant="outline" size="icon" aria-label="Previous week">
            <Link href={href(addDays(start, -7))}><ChevronLeft /></Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={href(null)}>This week</Link>
          </Button>
          <Button asChild variant="outline" size="icon" aria-label="Next week">
            <Link href={href(addDays(start, 7))}><ChevronRight /></Link>
          </Button>
        </div>
        {doctors.length > 1 && (
          <nav aria-label="Doctor" className="flex flex-wrap items-center gap-1.5 md:ml-auto">
            {[{ id: "all", name: "All doctors" }, ...doctors].map((d) => {
              const on = filter === d.id;
              return (
                <Link
                  key={d.id}
                  href={href(start, d.id)}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium coarse:h-11",
                    on ? "border-brand/50 bg-brand-subtle text-brand" : "bg-card text-foreground hover:bg-muted",
                  )}
                >
                  {d.name}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      <WeekCalendar week={week} showDoctor={!doctorId && doctors.length > 1} />
    </div>
  );
}
