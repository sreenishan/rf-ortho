import { esc } from "@/lib/escape";
import { baseCss, letterheadHtml, type Letterhead } from "./prescription";
import { CONSENT_DECLARATION, GENERAL_RISKS, type ConsentText } from "@/clinical/consent-texts";

type PatientLine = { name: string; ageSex: string; uhid: string; guardian?: string };

const list = (items: string[]) => (items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "");

export function consentHtml(doc: {
  letterhead: Letterhead;
  lang: "en" | "hi";
  patient: PatientLine;
  procedure: string;
  side: string;
  hospital: string;
  plannedDate: string | null;
  surgeon: string;
  text: ConsentText;
}) {
  const hi = doc.lang === "hi";
  const L = (en: string, h: string) => (hi ? h : en);
  const pick = (x: { en: string[]; hi: string[] }) => (hi ? x.hi : x.en);
  return `<!doctype html><html lang="${doc.lang}"><head><meta charset="utf-8"><style>${baseCss(doc.letterhead.accentHex)}
    h1 { font-size: 14pt; margin: 14px 0 2px; }
    ul { margin: 2px 0 0; padding-left: 18px; } li { margin: 2px 0; }
    .box { border: 1px solid #cbd0ca; border-radius: 6px; padding: 8px 10px; margin-top: 10px; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; margin-top: 34px; font-size: 9pt; }
    .sigs div { border-top: 1px solid #64748b; padding-top: 4px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; font-size: 9.5pt; }
  </style></head><body>
  ${letterheadHtml(doc.letterhead, `<div class="dr">${esc(L("Informed consent", "सूचित सहमति पत्र"))}</div>`)}
  <h1>${esc(L("Consent for surgery", "ऑपरेशन के लिए सहमति"))}: ${esc(doc.procedure)}${doc.side ? ` (${esc(doc.side)})` : ""}</h1>
  <div class="grid2">
    <div><span class="muted">${L("Patient", "मरीज़")}:</span> <b>${esc(doc.patient.name)}</b> · ${esc(doc.patient.ageSex)} · ${esc(doc.patient.uhid)}</div>
    <div><span class="muted">${L("Surgeon", "सर्जन")}:</span> ${esc(doc.surgeon)}</div>
    <div><span class="muted">${L("Hospital", "अस्पताल")}:</span> ${esc(doc.hospital)}</div>
    <div><span class="muted">${L("Planned date", "तय तारीख़")}:</span> ${esc(doc.plannedDate ?? "—")}</div>
  </div>

  <h3>${L("About the operation", "ऑपरेशन के बारे में")}</h3><div>${esc(hi ? doc.text.about.hi : doc.text.about.en)}</div>
  ${pick(doc.text.benefits).length ? `<h3>${L("Expected benefits", "अपेक्षित फ़ायदे")}</h3>${list(pick(doc.text.benefits))}` : ""}
  <h3>${L("Risks specific to this operation", "इस ऑपरेशन के विशेष जोखिम")}</h3>${list(pick(doc.text.risks))}
  <h3>${L("General risks of surgery", "सर्जरी के सामान्य जोखिम")}</h3>${list(pick(GENERAL_RISKS))}
  ${pick(doc.text.alternatives).length ? `<h3>${L("Alternatives", "विकल्प")}</h3>${list(pick(doc.text.alternatives))}` : ""}

  <div class="box">${esc(hi ? CONSENT_DECLARATION.hi : CONSENT_DECLARATION.en)}</div>

  <div class="sigs">
    <div>${L("Patient / guardian signature", "मरीज़ / अभिभावक के हस्ताक्षर")}<br><span class="muted">${L("Name & relation", "नाम और रिश्ता")}:</span></div>
    <div>${L("Witness signature", "गवाह के हस्ताक्षर")}<br><span class="muted">${L("Name", "नाम")}:</span></div>
    <div>${L("Surgeon signature", "सर्जन के हस्ताक्षर")}<br>${esc(doc.surgeon)}</div>
  </div>
  <p class="note">${L("Date & time", "तारीख़ और समय")}: ____________________ · ${L("Explained in", "समझाने की भाषा")}: ${hi ? "हिन्दी" : "English"}. Anaesthesia consent is taken separately at the hospital.</p>
  </body></html>`;
}

export function opNoteHtml(doc: {
  letterhead: Letterhead;
  patient: PatientLine;
  procedure: string;
  side: string;
  hospital: string;
  date: string;
  surgeon: string;
  fields: { label: string; value: string }[];
  findings: string;
  steps: string;
  implants: { component: string | null; brand: string; model: string; size: string; lotNumber: string }[];
  complications: string;
  postOpPlan: string;
  signedAt: string | null;
}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${baseCss(doc.letterhead.accentHex)}
    h1 { font-size: 14pt; margin: 14px 0 6px; }
    .kv { display: grid; grid-template-columns: 170px 1fr; gap: 3px 12px; font-size: 9.5pt; }
    .kv dt { color: #64748b; } .kv dd { margin: 0; }
  </style></head><body>
  ${letterheadHtml(doc.letterhead, `<div class="dr">Operation note</div><div>${esc(doc.hospital)}</div>`)}
  <h1>${esc(doc.procedure)}${doc.side ? ` · ${esc(doc.side)}` : ""}</h1>
  <section class="strip">
    <div><b>Patient</b>${esc(doc.patient.name)}</div><div><b>Age / Sex</b>${esc(doc.patient.ageSex)}</div>
    <div><b>UHID</b>${esc(doc.patient.uhid)}</div><div><b>Date</b>${esc(doc.date)}</div>
  </section>
  <dl class="kv"><dt>Surgeon</dt><dd>${esc(doc.surgeon)}</dd>${doc.fields.map((f) => `<dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd>`).join("")}</dl>
  ${doc.findings ? `<h3>Findings</h3><div style="white-space:pre-line">${esc(doc.findings)}</div>` : ""}
  <h3>Procedure</h3><div style="white-space:pre-line">${esc(doc.steps)}</div>
  ${
    doc.implants.length
      ? `<h3>Implants</h3><table><thead><tr><th>Component</th><th>Brand / model</th><th>Size</th><th>Lot</th></tr></thead><tbody>${doc.implants
          .map((i) => `<tr><td>${esc(i.component ?? "—")}</td><td>${esc(i.brand)} ${esc(i.model)}</td><td>${esc(i.size)}</td><td class="code">${esc(i.lotNumber)}</td></tr>`)
          .join("")}</tbody></table>`
      : ""
  }
  <h3>Complications</h3><div>${esc(doc.complications || "Nil")}</div>
  ${doc.postOpPlan ? `<h3>Post-operative plan</h3><div style="white-space:pre-line">${esc(doc.postOpPlan)}</div>` : ""}
  <div class="sign"><div><b>${esc(doc.surgeon)}</b><br>${doc.signedAt ? `Signed ${esc(doc.signedAt)}` : "Draft — not signed"}</div></div>
  </body></html>`;
}
