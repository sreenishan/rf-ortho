import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Devanagari } from "next/font/google";
import { headers } from "next/headers";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const deva = Noto_Sans_Devanagari({ variable: "--font-deva", subsets: ["devanagari"], weight: ["400", "500", "600", "700"], display: "swap" });
const mono = JetBrains_Mono({ variable: "--font-mono-code", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "RF Health Ortho", template: "%s · RF Health Ortho" },
  description: "Orthopaedic EMR and surgery case tracker",
  applicationName: "RF Health Ortho",
  appleWebApp: { capable: true, title: "RF Ortho", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f14" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // CSP nonce from the proxy, for the theme script next-themes inlines to avoid a flash of the wrong theme.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${deva.variable} ${mono.variable}`}>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange nonce={nonce}>
          <TooltipProvider delayDuration={300}>
            {children}
            <Toaster position="bottom-center" closeButton duration={7000} mobileOffset={{ bottom: "calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 76px)" }} />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
