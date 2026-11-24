import type { Metadata } from "next";
import Link from "next/link";
import { FileText, MessageCircle } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/scoped-db";
import { storage } from "@/adapters/storage";
import { EmptyState, PageHeader, Pill, type Tone } from "@/components/patterns/misc";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "WhatsApp outbox" };

const TONE: Record<string, Tone> = { QUEUED: "neutral", SENT: "brand", DELIVERED: "success", READ: "success", FAILED: "danger" };
const TEMPLATE_LABEL: Record<string, string> = {
  prescription: "Prescription", consent_form: "Consent form", follow_up_reminder: "Follow-up reminder", op_summary: "Surgery summary",
};
const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default async function OutboxPage() {
  const { ctx } = await requireUser();
  const messages = await db(ctx).outboundMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { patient: { select: { id: true, name: true } } },
  });

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        title="WhatsApp outbox"
        subtitle="Mock provider: messages are logged here instead of being sent. Connect Gupshup / Interakt / Meta Cloud API to go live."
      />
      {messages.length === 0 ? (
        <div className="surface">
          <EmptyState icon={MessageCircle} title="No messages yet">Send a prescription from a consult to see it here.</EmptyState>
        </div>
      ) : (
        <ul className="grid gap-3">
          {messages.map((m) => (
            <li key={m.id} className="surface min-w-0 p-4 md:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/patients/${m.patient.id}`} className="inline-flex min-h-10 items-center font-semibold hover:underline">{m.patient.name}</Link>
                <span className="num text-sm text-muted-foreground">{m.toMasked}</span>
                <Pill>{TEMPLATE_LABEL[m.template] ?? m.template}</Pill>
                <Pill tone={TONE[m.status]} dot className="ml-auto capitalize">{m.status.toLowerCase()}</Pill>
              </div>
              <div className="mt-3 max-w-xl rounded-lg rounded-tl-sm border bg-surface-sunken px-4 py-3 text-sm">
                <p className="break-words whitespace-pre-line">{m.body}</p>
                {m.documentKey && (
                  <Button asChild variant="outline" size="sm" className="mt-3">
                    <a href={storage.signedUrl(m.documentKey)} target="_blank" rel="noopener">
                      <FileText className="text-ink" strokeWidth={1.75} /> PDF attachment
                    </a>
                  </Button>
                )}
              </div>
              <p className="num mt-2 text-caption text-muted-foreground">
                {fmt.format(m.createdAt)}
                {m.error && <span className="text-danger"> · {m.error}</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
