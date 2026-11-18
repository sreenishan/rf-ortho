import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { ageFromDob, formatDay } from "@/lib/dates";
import { renderPdf } from "@/adapters/pdf";
import { consentTextFor } from "@/clinical/consent-texts";
import { opNoteTemplateFor } from "@/clinical/op-notes";
import { PROCEDURE_BY_CODE } from "@/clinical/procedures";
import { clinicLetterhead } from "@/features/encounters/documents";
import { footerHtml } from "@/pdf-templates/prescription";
import { consentHtml, opNoteHtml } from "@/pdf-templates/surgery";

const SEX: Record<string, string> = { MALE: "M", FEMALE: "F", OTHER: "O" };
const SIDE_EN: Record<string, string> = { LEFT: "Left", RIGHT: "Right", BILATERAL: "Bilateral", NOT_APPLICABLE: "" };
const SIDE_HI: Record<string, string> = { LEFT: "बायाँ", RIGHT: "दायाँ", BILATERAL: "दोनों", NOT_APPLICABLE: "" };

async function loadCase(ctx: Ctx, caseId: string) {
  const d = db(ctx);
  const c = await d.surgeryCase.findFirstOrThrow({
    where: { id: caseId },
    include: { patient: true, opNote: true, implants: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } } },
  });
  const [surgeon, letterhead] = await Promise.all([
    d.user.findFirstOrThrow({ where: { id: c.surgeonId, deletedAt: undefined }, select: { name: true } }),
    clinicLetterhead(ctx),
  ]);
  const patient = { name: c.patient.name, ageSex: `${ageFromDob(c.patient.dob) ?? "—"} / ${SEX[c.patient.sex]}`, uhid: c.patient.uhid };
  return { c, surgeon, letterhead, patient };
}

export async function buildConsentPdf(ctx: Ctx, caseId: string, langOverride?: "en" | "hi") {
  const { c, surgeon, letterhead, patient } = await loadCase(ctx, caseId);
  const lang = langOverride ?? ((c.consentLanguage ?? c.patient.preferredLanguage) === "hi" ? "hi" : "en");
  const html = consentHtml({
    letterhead, lang, patient, surgeon: surgeon.name, hospital: c.hospital,
    procedure: c.procedureName, side: (lang === "hi" ? SIDE_HI : SIDE_EN)[c.side],
    plannedDate: c.plannedDate ? formatDay(c.plannedDate) : null,
    text: consentTextFor(c.procedureCode),
  });
  const pdf = await renderPdf(html, { footerHtml: footerHtml(`${letterhead.clinicName} · Consent ${patient.uhid}`) });
  return { pdf, html, lang, filename: `Consent-${patient.uhid}-${c.procedureCode}.pdf`, patientId: c.patientId };
}

export async function buildOpNotePdf(ctx: Ctx, caseId: string) {
  const { c, surgeon, letterhead, patient } = await loadCase(ctx, caseId);
  const tmpl = opNoteTemplateFor(c.opNote?.templateId ?? PROCEDURE_BY_CODE[c.procedureCode]?.opNoteTemplate ?? "arthroscopy");
  const answers = (c.opNote?.answers ?? {}) as Record<string, unknown>;
  const fields = tmpl.fields.flatMap((f) => {
    const v = answers[f.id];
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) return [];
    return [{ label: f.label, value: Array.isArray(v) ? v.join(", ") : String(v) }];
  });
  const html = opNoteHtml({
    letterhead, patient, surgeon: surgeon.name, hospital: c.hospital, procedure: c.procedureName, side: SIDE_EN[c.side],
    date: c.actualDate ? formatDay(c.actualDate) : "—",
    fields,
    findings: c.opNote?.findings ?? "",
    steps: c.opNote?.steps ?? tmpl.steps,
    implants: c.implants,
    complications: c.opNote?.complications ?? "",
    postOpPlan: c.opNote?.postOpPlan ?? "",
    signedAt: c.opNote?.signedAt ? c.opNote.signedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : null,
  });
  const pdf = await renderPdf(html, { footerHtml: footerHtml(`${letterhead.clinicName} · Op note ${patient.uhid}`) });
  return { pdf, html, filename: `OpNote-${patient.uhid}-${c.procedureCode}.pdf`, patientId: c.patientId };
}
