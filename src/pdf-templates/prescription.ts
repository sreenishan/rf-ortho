import { esc } from "@/lib/escape";
import type { RxItem } from "@/clinical/types";
import { handoutCss } from "./handout";

export type Letterhead = {
  clinicName: string;
  headerLines: string[];
  address: string;
  phone?: string | null;
  email?: string | null;
  footer?: string;
  accentHex: string;
  /** data: URI so headless Chromium can render it without network access */
  logoDataUri?: string | null;
};

export type FeeReceipt = {
  receiptNo: string;
  items: { label: string; amountInr: number }[];
  totalInr: number;
  mode: string;
  paidAt: string;
};

export type PrescriptionDoc = {
  letterhead: Letterhead;
  doctor: { name: string; qualifications?: string | null; registrationNo?: string | null };
  patient: { name: string; ageSex: string; uhid: string; abha?: string | null; mobile: string };
  date: string;
  lang: "en" | "hi";
  complaint?: string | null;
  regionSide?: string | null;
  findings: { label: string; value: string }[];
  diagnoses: { code: string; label: string; classification?: string | null }[];
  items: RxItem[];
  investigations: string[];
  advice?: string | null;
  followUp?: string | null;
  /** Fee receipts linked to this visit's appointment, if any. */
  fees?: FeeReceipt[];
  /** Extra pages after the prescription (exercise handouts). Already-escaped HTML. */
  extraHtml?: string;
};

const HI_TIMING: Record<string, string> = {
  "After food": "खाने के बाद",
  "Before food": "खाने से पहले",
  "Before breakfast": "नाश्ते से पहले",
  "With milk": "दूध के साथ",
  "Empty stomach, upright 30 min": "खाली पेट, 30 मिनट सीधे बैठें",
  Local: "लगाने के लिए",
};
const HI_FREQ: Record<string, string> = {
  SOS: "ज़रूरत पड़ने पर",
  "Once weekly": "हफ़्ते में एक बार",
  "Alternate days": "एक दिन छोड़कर",
};

/** Shared letterhead block (also used by consent and op-note documents). */
export function letterheadHtml(lh: Letterhead, right: string) {
  return `
  <header class="lh">
    <div class="lh-left">
      ${lh.logoDataUri ? `<img class="logo" src="${lh.logoDataUri}" alt="">` : ""}
      <div>
      <div class="clinic">${esc(lh.clinicName)}</div>
      ${lh.headerLines.slice(1).map((l) => `<div class="tag">${esc(l)}</div>`).join("")}
      <div class="addr">${esc(lh.address)}${lh.phone ? ` · ${esc(lh.phone)}` : ""}${lh.email ? ` · ${esc(lh.email)}` : ""}</div>
      </div>
    </div>
    <div class="right">${right}</div>
  </header>`;
}

export function baseCss(accent: string) {
  return `
  /* Fonts are bundled, not fetched: see pdf-templates/fonts.ts. */
  :root { --accent: ${accent}; }
  ${handoutCss}
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font: 10.5pt/1.45 Inter, "Noto Sans Devanagari", "Nirmala UI", Arial, sans-serif; color: #0f172a; }
  /* Tabular figures only where columns of numbers line up: Inter widens hyphens under tnum ("Follow - up"). */
  .tnum, .amt { font-variant-numeric: tabular-nums; }
  .right .dr { white-space: nowrap; }
  .lh { display: flex; justify-content: space-between; gap: 16px; padding-bottom: 10px; border-bottom: 2px solid ${accent}; }
  .lh-left { display: flex; gap: 12px; align-items: center; }
  .logo { height: 54px; width: auto; max-width: 140px; object-fit: contain; }
  .clinic { font-size: 17pt; font-weight: 700; color: ${accent}; letter-spacing: -0.01em; }
  .tag { font-size: 9.5pt; color: #475569; }
  .addr { margin-top: 4px; font-size: 8.5pt; color: #64748b; }
  .right { text-align: right; font-size: 9pt; color: #334155; }
  .right .dr { font-size: 11pt; font-weight: 600; color: #0f172a; }
  .strip { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 8px; margin: 10px 0 12px; padding: 8px 10px; background: #f3f4f1; border-radius: 6px; font-size: 9.5pt; }
  .strip b { display: block; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .04em; color: #64748b; font-weight: 500; }
  h3 { margin: 12px 0 4px; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .05em; color: #64748b; font-weight: 600; }
  .muted { color: #64748b; }
  .code { font-family: ui-monospace, Menlo, monospace; color: ${accent}; font-size: 9pt; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 8pt; text-transform: uppercase; letter-spacing: .04em; color: #64748b; font-weight: 500; padding: 4px 6px; border-bottom: 1px solid #cbd0ca; }
  td { padding: 6px; border-bottom: 1px solid #e4e6e1; vertical-align: top; }
  .sign { margin-top: 28px; display: flex; justify-content: flex-end; }
  .sign div { text-align: right; border-top: 1px solid #94a3b8; padding-top: 4px; min-width: 200px; font-size: 9pt; }
  .note { margin-top: 18px; font-size: 7.5pt; color: #94a3b8; }
  `;
}

