"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Download, Loader2, Mic, MicOff, Square } from "lucide-react";
import { toast } from "sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { checkAvailability, installOnDevice, startRecognizer, type Availability, type DictationMode } from "@/lib/dictation/engine";
import { applySpokenPunctuation, joinDictation, type DictationLang } from "@/lib/dictation/punctuate";

// ── Clinic mode + the doctor's dictation language (remembered on this device) ──
const ModeCtx = createContext<DictationMode>("device");
export function DictationProvider({ mode, children }: { mode: DictationMode; children: React.ReactNode }) {
  return <ModeCtx.Provider value={mode}>{children}</ModeCtx.Provider>;
}

const LANG_KEY = "rfo:dictation-lang";
const listeners = new Set<() => void>();
function readLang(): DictationLang {
  try {
    return localStorage.getItem(LANG_KEY) === "hi-IN" ? "hi-IN" : "en-IN";
  } catch {
    return "en-IN";
  }
}
function setLang(l: DictationLang) {
  try {
    localStorage.setItem(LANG_KEY, l);
  } catch {
    // private mode: still switch for this page
  }
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
function useDictationLang() {
  return useSyncExternalStore(subscribe, readLang, () => "en-IN" as DictationLang);
}

/** Only one field dictates at a time. */
let stopActive: (() => void) | null = null;

/**
 * Availability is checked only when the doctor first taps a mic, never on page load: some browser builds crash the
 * tab when the speech service is probed without a speech engine installed. The answer is shared by every mic button.
 */
const known = new Map<string, Availability>();

/**
 * Mic button for a text field. Appends what is said (with spoken punctuation) to the field's value.
 * Hidden entirely when the clinic turned dictation off; disabled with an explanation when this browser can't do
 * it under the clinic's privacy setting.
 */
export function DictateButton({ value, onChange, label, disabled }: { value: string; onChange: (v: string) => void; label: string; disabled?: boolean }) {
  const mode = useContext(ModeCtx);
  const lang = useDictationLang();
  const key = `${mode}:${lang}`;
  // Per language: switching EN/हि shows that language's remembered state.
  const [state, setState] = useState<{ key: string; value: Availability | "checking" } | null>(null);
  const avail: Availability | "unknown" | "checking" = state?.key === key ? state.value : (known.get(key) ?? "unknown");
  const setAvail = (value: Availability | "checking") => setState({ key, value });
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [installing, setInstalling] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  if (mode === "off") return null;

  const explainUnavailable = () =>
    toast.error("Dictation isn't available here", {
      description: "This browser can't transcribe on the device. Use recent Chrome or Edge, or ask a doctor to allow browser cloud speech in Settings → Clinic.",
    });

  /** First tap: find out what this browser can do (then remember it), and act on the answer. */
  const tap = async () => {
    if (listening) return stop();
    let a = avail === "unknown" || avail === "checking" ? known.get(key) : avail;
    if (!a) {
      setAvail("checking");
      a = await checkAvailability(lang, mode);
      known.set(key, a);
      setAvail(a);
    }
    if (a === "unavailable") return explainUnavailable();
    if (a === "downloadable") return install();
    start(a);
  };

  const start = (a: Availability) => {
    stopActive?.();
    const s = startRecognizer({
      lang,
      local: a !== "cloud",
      onInterim: setInterim,
      onFinal: (t) => {
        const next = joinDictation(valueRef.current, applySpokenPunctuation(t, lang));
        valueRef.current = next;
        onChange(next);
      },
      onEnd: () => {
        setListening(false);
        setInterim("");
        if (stopActive === stop) stopActive = null;
      },
      onError: (m) => toast.error(m),
    });
    if (!s) return;
    stopRef.current = s;
    stopActive = stop;
    setListening(true);
  };

  const install = async () => {
    setInstalling(true);
    const ok = await installOnDevice(lang);
    setInstalling(false);
    if (ok) {
      known.set(key, "ready");
      setAvail("ready");
      toast.success(`${lang === "hi-IN" ? "Hindi" : "English"} on-device dictation is ready`);
    } else toast.error("Couldn't download the language. Check the connection and try again.");
  };

  const unavailable = avail === "unavailable";
  // A remembered "unavailable" still lets the doctor tap for the explanation; the icon shows the state.
  const tip = unavailable
    ? "This browser can't transcribe on the device. Use recent Chrome or Edge, or ask a doctor to allow browser cloud speech in Settings → Clinic."
    : avail === "downloadable"
      ? `Download ${lang === "hi-IN" ? "Hindi" : "English"} for private, on-device dictation (one-time)`
      : avail === "cloud"
        ? "Dictate (browser cloud speech: audio is sent to the browser's speech service)"
        : avail === "ready"
          ? `Dictate ${label} (on-device: audio stays on this computer)`
          : `Dictate ${label}`;

  return (
    <span className="inline-flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            disabled={disabled || avail === "checking" || installing}
            onClick={tap}
            aria-pressed={listening}
            aria-label={listening ? `Stop dictating ${label}` : avail === "downloadable" ? `Download language for dictating ${label}` : `Dictate ${label}`}
            className={cn(
              "relative flex size-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-card transition-colors duration-150 coarse:size-11",
              "hover:border-border-strong hover:bg-muted hover:text-foreground disabled:opacity-50",
              listening && "border-brand bg-brand text-brand-foreground ring-4 ring-brand/20 hover:border-brand hover:bg-brand-hover hover:text-brand-foreground",
            )}
          >
            {installing || avail === "checking" ? <Loader2 className="size-4 animate-spin" /> : listening ? <Square className="size-3.5 fill-current" strokeWidth={1.75} /> : unavailable ? <MicOff className="size-4" strokeWidth={1.75} /> : avail === "downloadable" ? <Download className="size-4" strokeWidth={1.75} /> : <Mic className="size-4" strokeWidth={1.75} />}
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">{tip}</TooltipContent>
      </Tooltip>
      <button
        type="button"
        onClick={() => setLang(lang === "en-IN" ? "hi-IN" : "en-IN")}
        disabled={listening}
        className="h-9 min-w-9 rounded-full px-2 text-caption font-semibold tracking-[0.03em] text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground disabled:opacity-50 coarse:h-11 coarse:min-w-11"
        aria-label={`${lang === "hi-IN" ? "हि" : "EN"}: dictation language ${lang === "hi-IN" ? "Hindi" : "English"}, tap to switch`}
      >
        {lang === "hi-IN" ? "हि" : "EN"}
      </button>
      <span className="sr-only" aria-live="polite">{listening ? "Listening" : ""}</span>
      {listening && interim && <span className="max-w-48 truncate text-sm text-muted-foreground italic">{interim}</span>}
    </span>
  );
}
