import type { Metadata } from "next";
import { findRequest } from "@/features/outcomes/service";
import { loadInstrument } from "@/features/outcomes/content";
import { OutcomeForm } from "./outcome-form";

// Generic title: nothing about the patient or the clinic in tab titles or history.
export const metadata: Metadata = { title: "Questionnaire", robots: { index: false, follow: false } };

/** Public questionnaire reached from a WhatsApp link or a tablet hand-over. The token is the only credential. */
export default async function OutcomePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const req = await findRequest(token);

  if (req.state !== "open") {
    const msg = {
      done: { en: "Thank you, we have your answers.", hi: "धन्यवाद, आपके जवाब मिल गए हैं।" },
      expired: { en: "This link has expired. Please ask the clinic for a new one.", hi: "यह लिंक समाप्त हो गया है। कृपया क्लिनिक से नया लिंक माँगें।" },
      invalid: { en: "This link is not valid.", hi: "यह लिंक मान्य नहीं है।" },
    }[req.state];
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-gutter py-10">
        <div className="surface grid gap-2 p-6 text-center">
          <p className="text-xl font-semibold">{msg.en}</p>
          <p className="text-base text-muted-foreground" lang="hi">{msg.hi}</p>
        </div>
      </main>
    );
  }

  const content = loadInstrument(req.instrument)!;
  return (
    <OutcomeForm
      token={token}
      firstName={req.firstName}
      clinicName={req.clinicName}
      initialLang={req.language}
      intro={content.intro}
      items={content.items}
    />
  );
}
