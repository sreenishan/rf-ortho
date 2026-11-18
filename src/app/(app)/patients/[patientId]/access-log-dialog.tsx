"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { getAccessLog, type AccessEntry } from "@/features/audit/actions";

const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

export function AccessLogDialog({ open, onOpenChange, patientId }: { open: boolean; onOpenChange: (o: boolean) => void; patientId: string }) {
  const [entries, setEntries] = useState<AccessEntry[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const load = (before?: string) =>
    start(async () => {
      const res = await getAccessLog(patientId, before);
      if (!res.ok) return void toast.error(res.error);
      setEntries((prev) => (before && prev ? [...prev, ...res.data.entries] : res.data.entries));
      setCursor(res.data.nextCursor);
    });

  // Mounted only while open (see ProfileActions), so each opening fetches fresh entries.
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  const days = new Map<string, AccessEntry[]>();
  for (const e of entries ?? []) {
    const k = dayFmt.format(new Date(e.at));
    days.set(k, [...(days.get(k) ?? []), e]);
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Access log"
      description="Everyone who opened, changed, printed, shared or exported this record. Opening this log is logged too."
    >
      {!entries ? (
        <p className="flex items-center gap-2 py-6 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</p>
      ) : !entries.length ? (
        <p className="py-6 text-muted-foreground">No activity recorded yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {[...days].map(([day, list]) => (
            <section key={day} aria-label={day}>
              <h3 className="eyebrow mb-1.5">{day}</h3>
              <ol className="divide-y rounded-[10px] border">
                {list.map((e) => (
                  <li key={e.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 px-3 py-2 text-sm">
                    <time dateTime={e.at} className="num text-muted-foreground">{timeFmt.format(new Date(e.at))}</time>
                    <div className="min-w-0">
                      <p className="break-words">
                        <span className="font-medium">{e.actor}</span>
                        {e.role && <span className="text-muted-foreground"> · {e.role}</span>}
                      </p>
                      <p className="break-words text-muted-foreground">
                        {e.what}
                        {e.fields.length > 0 && <> ({e.fields.join(", ")})</>}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {cursor && (
            <Button variant="outline" onClick={() => load(cursor)} disabled={pending} className="justify-self-start">
              {pending && <Loader2 className="animate-spin" />} Show older
            </Button>
          )}
        </div>
      )}
    </ResponsiveDialog>
  );
}
