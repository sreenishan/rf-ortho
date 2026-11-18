"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "rfo:local-flag";

function read(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** A boolean persisted in localStorage (per-device UI preference). False on the server. */
export function useLocalFlag(key: string) {
  const value = useSyncExternalStore(
    (cb) => {
      window.addEventListener("storage", cb);
      window.addEventListener(EVENT, cb);
      return () => {
        window.removeEventListener("storage", cb);
        window.removeEventListener(EVENT, cb);
      };
    },
    () => read(key),
    () => false,
  );
  const toggle = useCallback(() => {
    try {
      localStorage.setItem(key, read(key) ? "0" : "1");
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, [key]);
  return [value, toggle] as const;
}
