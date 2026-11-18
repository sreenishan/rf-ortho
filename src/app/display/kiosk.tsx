"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Maximize, Minimize, Volume2, VolumeX, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** Poll a JSON feed. Keeps the last good data on screen when the network blips. */
export function usePoll<T>(url: string, initial: T, intervalMs = 5000) {
  const router = useRouter();
  const [data, setData] = useState<T>(initial);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const json = (await res.json()) as T;
        if (alive) {
          setData(json);
          setOffline(false);
        }
      } catch {
        if (alive) setOffline(true);
      }
    };
    const id = setInterval(tick, intervalMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [url, intervalMs, router]);
  return { data, offline };
}

/** Two soft tones (WebAudio — no audio file). Browsers allow sound only after a tap, hence the toggle. */
export function useChime() {
  const ctxRef = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  const enable = useCallback(async () => {
    ctxRef.current ??= new AudioContext();
    await ctxRef.current.resume();
    setEnabled(true);
  }, []);
  const disable = useCallback(() => setEnabled(false), []);
  const play = useCallback(() => {
    const ac = ctxRef.current;
    if (!enabled || !ac) return;
    [660, 880].forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = f;
      o.type = "sine";
      const t = ac.currentTime + i * 0.28;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.25, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.65);
    });
  }, [enabled]);
  return { enabled, enable, disable, play };
}

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000 * 15);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  if (!now) return null;
  return (
    <div className="text-right">
      <div className="tv-h1">{now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" })}</div>
      <div className="tv-small text-[var(--tv-muted)]">
        {now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}
      </div>
    </div>
  );
}

/**
 * Full-screen kiosk frame: clinic header + clock, screen wake lock, and controls that appear on
 * pointer movement and hide again after a few seconds (no small controls left on a TV).
 */
export function KioskFrame({
  title,
  clinicName,
  offline,
  chime,
  children,
  footer,
}: {
  title: string;
  clinicName: string;
  offline: boolean;
  chime?: ReturnType<typeof useChime>;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const [controls, setControls] = useState(true);
  const [fs, setFs] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const poke = useCallback(() => {
    setControls(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControls(false), 4000);
  }, []);

  useEffect(() => {
    hideTimer.current = setTimeout(() => setControls(false), 4000);
    window.addEventListener("pointermove", poke);
    window.addEventListener("keydown", poke);
    const onFs = () => setFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.removeEventListener("pointermove", poke);
      window.removeEventListener("keydown", poke);
      document.removeEventListener("fullscreenchange", onFs);
      clearTimeout(hideTimer.current);
    };
  }, [poke]);

  // Keep the TV / tablet from sleeping while the display is open.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock?.request("screen");
      } catch {
        /* not supported or not allowed: fine */
      }
    };
    void acquire();
    const onVis = () => document.visibilityState === "visible" && acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release();
    };
  }, []);

  const toggleFs = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());

  return (
    <div className={cn("tv flex min-h-dvh flex-col", !controls && "cursor-none")}>
      <header className="flex items-center justify-between gap-6 border-b border-[var(--tv-line)] px-[3vw] py-[1.6vw]">
        <div>
          <div className="tv-h1">{clinicName}</div>
          <div className="tv-body text-[var(--tv-muted)]">{title}</div>
        </div>
        <Clock />
      </header>

      <main className="flex flex-1 flex-col px-[3vw] py-[2vw]">{children}</main>

      {footer && <footer className="border-t border-[var(--tv-line)] px-[3vw] py-[1.2vw]">{footer}</footer>}

      {offline && (
        <div className="tv-small fixed top-[1vw] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[var(--tv-warn)] px-4 py-2 font-semibold text-black" role="status">
          <WifiOff className="size-[1.2em]" /> Reconnecting…
        </div>
      )}

      <div
        className={cn(
          "fixed right-4 bottom-4 flex gap-2 transition-opacity duration-300",
          controls ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <Link href="/display" className="flex h-12 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-medium hover:bg-white/20" aria-label="Back to display menu">
          <ArrowLeft className="size-5" /> Menu
        </Link>
        {chime && (
          <button
            type="button"
            onClick={chime.enabled ? chime.disable : chime.enable}
            className="flex h-12 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-medium hover:bg-white/20"
            aria-pressed={chime.enabled}
          >
            {chime.enabled ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />} {chime.enabled ? "Sound on" : "Sound off"}
          </button>
        )}
        <button type="button" onClick={toggleFs} className="flex h-12 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-medium hover:bg-white/20">
          {fs ? <Minimize className="size-5" /> : <Maximize className="size-5" />} {fs ? "Exit full screen" : "Full screen"}
        </button>
      </div>
    </div>
  );
}
