/**
 * Public base URL for links in emails and WhatsApp messages. Never taken from the request's Host header (a forged
 * Host could otherwise point a password-reset link at someone else's site).
 */
export function appUrl(env: Record<string, string | undefined> = process.env): string {
  const url =
    env.APP_URL ||
    (env.VERCEL_BRANCH_URL && `https://${env.VERCEL_BRANCH_URL}`) ||
    (env.VERCEL_URL && `https://${env.VERCEL_URL}`) ||
    `http://localhost:${env.PORT ?? 3000}`;
  return url.replace(/\/$/, "");
}
