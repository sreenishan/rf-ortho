import { NextResponse, type NextRequest } from "next/server";
import { directUploadOrigin } from "@/lib/storage-origin";

const PUBLIC = ["/", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/terms", "/privacy", "/manifest.webmanifest", "/sw.js", "/icons", "/favicon.ico", "/xray-placeholders", "/api/cron/", "/api/health", "/api/client-errors", "/s/"];

/**
 * Per-request Content-Security-Policy with a fresh nonce for Next's inline scripts (every page is dynamic).
 * Scripts: only our own, nonce'd, and what they load ('strict-dynamic'). Styles allow inline attributes because
 * Radix positioning and React style props use them; that's a far smaller risk than script injection.
 * No third-party origins at all: fonts are self-hosted, images and files come from our signed /api/files.
 */
function csp(nonce: string, https: boolean) {
  const dev = process.env.NODE_ENV === "development";
  const uploads = directUploadOrigin();
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    // Direct uploads go from the browser to file storage (S3 / Supabase Storage), so that origin is allowed too.
    `connect-src 'self'${dev ? " ws:" : ""}${uploads ? ` ${uploads}` : ""}`,
    "media-src 'self' blob: data:",
    "worker-src 'self'",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/** Cheap gate (cron routes authenticate with their own bearer secret): bounce visitors without a session cookie. Real verification happens server-side. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  // The platform admin area has its own sign-in and its own cookie (never the clinic session).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname !== "/admin/login" && !req.cookies.get("rfo_admin")) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  } else if (!PUBLIC.some((p) => pathname.startsWith(p)) && !req.cookies.get("rfo_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // JSON, files and PDFs don't need a page CSP (and some PDF viewers misbehave with one).
  if (isApi) return NextResponse.next();

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const https = req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  const policy = csp(nonce, https);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", policy);
  if (https) res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:png|jpg|svg|webp|ico|woff2)$).*)"],
};
