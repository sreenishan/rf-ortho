"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { QueueFeed } from "@/features/display/queries";
import { KioskFrame, useChime, usePoll } from "../kiosk";

export function QueueDisplay({ initial }: { initial: QueueFeed }) {
  const { data, offline } = usePoll("/api/display/feed?mode=queue", initial, 4000);
  const chime = useChime();
  const [called, setCalled] = useState<Record<string, boolean>>({});
  const prev = useRef<Record<string, number | null>>(Object.fromEntries(initial.doctors.map((d) => [d.id, d.nowServing?.token ?? null])));

  // Highlight + chime when a doctor calls a new token.
  useEffect(() => {
    const changed: string[] = [];
    for (const d of data.doctors) {
      const tok = d.nowServing?.token ?? null;
      if (tok !== null && prev.current[d.id] !== undefined && prev.current[d.id] !== tok) changed.push(d.id);
      prev.current[d.id] = tok;
    }
    if (!changed.length) return;
    chime.play();
    const on = setTimeout(() => setCalled((c) => ({ ...c, ...Object.fromEntries(changed.map((id) => [id, true])) })), 0);
    const off = setTimeout(() => setCalled((c) => ({ ...c, ...Object.fromEntries(changed.map((id) => [id, false])) })), 5200);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [data, chime]);

  const cols = Math.max(1, Math.min(3, data.doctors.length));

  return (
    <KioskFrame
      title="Token queue · टोकन"
      clinicName={data.clinicName}
      offline={offline}
      chime={chime}
      footer={
        <p className="tv-body text-center text-[var(--tv-muted)]">
          Please wait for your token to be called · कृपया अपने टोकन नंबर का इंतज़ार करें
        </p>
      }
    >
      {data.doctors.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <p className="tv-h1 text-[var(--tv-muted)]">OPD has not started yet</p>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-[repeat(var(--cols),minmax(0,1fr))] md:gap-[2vw]" style={{ "--cols": cols } as React.CSSProperties}>
          {data.doctors.map((d) => (
            <section
              key={d.id}
              aria-label={`${d.name} queue`}
              className={cn(
                "flex flex-col rounded-[1.4vw] border border-[var(--tv-line)] bg-[var(--tv-panel)] p-[2vw]",
                called[d.id] && "tv-called border-[var(--tv-accent)]",
              )}
            >
              <h2 className="tv-h2">{d.name}</h2>

              <div className="mt-[2vw]">
                <div className="tv-label">Now serving · अब बारी</div>
                {d.nowServing ? (
                  <>
                    <div className="tv-token mt-[0.6vw] text-[var(--tv-accent)]" aria-live="polite">
                      {d.nowServing.token}
                    </div>
                    <div className="tv-name mt-[0.8vw]">{d.nowServing.name}</div>
                  </>
                ) : (
                  <div className="tv-next mt-[1vw] text-[var(--tv-muted)]">—</div>
                )}
              </div>

              <div className="mt-auto pt-[2.4vw]">
                <div className="tv-label">Next · अगला</div>
                {d.next.length ? (
                  <ol className="mt-[0.8vw] grid grid-cols-2 gap-[1vw]">
                    {d.next.map((n, i) => (
                      <li
                        key={n.token}
                        className={cn("rounded-[0.9vw] border border-[var(--tv-line)] px-[1.2vw] py-[0.9vw]", i === 0 && "border-[var(--tv-accent)]/60")}
                      >
                        <div className="tv-next">{n.token}</div>
                        <div className="tv-small mt-[0.3vw] truncate text-[var(--tv-muted)]">{n.name}</div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="tv-body mt-[0.8vw] text-[var(--tv-muted)]">No one waiting</p>
                )}
                <p className="tv-small mt-[1.2vw] text-[var(--tv-muted)]">
                  {d.waiting} waiting · {d.seen} seen today
                </p>
              </div>
            </section>
          ))}
        </div>
      )}
    </KioskFrame>
  );
}
