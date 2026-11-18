import { esc } from "@/lib/escape";
import { EXERCISES, PROTOCOL_BY_ID, SAFETY_NOTE, type Bilingual } from "@/clinical/exercises";
import { exerciseSvg } from "@/clinical/exercise-art";

export type HandoutSelection = { protocolId: string; exercises: string[] };

/** CSS for handout pages; appended to the prescription's base styles. */
export const handoutCss = `
  .handout { break-before: page; }
  .ho-head { display:flex; justify-content:space-between; align-items:baseline; gap:12px; border-bottom:2px solid var(--accent); padding-bottom:6px; margin-bottom:8px; }
  .ho-head h2 { margin:0; font-size:15pt; }
  .ho-head .who { font-size:9pt; color:#475569; text-align:right; }
  .proto { margin-top:10px; }
  .proto h3 { margin:0 0 2px; font-size:12pt; text-transform:none; letter-spacing:0; color:#0f172a; }
  .proto .intro { margin:0 0 8px; font-size:9.5pt; color:#334155; }
  .ex-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
  .ex { break-inside:avoid; border:1px solid #e4e6e1; border-radius:8px; padding:8px; }
  .ex svg { display:block; width:100%; height:auto; margin-bottom:6px; }
  .ex .nm { font-weight:600; font-size:10pt; }
  .ex .sub { font-size:8pt; color:#64748b; }
  .ex ol { margin:4px 0 4px 16px; padding:0; font-size:9pt; line-height:1.4; }
  .ex .dose { display:inline-block; margin-top:2px; font-size:8.5pt; font-weight:600; color:var(--accent); }
  .ex .caution { margin-top:4px; font-size:8pt; color:#b54708; }
  .safety { margin-top:10px; padding:8px 10px; border-radius:6px; background:#fef3e2; color:#7a2e0e; font-size:9pt; break-inside:avoid; }
`;

/**
 * Exercise pages that follow the prescription in the same PDF (so Print and WhatsApp carry them automatically).
 * Hindi-speaking patients get Hindi first with the English name underneath, so family members can help.
 */
export function handoutHtml(sel: HandoutSelection[], opts: { lang: "en" | "hi"; patientName: string; date: string; doctor: string }) {
  const t = (b: Bilingual) => (opts.lang === "hi" ? b.hi : b.en);
  const protocols = sel
    .map((s) => ({ p: PROTOCOL_BY_ID[s.protocolId], ex: s.exercises.map((id) => EXERCISES[id]).filter(Boolean) }))
    .filter((x) => x.p && x.ex.length);
  if (!protocols.length) return "";
  const cards = (list: typeof protocols[number]["ex"]) =>
    list
      .map((e) => {
        const steps = opts.lang === "hi" ? e.steps.hi : e.steps.en;
        return `<div class="ex">
          <div style="width:${e.frames.length === 1 ? 52 : 100}%">${exerciseSvg(e.frames, e.name.en)}</div>
          <div class="nm">${esc(t(e.name))}</div>${opts.lang === "hi" ? `<div class="sub">${esc(e.name.en)}</div>` : ""}
          <ol>${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
          <span class="dose">${esc(t(e.dose))}</span>
          ${e.caution ? `<div class="caution">${esc(t(e.caution))}</div>` : ""}
        </div>`;
      })
      .join("");
  return `<section class="handout">
    <div class="ho-head"><h2>${opts.lang === "hi" ? "घर पर व्यायाम · Home exercises" : "Home exercises"}</h2>
      <div class="who">${esc(opts.patientName)} · ${esc(opts.date)}<br>${esc(opts.doctor)}</div></div>
    ${protocols
      .map(({ p, ex }) => `<div class="proto"><h3>${esc(t(p.title))}</h3><p class="intro">${esc(t(p.intro))}</p><div class="ex-grid">${cards(ex)}</div></div>`)
      .join("")}
    <div class="safety">${esc(t(SAFETY_NOTE))}</div>
  </section>`;
}
