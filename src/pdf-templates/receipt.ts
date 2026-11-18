import { esc } from "@/lib/escape";
import { formatInr, inrInWords } from "@/lib/money";
import { baseCss, letterheadHtml, type Letterhead } from "./prescription";

export type ReceiptDoc = {
  letterhead: Letterhead;
  receiptNo: string;
  date: string;
  patient: { name: string; uhid: string; ageSex: string };
  doctor: string | null;
  items: { label: string; amountInr: number }[];
  totalInr: number;
  mode: string;
  reference: string | null;
  issuedBy: string;
  voided: { reason: string } | null;
};

/** One-page fee receipt on the clinic letterhead. Not a tax invoice (healthcare services are GST-exempt). */
export function receiptHtml(doc: ReceiptDoc) {
  const rows = doc.items
    .map((i, n) => `<tr><td class="n">${n + 1}</td><td>${esc(i.label)}</td><td class="amt">${esc(formatInr(i.amountInr))}</td></tr>`)
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${baseCss(doc.letterhead.accentHex)}
  .title { display:flex; justify-content:space-between; align-items:baseline; margin: 14px 0 10px; }
  .title h1 { margin:0; font-size:15pt; letter-spacing:.02em; }
  .meta { font-size:9.5pt; color:#334155; text-align:right; }
  table { width:100%; border-collapse:collapse; font-size:10.5pt; }
  th { text-align:left; font-size:8pt; text-transform:uppercase; letter-spacing:.05em; color:#64748b; font-weight:600; border-bottom:1px solid #cbd0ca; padding:6px 4px; }
  td { padding:7px 4px; border-bottom:1px solid #e4e6e1; }
  td.n { width:28px; color:#64748b; }
  .amt { text-align:right; white-space:nowrap; }
  tfoot td { font-weight:700; border-bottom:none; font-size:11.5pt; }
  .words { margin-top:6px; font-size:9.5pt; color:#334155; }
  .paid { margin-top:14px; display:flex; justify-content:space-between; font-size:9.5pt; color:#334155; }
  .sign { margin-top:48px; text-align:right; font-size:9.5pt; color:#334155; }
  .note { margin-top:20px; font-size:8pt; color:#64748b; }
  .void { position:fixed; top:38%; left:0; right:0; text-align:center; font-size:72pt; font-weight:700; color:rgba(180,35,24,.18); transform:rotate(-18deg); }
  </style></head><body>
  ${letterheadHtml(doc.letterhead, doc.doctor ? `<div class="dr">${esc(doc.doctor)}</div>` : "")}
  ${doc.voided ? `<div class="void">VOID</div>` : ""}
  <div class="title"><h1>Receipt</h1><div class="meta">No. <b>${esc(doc.receiptNo)}</b><br>${esc(doc.date)}</div></div>
  <div class="strip" style="grid-template-columns:2fr 1fr 1fr">
    <div><b>Received from</b>${esc(doc.patient.name)}</div>
    <div><b>Age / Sex</b>${esc(doc.patient.ageSex)}</div>
    <div><b>UHID</b>${esc(doc.patient.uhid)}</div>
  </div>
  <table>
    <thead><tr><th></th><th>Towards</th><th class="amt">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><td></td><td>Total</td><td class="amt">${esc(formatInr(doc.totalInr))}</td></tr></tfoot>
  </table>
  <div class="words">${esc(inrInWords(doc.totalInr))}</div>
  <div class="paid"><span>Paid by <b>${esc(doc.mode)}</b>${doc.reference ? ` · Ref ${esc(doc.reference)}` : ""}</span><span>Issued by ${esc(doc.issuedBy)}</span></div>
  ${doc.voided ? `<p class="note" style="color:#b42318">This receipt was voided: ${esc(doc.voided.reason)}</p>` : ""}
  <div class="sign">Authorised signatory</div>
  <p class="note">This is a receipt for medical services and not a tax invoice.${doc.letterhead.footer ? ` ${esc(doc.letterhead.footer)}` : ""}</p>
  </body></html>`;
}
