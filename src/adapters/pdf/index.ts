import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "playwright-core";
import { PDF_FONTS, fontFaceCss, injectHeadStyle } from "@/pdf-templates/fonts";

/**
 * HTML → PDF with headless Chromium. Chosen over JS PDF libraries because Devanagari (Hindi) needs a real
 * text shaper for conjuncts. Long-lived servers keep one browser per process and open a page per render.
 * Serverless Chromium runs single-process and exits when its last page closes, so there each render gets its
 * own browser.
 */
let browserPromise: Promise<Browser> | null = null;

/** Serverless hosts (Vercel, AWS Lambda) have no system Chrome: use the packaged @sparticuz/chromium build there. */
const serverless = () => !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

async function launch(): Promise<Browser> {
  const { chromium } = await import("playwright-core");
  if (serverless()) {
    const { default: lambdaChromium } = await import("@sparticuz/chromium");
    return chromium.launch({ headless: true, executablePath: await lambdaChromium.executablePath(), args: lambdaChromium.args });
  }
  // Elsewhere (local, Docker): the browser installed by `playwright-core/cli.js install chromium-headless-shell`.
  return chromium.launch({ headless: true });
}

async function getBrowser() {
  if (!browserPromise) {
    browserPromise = launch();
    browserPromise.catch(() => (browserPromise = null));
  }
  const b = await browserPromise;
  // A serverless instance can be frozen and thawed with a dead browser: relaunch if so.
  if (!b.isConnected()) {
    browserPromise = launch();
    return browserPromise;
  }
  return b;
}

/** Bundled fonts as data: URIs (setContent pages have no origin to fetch from). Loaded once per process. */
let fontCss: Promise<string> | null = null;
function embeddedFonts() {
  fontCss ??= Promise.all(
    PDF_FONTS.map(async (f) => [f.file, (await readFile(path.join(process.cwd(), "public", "pdf-fonts", f.file))).toString("base64")] as const),
  ).then((files) => {
    const b64 = new Map<string, string>(files);
    return fontFaceCss((file) => `data:font/woff2;base64,${b64.get(file)}`);
  });
  fontCss.catch(() => (fontCss = null));
  return fontCss;
}

export async function renderPdf(html: string, opts: { footerHtml?: string } = {}): Promise<Buffer> {
  const fonts = await embeddedFonts();
  if (serverless()) {
    const browser = await launch();
    try {
      return await renderWith(browser, html, fonts, opts);
    } finally {
      await browser.close().catch(() => {});
    }
  }
  try {
    return await renderWith(await getBrowser(), html, fonts, opts);
  } catch (e) {
    // The shared browser died (crash, OOM): relaunch once.
    if (!/closed|crashed|disconnected/i.test(String(e))) throw e;
    browserPromise = null;
    return renderWith(await getBrowser(), html, fonts, opts);
  }
}

async function renderWith(browser: Browser, html: string, fonts: string, opts: { footerHtml?: string }): Promise<Buffer> {
  const page = await browser.newPage();
  try {
    // Offline by design: the document may only use what we embed.
    await page.route("**/*", (route) => (route.request().url().startsWith("data:") ? route.continue() : route.abort()));
    await page.setContent(injectHeadStyle(html, fonts), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "14mm", bottom: opts.footerHtml ? "18mm" : "14mm", left: "14mm", right: "14mm" },
      displayHeaderFooter: !!opts.footerHtml,
      headerTemplate: "<span></span>",
      footerTemplate: opts.footerHtml ?? "<span></span>",
    });
    return Buffer.from(pdf);
  } finally {
    await page.close();
  }
}

export { esc } from "@/lib/escape";
