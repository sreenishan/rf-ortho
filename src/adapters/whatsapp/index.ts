import "server-only";
import { randomUUID } from "node:crypto";
import { guarded, integrations, WHATSAPP_OFF } from "@/lib/integrations";

/**
 * WhatsApp Business messaging. Real providers (Gupshup, Interakt, Meta Cloud API) need pre-approved
 * templates; the template ids below are what we'd register. The mock "delivers" instantly and the
 * message is visible in the in-app Outbox.
 */
export type WaTemplate = "prescription" | "consent_form" | "follow_up_reminder" | "op_summary" | "appointment_reminder" | "fee_receipt" | "outcome_request";

export interface WhatsAppAdapter {
  sendDocument(input: {
    to: string; // E.164 without +, e.g. 919812345678
    template: WaTemplate;
    language: "en" | "hi";
    params: string[];
    document?: { url: string; filename: string };
  }): Promise<{ providerId: string; status: "SENT" | "FAILED"; error?: string }>;
}

class MockWhatsApp implements WhatsAppAdapter {
  async sendDocument() {
    return { providerId: `mock-${randomUUID()}`, status: "SENT" as const };
  }
}

// Off on a real deployment while it is only simulated (see lib/integrations).
export const whatsapp: WhatsAppAdapter = guarded(new MockWhatsApp(), () => integrations().whatsapp, WHATSAPP_OFF);

export const maskMobile = (m: string) => `+91 ${m.slice(0, 2)}••• ••${m.slice(-3)}`;

/** Message bodies as they'd appear for the approved templates. */
export const WA_BODY: Record<WaTemplate, (lang: "en" | "hi", p: string[]) => string> = {
  prescription: (lang, [name, doctor, clinic]) =>
    lang === "hi"
      ? `नमस्ते ${name}, ${doctor} (${clinic}) द्वारा आपका पर्चा संलग्न है। दवाइयाँ बताए अनुसार लें।`
      : `Hello ${name}, your prescription from ${doctor} (${clinic}) is attached. Please take medicines as advised.`,
  consent_form: (lang, [name, procedure]) =>
    lang === "hi" ? `नमस्ते ${name}, ${procedure} की सहमति पत्र संलग्न है।` : `Hello ${name}, the consent form for ${procedure} is attached.`,
  follow_up_reminder: (lang, [name, when, clinic]) =>
    lang === "hi"
      ? `नमस्ते ${name}, ${clinic} में आपका फ़ॉलो-अप ${when} को है।`
      : `Hello ${name}, your follow-up at ${clinic} is due ${when}.`,
  appointment_reminder: (lang, [name, when, doctor, clinic]) =>
    lang === "hi"
      ? `नमस्ते ${name}, ${clinic} में ${doctor} के साथ आपकी अपॉइंटमेंट ${when} को है। न आ सकें तो कृपया क्लिनिक को बताएँ।`
      : `Hello ${name}, this is a reminder of your appointment with ${doctor} at ${clinic} on ${when}. If you can't come, please let the clinic know.`,
  fee_receipt: (lang, [name, amount, clinic]) =>
    lang === "hi" ? `नमस्ते ${name}, ${clinic} की ${amount} की रसीद संलग्न है। धन्यवाद।` : `Hello ${name}, your receipt for ${amount} from ${clinic} is attached. Thank you.`,
  outcome_request: (lang, [name, clinic, link]) =>
    lang === "hi"
      ? `नमस्ते ${name}, ${clinic} जानना चाहता है कि ऑपरेशन के बाद आप कैसे हैं। कृपया कुछ छोटे सवालों के जवाब दें: ${link}`
      : `Hello ${name}, ${clinic} would like to know how you are doing after your operation. Please answer a few short questions: ${link}`,
  op_summary: (lang, [name]) => (lang === "hi" ? `नमस्ते ${name}, आपकी सर्जरी का सारांश संलग्न है।` : `Hello ${name}, your surgery summary is attached.`),
};
