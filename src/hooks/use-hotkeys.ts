"use client";

import { useEffect } from "react";

type Handler = (e: KeyboardEvent) => void;

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/**
 * Keyboard shortcuts. Keys: "mod+k" (Cmd/Ctrl), single keys ("n", "/"), or two-key sequences ("g t").
 * Single/sequence keys are ignored while typing in a field.
 */
export function useHotkeys(map: Record<string, Handler>, deps: unknown[] = []) {
  useEffect(() => {
    let pending: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && map[`mod+${key}`]) {
        e.preventDefault();
        map[`mod+${key}`](e);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (pending) {
        const combo = `${pending} ${key}`;
        pending = null;
        clearTimeout(timer);
        if (map[combo]) {
          e.preventDefault();
          map[combo](e);
        }
        return;
      }
      if (Object.keys(map).some((k) => k.startsWith(`${key} `))) {
        pending = key;
        timer = setTimeout(() => (pending = null), 900);
        return;
      }
      if (map[key]) {
        e.preventDefault();
        map[key](e);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
