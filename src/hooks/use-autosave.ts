"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Debounced autosave. Saves run one at a time; edits made during a save are saved right after.
 * `flush()` resolves once everything typed so far is persisted (call it before print / share / sign).
 */
export function useAutosave<T>(value: T, save: (v: T) => Promise<{ ok: boolean; error?: string }>, delay = 800, enabled = true) {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string>();
  const latest = useRef(value);
  const dirty = useRef(false);
  const inflight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const first = useRef(true);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const runSave = useCallback(async (): Promise<void> => {
    // Loop until nothing is dirty, never running two saves at once.
    for (;;) {
      if (inflight.current) {
        await inflight.current;
        continue;
      }
      if (!dirty.current) return;
      dirty.current = false;
      setStatus("saving");
      const p = saveRef.current(latest.current)
        .catch((e: Error) => ({ ok: false, error: e.message }))
        .then((res) => {
          if (res.ok) {
            setError(undefined);
            setStatus("saved");
          } else {
            dirty.current = true; // keep the change for the next attempt
            setError(res.error);
            setStatus("error");
          }
          return res.ok;
        });
      inflight.current = p;
      const ok = await p;
      inflight.current = null;
      if (!ok) return; // retry on the next edit or flush()
    }
  }, []);

  useEffect(() => {
    latest.current = value;
    if (first.current) {
      first.current = false;
      return;
    }
    if (!enabled) return;
    dirty.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void runSave(), delay);
    return () => clearTimeout(timer.current);
  }, [value, delay, enabled, runSave]);

  // Save when the tab is hidden (switching apps on a tablet, locking the phone).
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden" && dirty.current) void runSave();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [runSave]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    await runSave();
    return !dirty.current;
  }, [runSave]);

  return { status, error, flush };
}
