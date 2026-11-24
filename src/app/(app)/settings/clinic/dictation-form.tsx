"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormSection } from "@/components/patterns/field";
import { saveDictationMode } from "@/features/settings/actions";

type Mode = "device" | "cloud" | "off";
const OPTIONS: { value: Mode; title: string; body: string }[] = [
  { value: "device", title: "On-device only (recommended)", body: "Speech is turned into text on the computer or phone itself; audio never leaves it. Needs a recent Chrome or Edge; each language is downloaded once." },
  { value: "cloud", title: "Also allow browser cloud speech", body: "Where on-device isn't available, the browser sends the audio to its own speech service (e.g. Google), outside India. Only choose this if your privacy notice and patients allow it." },
  { value: "off", title: "Off", body: "No microphone buttons." },
];

export function DictationForm({ initial, canEdit }: { initial: Mode; canEdit: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initial);
  const [pending, start] = useTransition();
  const choose = (m: Mode) =>
    start(async () => {
      const prev = mode;
      setMode(m);
      const res = await saveDictationMode(m);
      if (!res.ok) {
        setMode(prev);
        return void toast.error(res.error);
      }
      toast.success("Dictation setting saved");
      router.refresh();
    });
  return (
    <FormSection title="Voice dictation" description="Microphone buttons on notes, advice and op notes. Say “full stop”, “comma”, “new line” (or “पूर्ण विराम”, “नई लाइन”).">
      <fieldset disabled={!canEdit || pending} className="m-0 grid gap-2 border-0 p-0" role="radiogroup" aria-label="Dictation">
        {OPTIONS.map((o) => (
          <label key={o.value} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${mode === o.value ? "border-brand/50 bg-brand-subtle" : "hover:bg-muted/50"}`}>
            <input type="radio" name="dictation" value={o.value} checked={mode === o.value} onChange={() => choose(o.value)} className="mt-1 size-4 accent-[var(--brand)]" />
            <span>
              <span className="block text-sm font-medium">{o.title}</span>
              <span className="mt-0.5 block text-caption text-muted-foreground">{o.body}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </FormSection>
  );
}
