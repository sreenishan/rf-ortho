"use client";

import type { DictationLang } from "./punctuate";

/**
 * Thin wrapper over the browser's Web Speech API.
 *
 * Privacy: by default we only use ON-DEVICE recognition (`processLocally`), where audio never leaves the computer.
 * Classic browser speech recognition streams audio to the browser vendor's servers (outside India), so it is used only
 * when the clinic has explicitly allowed "browser cloud speech" in Settings. Supports both the current API
 * (`SpeechRecognition.available/install` with `processLocally`) and the earlier `availableOnDevice/installOnDevice`.
 */
export type DictationMode = "device" | "cloud" | "off";
export type Availability = "ready" | "downloadable" | "cloud" | "unavailable";

type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  mode?: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type Ctor = {
  new (): Rec;
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
  install?: (o: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
  availableOnDevice?: (lang: string) => Promise<string>;
  installOnDevice?: (lang: string) => Promise<boolean>;
};

function ctor(): Ctor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

async function onDeviceStatus(C: Ctor, lang: DictationLang): Promise<string> {
  try {
    if (C.available) return await C.available({ langs: [lang], processLocally: true });
    if (C.availableOnDevice) return await C.availableOnDevice(lang);
  } catch {
    // fall through
  }
  return "unavailable";
}

export async function checkAvailability(lang: DictationLang, mode: DictationMode): Promise<Availability> {
  const C = ctor();
  if (!C || mode === "off") return "unavailable";
  const s = await onDeviceStatus(C, lang);
  if (s === "available") return "ready";
  if (s === "downloadable" || s === "downloading") return "downloadable";
  return mode === "cloud" ? "cloud" : "unavailable";
}

/** Download the on-device language pack (the browser may ask the user). */
export async function installOnDevice(lang: DictationLang): Promise<boolean> {
  const C = ctor();
  if (!C) return false;
  try {
    if (C.install) return await C.install({ langs: [lang], processLocally: true });
    if (C.installOnDevice) return await C.installOnDevice(lang);
  } catch {
    // fall through
  }
  return false;
}

export function startRecognizer(opts: {
  lang: DictationLang;
  local: boolean;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}): (() => void) | null {
  const C = ctor();
  if (!C) return null;
  const r = new C();
  r.lang = opts.lang;
  r.continuous = true;
  r.interimResults = true;
  if (opts.local) {
    r.processLocally = true;
    r.mode = "ondevice-only"; // earlier spelling of the same switch
  }
  r.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) opts.onFinal(res[0].transcript);
      else interim += res[0].transcript;
    }
    opts.onInterim(interim);
  };
  r.onerror = (e) => {
    const msg: Record<string, string> = {
      "not-allowed": "Microphone permission was denied.",
      "audio-capture": "No microphone found.",
      "no-speech": "No speech heard.",
      "language-not-supported": "This language isn't available for on-device dictation.",
      network: "Speech service unreachable.",
    };
    if (e.error !== "aborted") opts.onError(msg[e.error] ?? `Dictation stopped (${e.error}).`);
  };
  r.onend = opts.onEnd;
  r.start();
  return () => r.stop();
}
