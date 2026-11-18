import type { Instrumentation } from "next";

/** Runs once when the server starts: refuse to boot a real deployment with unsafe configuration. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { enforceEnvironment } = await import("@/lib/startup");
  enforceEnvironment();
}

/** Every server-side error, scrubbed of patient data, to logs and (optionally) the alert webhook. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("@/lib/observability");
  await reportError({
    source: "server",
    message: err instanceof Error ? err.message : String(err),
    digest: typeof err === "object" && err && "digest" in err ? String((err as { digest: unknown }).digest) : undefined,
    path: request.path,
    method: request.method,
    kind: `${context.routerKind}:${context.routeType}`,
  });
};
