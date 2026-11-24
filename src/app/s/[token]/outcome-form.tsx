"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { submitOutcome } from "@/features/outcomes/actions";
import type { Item } from "@/clinical/outcomes";
import type { Bilingual } from "@/clinical/exercises";

const UI = {
  hello: { en: "Hello", hi: "नमस्ते" },
  ask: { en: "would like to know how you are doing. Please answer these questions. It takes about a minute.", hi: "जानना चाहता है कि आप कैसे हैं। कृपया इन सवालों के जवाब दें। लगभग एक मिनट लगेगा।" },
  of: { en: "of", hi: "में से" },
  submit: { en: "Send answers", hi: "जवाब भेजें" },
  missing: { en: "Please answer every question.", hi: "कृपया सभी सवालों के जवाब दें।" },
  thanks: { en: "Thank you! Your answers have been sent to the clinic.", hi: "धन्यवाद! आपके जवाब क्लिनिक को भेज दिए गए हैं।" },
  close: { en: "You can close this page now.", hi: "अब आप यह पेज बंद कर सकते हैं।" },
  private: { en: "Only your clinic sees your answers.", hi: "आपके जवाब सिर्फ़ आपका क्लिनिक देखता है।" },
};

export function OutcomeForm({
  token, firstName, clinicName, initialLang, intro, items,
}: {
  token: string; firstName: string; clinicName: string; initialLang: "en" | "hi"; intro: Bilingual | null; items: Item[];
}) {
  const [lang, setLang] = useState(initialLang);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const t = (b: Bilingual) => (lang === "hi" && b.hi ? b.hi : b.en);
  const answered = items.filter((i) => typeof answers[i.id] === "number").length;

  const send = () =>
    start(async () => {
      setError(undefined);
      if (answered < items.length) return setError(t(UI.missing));
      const res = await submitOutcome(token, answers);
      if (!res.ok) return setError(res.error);
      setDone(true);
      window.scrollTo({ top: 0 });
    });

  if (done) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-3 px-5 py-10 text-center" lang={lang}>
        <span className="flex size-14 items-center justify-center rounded-full bg-success-subtle">
          <CheckCircle2 className="size-8 text-success" aria-hidden />
        </span>
        <p className="text-xl font-semibold">{t(UI.thanks)}</p>
        <p className="text-base text-muted-foreground">{t(UI.close)}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-xl grid-cols-1 content-start gap-5 px-4 pt-6 pb-36" lang={lang}>
      <header className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-semibold text-brand">{clinicName}</p>
          <div className="flex shrink-0 rounded-md border bg-card p-0.5" role="group" aria-label="Language / भाषा">
            {(["en", "hi"] as const).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={lang === l}
                onClick={() => setLang(l)}
                className={cn("h-10 rounded-sm px-3.5 text-sm font-medium", lang === l ? "bg-brand-subtle text-brand shadow-pressed" : "text-muted-foreground hover:text-foreground")}
              >
                {l === "en" ? "English" : "हिन्दी"}
              </button>
            ))}
          </div>
        </div>
        <h1 className="text-2xl font-semibold">{t(UI.hello)} {firstName},</h1>
        <p className="text-base text-muted-foreground">{clinicName} {t(UI.ask)}</p>
        {intro && <p className="text-base">{t(intro)}</p>}
      </header>

      <ol className="grid grid-cols-1 gap-4">
        {items.map((item, n) => (
          <li key={item.id} className="surface p-4">
            <p className="num text-caption font-medium text-muted-foreground">{n + 1} {t(UI.of)} {items.length}</p>
            <p id={`q-${item.id}`} className="mt-1 text-base font-semibold">{t(item.text)}</p>
            {item.kind === "scale" ? (
              <div className="mt-3">
                <div role="radiogroup" aria-labelledby={`q-${item.id}`} className="grid grid-cols-6 gap-2 sm:grid-cols-11">
                  {Array.from({ length: item.max - item.min + 1 }, (_, i) => item.min + i).map((v) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={answers[item.id] === v}
                      onClick={() => setAnswers((a) => ({ ...a, [item.id]: v }))}
                      className={cn(
                        "num h-12 rounded-md border text-base font-semibold",
                        answers[item.id] === v ? "border-brand bg-brand text-brand-foreground" : "border-input bg-card hover:bg-muted",
                      )}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex justify-between gap-4 text-caption text-muted-foreground">
                  <span>{item.min} = {t(item.minLabel)}</span>
                  <span className="text-right">{item.max} = {t(item.maxLabel)}</span>
                </div>
              </div>
            ) : (
              <div role="radiogroup" aria-labelledby={`q-${item.id}`} className="mt-3 grid grid-cols-1 gap-2">
                {item.choices.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={answers[item.id] === c.value}
                    onClick={() => setAnswers((a) => ({ ...a, [item.id]: c.value }))}
                    className={cn(
                      "min-h-12 rounded-md border px-4 py-2 text-left text-base",
                      answers[item.id] === c.value ? "border-brand bg-brand-subtle font-semibold text-brand shadow-pressed" : "border-input bg-card hover:bg-muted",
                    )}
                  >
                    {t(c.label)}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>

      <div className="glass fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] rounded-2xl px-4 py-3">
        <div className="mx-auto grid max-w-xl gap-1.5">
          {error && <p className="text-center text-sm font-medium text-danger" role="alert">{error}</p>}
          <Button size="lg" className="h-12 w-full text-base" onClick={send} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} {t(UI.submit)} · {answered}/{items.length}
          </Button>
          <p className="text-center text-caption text-muted-foreground">{t(UI.private)}</p>
        </div>
      </div>
    </main>
  );
}
