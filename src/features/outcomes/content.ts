import "server-only";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { INSTRUMENTS, QUICK_ITEMS, type InstrumentId, type Item } from "@/clinical/outcomes";
import type { Bilingual } from "@/clinical/exercises";

const bi = z.object({ en: z.string().min(1), hi: z.string().default("") });
const fileSchema = z.object({
  id: z.enum(["OKS", "OHS", "QDASH"]),
  version: z.string().optional(),
  intro: bi.optional(),
  items: z.array(
    z.discriminatedUnion("kind", [
      z.object({ id: z.string(), kind: z.literal("choice"), text: bi, choices: z.array(z.object({ value: z.number(), label: bi })).min(2) }),
      z.object({ id: z.string(), kind: z.literal("scale"), text: bi, min: z.number(), max: z.number(), minLabel: bi, maxLabel: bi }),
    ]),
  ),
});

export type InstrumentContent = { id: InstrumentId; intro: Bilingual | null; items: Item[] };

const cache = new Map<InstrumentId, InstrumentContent | null>();

/** Built-in QUICK, or a licensed instrument's text from content/instruments/<ID>.json (null if not installed/invalid). */
export function loadInstrument(id: InstrumentId): InstrumentContent | null {
  if (id === "QUICK") return { id, intro: null, items: QUICK_ITEMS };
  if (cache.has(id)) return cache.get(id)!;
  const file = path.join(process.cwd(), "content", "instruments", `${id}.json`);
  let content: InstrumentContent | null = null;
  if (existsSync(file)) {
    const parsed = fileSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (parsed.success && parsed.data.id === id && parsed.data.items.length === INSTRUMENTS[id].itemCount) {
      content = { id, intro: parsed.data.intro ?? null, items: parsed.data.items as Item[] };
    } else {
      console.error(`[outcomes] ${id}.json is not valid; instrument disabled`);
    }
  }
  cache.set(id, content);
  return content;
}

export function availableInstruments(): InstrumentId[] {
  return (Object.keys(INSTRUMENTS) as InstrumentId[]).filter((id) => loadInstrument(id));
}
