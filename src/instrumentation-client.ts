// Browser crash reporting: uncaught errors and promise rejections go to /api/client-errors (scrubbed and
// rate-limited there). Only the message and the path are sent; never the query string or page content.
let sent = 0;

function report(message: string) {
  if (sent >= 5) return; // a broken page shouldn't flood the server
  sent++;
  const body = JSON.stringify({ message: message.slice(0, 300), path: location.pathname.slice(0, 200) });
  try {
    if (!navigator.sendBeacon?.("/api/client-errors", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/client-errors", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
    }
  } catch {
    // never let reporting throw
  }
}

window.addEventListener("error", (e) => report(e.message || "Script error"));
window.addEventListener("unhandledrejection", (e) => report(e.reason instanceof Error ? e.reason.message : String(e.reason)));
