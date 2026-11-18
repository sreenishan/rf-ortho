/**
 * Turns a dictated phrase into note text: spoken punctuation ("full stop", "comma", "new line", "पूर्ण विराम"…) becomes
 * the mark itself, sentences get a capital letter, and the chunk is joined to what is already in the field with
 * sensible spacing. Pure, so it is unit-tested.
 */
export type DictationLang = "en-IN" | "hi-IN";

const RULES: Record<DictationLang, [RegExp, string][]> = {
  "en-IN": [
    [/\s*\b(new paragraph)\b\s*/gi, "\n\n"],
    [/\s*\b(new line|next line)\b\s*/gi, "\n"],
    [/\s*\b(full stop|period)\b/gi, "."],
    [/\s*\bcomma\b/gi, ","],
    [/\s*\b(question mark)\b/gi, "?"],
    [/\s*\bcolon\b/gi, ":"],
    [/\s*\b(semicolon|semi colon)\b/gi, ";"],
    [/\s*\b(open bracket)\b\s*/gi, " ("],
    [/\s*\b(close bracket)\b/gi, ")"],
    [/\s*\b(hyphen|dash)\b\s*/gi, "-"],
    [/\s*\bslash\b\s*/gi, "/"],
  ],
  "hi-IN": [
    [/\s*(नया पैराग्राफ़|नया पैराग्राफ)\s*/g, "\n\n"],
    [/\s*(नई लाइन|अगली लाइन)\s*/g, "\n"],
    [/\s*(पूर्ण विराम|फुल स्टॉप)/g, "।"],
    [/\s*(अल्पविराम|कॉमा)/g, ","],
    [/\s*(प्रश्नवाचक चिह्न|प्रश्न चिह्न)/g, "?"],
  ],
};

export function applySpokenPunctuation(text: string, lang: DictationLang): string {
  let t = text.trim();
  for (const [re, mark] of RULES[lang]) t = t.replace(re, mark);
  // Tidy: no space before marks, one space after, capitals after sentence ends (Latin script only).
  t = t
    .replace(/[ \t]+([.,;:?)।])/g, "$1")
    .replace(/([.,;:?।])(?=[^\s\n.,;:?)।\d])/g, "$1 ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]*\n[ \t]*/g, "\n");
  return t.replace(/(^|[.?]\s+|\n)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

/** Append a dictated chunk to existing text with the right separator. */
export function joinDictation(existing: string, chunk: string): string {
  const add = chunk.replace(/^\s+/, "");
  if (!add) return existing;
  if (!existing) return add.charAt(0).toUpperCase() + add.slice(1);
  if (/\n$/.test(existing) || add.startsWith("\n") || /^[.,;:?)।]/.test(add)) return existing + add;
  const endsSentence = /[.?!।]\s*$/.test(existing);
  const next = endsSentence ? add.charAt(0).toUpperCase() + add.slice(1) : add;
  return existing.replace(/\s+$/, "") + " " + next;
}
