import "server-only";
import { db, type Ctx } from "@/lib/scoped-db";
import { ageFromDob, formatDay } from "@/lib/dates";
import { renderPdf } from "@/adapters/pdf";
import { storage } from "@/adapters/storage";
import { TEMPLATES, REGION_LABEL } from "@/clinical/templates";
import { summarizeAnswers } from "@/clinical/summary";
import { formatClassification } from "@/clinical/fractures";
import { baseCss, footerHtml, letterheadHtml, prescriptionHtml, type Letterhead } from "@/pdf-templates/prescription";
import { handoutHtml, type HandoutSelection } from "@/pdf-templates/handout";
import { esc } from "@/lib/escape";
import type { RxItem } from "@/clinical/types";

const SEX: Record<string, string> = { MALE: "M", FEMALE: "F", OTHER: "O" };
const SIDE: Record<string, string> = { LEFT: "Left", RIGHT: "Right", BILATERAL: "Bilateral", NOT_APPLICABLE: "" };

export async function clinicLetterhead(ctx: Ctx): Promise<Letterhead> {
  const clinic = await db(ctx).clinic.findFirstOrThrow({});
  const lh = (clinic.letterhead ?? {}) as { headerLines?: string[]; footer?: string; accentHex?: string; logoKey?: string };
  // Inline the logo so headless Chromium needs no network or auth to draw it.
  const logo = lh.logoKey ? await storage.get(lh.logoKey) : null;
  return {
    clinicName: clinic.name,
    headerLines: lh.headerLines ?? [clinic.name],
    address: clinic.address,
    phone: clinic.phone,
    email: clinic.email,
    footer: lh.footer,
    accentHex: lh.accentHex ?? "#0F766E",
    logoDataUri: logo ? `data:${logo.contentType};base64,${logo.body.toString("base64")}` : null,
  };
}

/** Prescription HTML for an encounter (letterhead, findings, diagnosis, Rx, advice, follow-up). */
export async function buildPrescriptionHtml(ctx: Ctx, encounterId: string, part: "all" | "exercises" = "all") {
  const d = db(ctx);
  const enc = await d.encounter.findFirstOrThrow({
    where: { id: encounterId },
    include: {
      diagnoses: { where: { deletedAt: null }, orderBy: { isPrimary: "desc" } },
      prescription: true,
      appointment: { include: { receipts: { where: { voidedAt: null }, orderBy: { paidAt: "asc" } } } },
    },
  });
  const [patient, doctor, letterhead] = await Promise.all([
    d.patient.findFirstOrThrow({ where: { id: enc.patientId } }),
    d.user.findFirstOrThrow({ where: { id: enc.doctorId, deletedAt: undefined } }),
    clinicLetterhead(ctx),
  ]);
  const tmpl = TEMPLATES[enc.templateId];
  const findings = tmpl
    ? summarizeAnswers(tmpl, (enc.answers ?? {}) as Record<string, unknown>)
        .filter((f) => f.abnormal || f.label === "Pain (VAS)")
        .slice(0, 8)
    : [];
  const rx = enc.prescription;
  const lang = (patient.preferredLanguage === "hi" ? "hi" : "en") as "en" | "hi";
  const date = formatDay(new Date(enc.date.toISOString().slice(0, 10)));
  const handouts = handoutHtml((rx?.handouts as HandoutSelection[] | null) ?? [], { lang, patientName: patient.name, date, doctor: doctor.name });
  const filename = `Rx-${patient.uhid}-${enc.date.toISOString().slice(0, 10)}.pdf`;
  if (part === "exercises") {
    if (!handouts) throw new Error("No exercise handout on this visit");
    // Exercises only (e.g. a reprint for the physio): letterhead, then the handout without the leading page break.
    const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${baseCss(letterhead.accentHex)} .handout{break-before:auto}</style></head><body>
      ${letterheadHtml(letterhead, `<div class="dr">${esc(doctor.name)}</div>`)}${handouts}</body></html>`;
    return { html, filename: filename.replace("Rx-", "Exercises-"), patient, doctor, letterhead, lang };
  }
  const fees = (enc.appointment?.receipts ?? []).map((r) => ({
    receiptNo: r.receiptNo,
    items: (r.items as { label: string; amountInr: number }[]),
    totalInr: r.totalInr,
    mode: r.mode as string,
    paidAt: formatDay(r.paidAt),
  }));

  const html = prescriptionHtml({
    letterhead,
    doctor: { name: doctor.name, qualifications: doctor.qualifications, registrationNo: doctor.registrationNo },
    patient: {
      name: patient.name,
      ageSex: `${ageFromDob(patient.dob) ?? "—"} / ${SEX[patient.sex]}`,
      uhid: patient.uhid,
      abha: patient.abhaNumber,
      mobile: patient.mobile,
    },
    date,
    lang,
    complaint: enc.chiefComplaint,
    regionSide: enc.region ? [REGION_LABEL[enc.region], enc.side ? SIDE[enc.side] : ""].filter(Boolean).join(" · ") : null,
    findings,
    diagnoses: enc.diagnoses.map((x) => ({
      code: x.icd10Code,
      label: x.icd10Label,
      classification: formatClassification(x.classificationSystem, x.classificationCode),
    })),
    items: (rx?.items as RxItem[]) ?? [],
    investigations: ((rx?.investigations as { name: string }[]) ?? []).map((i) => i.name),
    advice: rx?.advice,
    followUp: rx?.followUpOn ? formatDay(rx.followUpOn) : null,
    fees: fees.length ? fees : undefined,
    extraHtml: handouts,
  });
  return { html, filename, patient, doctor, letterhead, lang };
}

export async function buildPrescriptionPdf(ctx: Ctx, encounterId: string, part: "all" | "exercises" = "all") {
  const doc = await buildPrescriptionHtml(ctx, encounterId, part);
  const pdf = await renderPdf(doc.html, { footerHtml: footerHtml(doc.letterhead.footer ?? doc.letterhead.clinicName) });
  return { ...doc, pdf };
}
