import "server-only";

/**
 * Error reporting without patient data. Every server error becomes one JSON line on stderr (for the host's log
 * service) and, if ERROR_WEBHOOK_URL is set, a POST to an alerting endpoint (Slack/Teams webhook, an uptime tool,
 * or an error tracker's ingest URL). Messages are scrubbed of anything that looks like a phone, ABHA, Aadhaar, email
 * or long number, and URLs lose their query strings.
 */
export function scrub(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/\b\d{2}-\d{4}-\d{4}-\d{4}\b/g, "[abha]")
    .replace(/(?<!\w)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\w)/g, "[phone]")
    .replace(/\b\d{6,}\b/g, "[number]")
    .slice(0, 500);
}

export type ErrorEvent = {
  source: "server" | "client";
  message: string;
  digest?: string;
  path?: string;
  method?: string;
  kind?: string;
};

export async function reportError(e: ErrorEvent) {
  const event = {
    level: "error",
    at: new Date().toISOString(),
    source: e.source,
    message: scrub(e.message),
    digest: e.digest,
    path: e.path ? e.path.split("?")[0].slice(0, 200) : undefined,
    method: e.method,
    kind: e.kind,
    release: process.env.APP_RELEASE,
  };
  console.error(JSON.stringify(event));
  const url = process.env.ERROR_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: `RF Ortho ${event.source} error: ${event.message} (${event.path ?? "-"})`, ...event }),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // Alerting must never take the app down.
  }
}
