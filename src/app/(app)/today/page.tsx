import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ClipboardCheck, HeartPulse, Hourglass, IndianRupee, Stethoscope, UserCheck } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getTodayData, type FollowUpRow, type SurgeryRow } from "@/features/today/queries";
import { getClinicSetup } from "@/features/today/setup";
import { SetupCard } from "./setup-card";
import { formatDayShort, formatToday, istDay, relativeDays } from "@/lib/dates";
import { FOLLOW_UP_LABEL } from "@/clinical/procedures";
import { SectionCard } from "@/components/patterns/section-card";
import { EmptyState, PageHeader, Pill, Progress, SIDE_SHORT, StatTile, ageSex, type Tone } from "@/components/patterns/misc";
import { AutoRefresh } from "@/components/patterns/auto-refresh";
import { QueueBoard } from "./queue-board";
import { getFees, todayCollections } from "@/features/billing/queries";
import { formatInr } from "@/lib/money";
import { PAYMENT_MODE_LABEL } from "@/features/billing/schema";
import { AddToQueueButton } from "./add-to-queue";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Today" };

function greeting() {
  const h = new Date(Date.now() + 330 * 60_000).getUTCHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function TodayPage() {
  const { user, ctx } = await requireUser();
  const [data, fees, collections, setup] = await Promise.all([
    getTodayData(ctx), getFees(ctx), todayCollections(ctx), user.role === "DOCTOR" ? getClinicSetup(ctx) : Promise.resolve(null),
  ]);

  const mine = user.role === "DOCTOR" ? data.queue.filter((q) => q.doctorId === user.id) : data.queue;
  const waiting = mine.filter((q) => q.status === "WAITING").length;
  const seen = mine.filter((q) => q.status === "DONE").length;
  const today = istDay().getTime();
  const surgeriesToday = data.surgeries.filter((s) => s.plannedDate && new Date(s.plannedDate).getTime() === today).length;
  const overdue = data.followUps.filter((f) => new Date(f.dueOn).getTime() < today).length;
  const parts = user.name.replace(/^Dr\.?\s*/, "").split(" ");

  return (
    <>
      <AutoRefresh intervalMs={20_000} />
      <PageHeader
        title={`${greeting()}, ${user.role === "DOCTOR" ? `Dr. ${parts.at(-1)}` : parts[0]}`}
        subtitle={formatToday()}
      />
      {setup && <SetupCard steps={setup} />}

      <div className="mb-5 grid grid-cols-2 gap-3 md:mb-6 md:gap-4 lg:grid-cols-5">
        <StatTile label="Waiting" value={waiting} icon={Hourglass} tone={waiting > 6 ? "warning" : "neutral"} hint={user.role === "DOCTOR" ? "In your queue" : "All doctors"} />
        <StatTile label="Seen today" value={seen} icon={UserCheck} tone="success" hint={`of ${mine.length} tokens`} />
        <StatTile label="Surgeries" value={surgeriesToday} icon={Stethoscope} tone="brand" hint={`${data.surgeries.length} this week`} />
        <StatTile label="Follow-ups due" value={data.followUps.length} icon={CalendarClock} tone={overdue ? "danger" : "neutral"} hint={overdue ? `${overdue} overdue` : "Next 7 days"} />
        <div className="col-span-2 lg:col-span-1">
          <StatTile
            label="Collected today"
            value={formatInr(collections.totalInr)}
            icon={IndianRupee}
            tone="neutral"
            hint={collections.count ? `${collections.count} receipts · ${Object.entries(collections.byMode).map(([m, v]) => `${PAYMENT_MODE_LABEL[m as keyof typeof PAYMENT_MODE_LABEL]} ${formatInr(v)}`).join(" · ")}` : "No receipts yet"}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <QueueBoard rows={data.queue} role={user.role} userId={user.id} doctors={data.doctors} renderedAt={data.renderedAt} fees={fees} paidAppointmentIds={collections.paidAppointmentIds} />

        <div className="grid min-w-0 grid-cols-1 gap-4 md:gap-5">
          <SectionCard
            title="Upcoming surgeries"
            count={data.surgeries.length}
            action={
              <Button asChild variant="ghost" size="sm" className="text-brand hover:text-brand">
                <Link href="/surgeries">Open board</Link>
              </Button>
            }
          >
            {data.surgeries.length === 0 ? (
              <EmptyState icon={Stethoscope} title="No surgeries this week" />
            ) : (
              <ul className="divide-y">{data.surgeries.map((s) => <SurgeryItem key={s.id} s={s} today={today} />)}</ul>
            )}
          </SectionCard>

          <SectionCard title="Pending pre-op checklists" count={data.preOp.length} className="xl:hidden">
            <PreOpList rows={data.preOp} />
          </SectionCard>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 md:gap-5 lg:col-span-2 xl:col-span-1">
          <SectionCard title="Post-op follow-ups" count={data.followUps.length}>
            {data.followUps.length === 0 ? (
              <EmptyState icon={HeartPulse} title="No follow-ups due" />
            ) : (
              <ul className="divide-y">{data.followUps.map((f) => <FollowUpItem key={f.id} f={f} today={today} />)}</ul>
            )}
          </SectionCard>
          <SectionCard title="Pending pre-op checklists" count={data.preOp.length} className="hidden xl:block">
            <PreOpList rows={data.preOp} />
          </SectionCard>
        </div>
      </div>

      {/* Sticky primary action on phones */}
      <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-30 px-4 pb-3 md:hidden">
        <AddToQueueButton
          doctors={data.doctors}
          defaultDoctorId={user.role === "DOCTOR" ? user.id : data.doctors[0]?.id}
          className="h-12! w-full text-base shadow-float"
        />
      </div>
    </>
  );
}

function SurgeryItem({ s, today }: { s: SurgeryRow; today: number }) {
  const isToday = s.plannedDate && new Date(s.plannedDate).getTime() === today;
  const tone: Tone = s.checklist.pct === 100 ? "success" : s.checklist.pct >= 60 ? "warning" : "danger";
  return (
    <li>
      <Link href={`/surgeries/${s.id}`} className="flex gap-3 px-4 py-2.5 hover:bg-muted/50 md:px-5">
        <div className="w-14 shrink-0 text-center">
          <div className={isToday ? "num text-sm font-semibold text-brand" : "num text-sm font-medium"}>
            {s.plannedDate ? relativeDays(new Date(s.plannedDate)) : "TBD"}
          </div>
          {s.plannedDate && !isToday && <div className="num text-caption text-subtle-foreground">{formatDayShort(new Date(s.plannedDate))}</div>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="truncate font-semibold">{s.patient.name}</span>
            <span className="num text-sm text-muted-foreground">{ageSex(s.patient.age, s.patient.sex)}</span>
          </div>
          <div className="truncate text-sm text-muted-foreground">
            {s.procedureName}{SIDE_SHORT[s.side] ? ` · ${SIDE_SHORT[s.side]}` : ""} · {s.hospital}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Progress value={s.checklist.pct} tone={tone} label="Pre-op checklist" />
            <span className="num shrink-0 text-caption text-muted-foreground">{s.checklist.done}/{s.checklist.total}</span>
          </div>
        </div>
      </Link>
    </li>
  );
}

function FollowUpItem({ f, today }: { f: FollowUpRow; today: number }) {
  const due = new Date(f.dueOn).getTime();
  const tone: Tone = due < today ? "danger" : due === today ? "warning" : "neutral";
  return (
    <li>
      <Link href={`/surgeries/${f.caseId}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-muted/50 md:px-5">
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{f.patient.name}</div>
          <div className="truncate text-sm text-muted-foreground">
            {FOLLOW_UP_LABEL[f.kind]} · {f.procedureName}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Pill tone={tone} dot>{due < today ? `Overdue · ${formatDayShort(new Date(f.dueOn))}` : relativeDays(new Date(f.dueOn))}</Pill>
          {f.status === "REMINDED" && <span className="text-caption text-subtle-foreground">Reminder sent</span>}
        </div>
      </Link>
    </li>
  );
}

function PreOpList({ rows }: { rows: SurgeryRow[] }) {
  if (!rows.length) return <EmptyState icon={ClipboardCheck} title="All checklists complete" />;
  return (
    <ul className="divide-y">
      {rows.map((s) => (
        <li key={s.id}>
          <Link href={`/surgeries/${s.id}`} className="block px-4 py-2.5 hover:bg-muted/50 md:px-5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-semibold">{s.patient.name}</span>
              <span className="num shrink-0 text-sm text-muted-foreground">{s.checklist.pct}%</span>
            </div>
            <div className="truncate text-sm text-muted-foreground">
              {s.procedureName} · {s.plannedDate ? `planned ${formatDayShort(new Date(s.plannedDate))}` : "date not set"}
            </div>
            <Progress value={s.checklist.pct} tone={s.checklist.pct >= 60 ? "warning" : "danger"} className="mt-2" label="Checklist progress" />
            {s.checklist.pending.length > 0 && (
              <p className="mt-2 line-clamp-1 text-caption text-muted-foreground">
                Pending: {s.checklist.pending.slice(0, 3).join(", ")}
                {s.checklist.pending.length > 3 && ` +${s.checklist.pending.length - 3}`}
              </p>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
