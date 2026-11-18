/**
 * Fonts for printed documents, bundled with the app (public/pdf-fonts, OFL-1.1) instead of fetched from Google:
 * PDFs must render the same on a server with no internet, and Hindi must never fall back to boxes.
 * Inter has no Devanagari glyphs, so Hindi text falls through to Noto Sans Devanagari via the font stack.
 */
export const PDF_FONTS = [
  { family: "Inter", weight: 400, file: "inter-latin-400-normal.woff2" },
  { family: "Inter", weight: 500, file: "inter-latin-500-normal.woff2" },
  { family: "Inter", weight: 600, file: "inter-latin-600-normal.woff2" },
  { family: "Inter", weight: 700, file: "inter-latin-700-normal.woff2" },
  { family: "Noto Sans Devanagari", weight: 400, file: "noto-sans-devanagari-devanagari-400-normal.woff2" },
  { family: "Noto Sans Devanagari", weight: 500, file: "noto-sans-devanagari-devanagari-500-normal.woff2" },
  { family: "Noto Sans Devanagari", weight: 600, file: "noto-sans-devanagari-devanagari-600-normal.woff2" },
] as const;

export function fontFaceCss(src: (file: string) => string) {
  return PDF_FONTS.map(
    (f) => `@font-face{font-family:"${f.family}";font-style:normal;font-weight:${f.weight};font-display:block;src:url("${src(f.file)}") format("woff2");}`,
  ).join("\n");
}

/** Insert a <style> block right after <head>. */
export function injectHeadStyle(html: string, css: string) {
  return html.replace(/<head>/i, `<head><style>${css}</style>`);
}
