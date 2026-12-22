import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["three"],
  // Everything here is per-user, per-clinic and dynamic; we opt out of Cache Components.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["@prisma/client", "pg", "sharp", "playwright-core", "@sparticuz/chromium"],
  poweredByHeader: false,
  // Container builds (Dockerfile) ship the minimal standalone server; local `next start` keeps the normal output.
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  // Read at runtime from disk, so make sure they are traced into the standalone bundle.
  outputFileTracingIncludes: { "/**": ["./public/pdf-fonts/**", "./content/instruments/README.md", "./node_modules/playwright-core/**", "./node_modules/@sparticuz/chromium/bin/**"] },
  // Lets a second build go to another folder (e.g. testing a standalone bundle while another server runs).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Baseline security headers for every response (the page CSP with its nonce is set per request in proxy.ts).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), fullscreen=(self), screen-wake-lock=(self)",
          },
        ],
      },
    ];
  },
  experimental: {
    // Imaging uploads go one file per request (≤ 15 MB each; see /api/uploads).
    proxyClientMaxBodySize: "20mb",
  },
  logging: {
    // Never print server-action arguments: they contain clinical data (DPDP: no patient data in logs).
    serverFunctions: false,
    browserToTerminal: "error",
  },
  devIndicators: false,
};

export default nextConfig;