export function prescriptionHtml(doc: PrescriptionDoc) {
  const hi = doc.lang === "hi";
  const L = (en: string, h: string) => (hi ? `${en} / ${h}` : en);
  const accent = doc.letterhead.accentHex || "#0f766e";

  const rows = doc.items
    .map(
      (it, i) => `
      <tr>
        <td class="muted">${i + 1}</td>
        <td><b>${esc(it.form)} ${esc(it.drug)}</b>${it.strength ? ` <span class="muted">${esc(it.strength)}</span>` : ""}${
          it.instructions ? `<div class="muted">${esc(it.instructions)}</div>` : ""
        }</td>
        <td>${esc(it.dose)}</td>
        <td><b>${esc(it.frequency)}</b>${hi && HI_FREQ[it.frequency] ? `<div class="muted">${HI_FREQ[it.frequency]}</div>` : ""}</td>
        <td>${esc(it.timing)}${hi && HI_TIMING[it.timing] ? `<div class="muted">${HI_TIMING[it.timing]}</div>` : ""}</td>
        <td>${it.durationDays ? `${it.durationDays} ${hi ? "दिन" : "days"}` : "—"}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html><html lang="${doc.lang}"><head><meta charset="utf-8"><style>${baseCss(accent)}
    .rx { font-size: 18pt; font-weight: 700; font-style: italic; color: ${accent}; margin: 6px 0 2px; }
    .rx span { font-size: 13pt; }
    .legend { font-size: 8pt; color: #64748b; margin-top: 4px; }
    .fees-meta { font-size: 8.5pt; color: #475569; margin-bottom: 6px; }
    .fees-row { display: flex; justify-content: space-between; padding: 3px 0; font-size: 9.5pt; }
    .fees-row.total { border-top: 1px solid #cbd0ca; margin-top: 4px; padding-top: 6px; font-weight: 700; }
    .amt { font-variant-numeric: tabular-nums; white-space: nowrap; }
  </style></head><body>
  ${letterheadHtml(
    doc.letterhead,
    `<div class="dr">${esc(doc.doctor.name)}</div>${doc.doctor.qualifications ? `<div>${esc(doc.doctor.qualifications)}</div>` : ""}${
      doc.doctor.registrationNo ? `<div>Reg. No. ${esc(doc.doctor.registrationNo)}</div>` : ""
    }`,
  )}
  <section class="strip">
    <div><b>${L("Patient", "मरीज़")}</b>${esc(doc.patient.name)}</div>
    <div><b>${L("Age / Sex", "उम्र / लिंग")}</b>${esc(doc.patient.ageSex)}</div>
    <div><b>UHID</b>${esc(doc.patient.uhid)}</div>
    <div><b>${L("Date", "तारीख़")}</b>${esc(doc.date)}</div>
  </section>

  ${doc.complaint || doc.regionSide ? `<h3>${L("Complaint", "तकलीफ़")}</h3><div>${esc([doc.regionSide, doc.complaint].filter(Boolean).join(" — "))}</div>` : ""}
  ${doc.findings.length ? `<h3>Examination</h3><div>${doc.findings.map((f) => `${esc(f.label)}: <b>${esc(f.value)}</b>`).join(" · ")}</div>` : ""}
  ${
    doc.diagnoses.length
      ? `<h3>${L("Diagnosis", "निदान")}</h3>${doc.diagnoses
          .map((d) => `<div><span class="code">${esc(d.code)}</span> ${esc(d.label)}${d.classification ? ` · <b>${esc(d.classification)}</b>` : ""}</div>`)
          .join("")}`
      : ""
  }

  ${
    doc.items.length
      ? `<div class="rx">R<span>x</span></div>
  <table>
    <thead><tr><th>#</th><th>${L("Medicine", "दवा")}</th><th>${L("Dose", "मात्रा")}</th><th>${L("Frequency", "कितनी बार")}</th><th>${L("When", "कब")}</th><th>${L("Duration", "कितने दिन")}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="legend">${hi ? "1-0-1 = सुबह – दोपहर – रात (1 = लें, 0 = न लें)" : "1-0-1 = morning – afternoon – night (1 = take, 0 = skip)"}</div>`
      : ""
  }

  ${doc.investigations.length ? `<h3>${L("Investigations", "जाँच")}</h3><div>${doc.investigations.map(esc).join(" · ")}</div>` : ""}
  ${doc.advice ? `<h3>${L("Advice", "सलाह")}</h3><div style="white-space: pre-line">${esc(doc.advice)}</div>` : ""}
  ${doc.followUp ? `<h3>${L("Follow-up", "दोबारा दिखाएँ")}</h3><div><b>${esc(doc.followUp)}</b></div>` : ""}

  ${
    doc.fees?.length
      ? `<h3>${L("Fees", "शुल्क")}</h3>${doc.fees
          .map(
            (r) => `<div class="fees-meta">${L("Receipt", "रसीद")} ${esc(r.receiptNo)} &nbsp;·&nbsp; ${esc(r.mode)} &nbsp;·&nbsp; ${esc(r.paidAt)}</div>
<div>${r.items.map((it) => `<div class="fees-row"><span>${esc(it.label)}</span><span class="amt">&#x20B9;&nbsp;${it.amountInr.toLocaleString("en-IN")}</span></div>`).join("")}
<div class="fees-row total"><span>${L("Total", "कुल")}</span><span class="amt">&#x20B9;&nbsp;${r.totalInr.toLocaleString("en-IN")}</span></div></div>`,
          )
          .join("")}`
      : ""
  }

  <div class="sign"><div><b>${esc(doc.doctor.name)}</b>${doc.doctor.registrationNo ? `<br>Reg. No. ${esc(doc.doctor.registrationNo)}` : ""}</div></div>
  <p class="note">Generated by RF Health Ortho. ${doc.patient.abha ? `ABHA ${esc(doc.patient.abha)}. ` : ""}Not valid for controlled drugs without a signature.</p>
  ${doc.extraHtml ?? ""}
  </body></html>`;
}

export function footerHtml(text: string) {
  return `<div style="width:100%;font:7.5pt Inter,Arial,sans-serif;color:#94a3b8;padding:0 14mm;display:flex;justify-content:space-between">
    <span>${esc(text)}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
}
