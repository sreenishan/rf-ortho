"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, stamp, writeAudit } from "@/lib/scoped-db";
import { ageFromDob, istDay } from "@/lib/dates";
import { verifyAbhaLink } from "@/adapters/abdm/abha";
import { CONSENT_NOTICE_VERSION } from "@/clinical/consent-notice";
import { enqueue } from "@/features/appointments/service";
import { startConsult } from "@/features/appointments/actions";
import { listPatients } from "./queries";
import { MOBILE, registerSchema, updateSchema, type RegisterInput } from "./schema";

export type FamilyMatch = { id: string; name: string; uhid: string; age: number | null; sex: string };

/** Patients already registered on this mobile (families often share one number). */
export async function findByMobile(mobile: string): Promise<FamilyMatch[]> {
  const { ctx } = await requireActionUser();
  if (!MOBILE.test(mobile)) return [];
  const rows = await db(ctx).patient.findMany({
    where: { OR: [{ mobile }, { altMobile: mobile }] },
    select: { id: true, name: true, uhid: true, dob: true, sex: true },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
  return rows.map((r) => ({ id: r.id, name: r.name, uhid: r.uhid, age: ageFromDob(r.dob), sex: r.sex }));
}

/** Clinic-scoped sequential UHID, e.g. RFO-000041. */
async function nextUhid(d: ReturnType<typeof db>) {
  const last = await d.patient.findFirst({
    where: { uhid: { startsWith: "RFO-" }, deletedAt: undefined },
    orderBy: { uhid: "desc" },
    select: { uhid: true },
  });
  const n = last ? parseInt(last.uhid.slice(4), 10) + 1 : 1;
  return `RFO-${String(n).padStart(6, "0")}`;
}

export async function registerPatient(input: RegisterInput) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const v = registerSchema.parse(input);
    const d = db(ctx);

    if (v.abha) {
      if (!verifyAbhaLink(v.abha.linkToken, ctx.clinicId, v.abha.abhaNumber, v.abha.abhaAddress)) {
        throw new Error("ABHA verification expired. Verify the ABHA again.");
      }
      const taken = await d.patient.findFirst({ where: { abhaNumber: v.abha.abhaNumber }, select: { uhid: true } });
      if (taken) throw new Error(`This ABHA is already linked to ${taken.uhid}`);
    }

    let dob: Date;
    let dobIsEstimated = false;
    if (v.ageMode === "dob") {
      dob = new Date(`${v.dob}T00:00:00Z`);
    } else {
      // Age only: store 1 July of the estimated birth year and flag it as estimated.
      dob = new Date(Date.UTC(new Date().getUTCFullYear() - (v.ageYears ?? 0), 6, 1));
      dobIsEstimated = true;
    }

    const now = new Date();
    let patient;
    for (let attempt = 0; ; attempt++) {
      try {
        patient = await d.patient.create({
          data: {
            ...stamp(ctx),
            uhid: await nextUhid(d),
            name: v.name.replace(/\s+/g, " "),
            sex: v.sex,
            dob,
            dobIsEstimated,
            mobile: v.mobile,
            altMobile: v.altMobile,
            address: v.address,
            city: v.city,
            pincode: v.pincode,
            preferredLanguage: v.preferredLanguage,
            abhaNumber: v.abha?.abhaNumber,
            abhaAddress: v.abha?.abhaAddress,
            abhaLinkedAt: v.abha ? now : null,
            consentNoticeVersion: CONSENT_NOTICE_VERSION,
            consentTreatment: v.consentTreatment,
            consentDataProcessing: v.consentDataProcessing,
            consentWhatsApp: v.consentWhatsApp,
            consentAbdmSharing: v.consentAbdmSharing,
            consentCapturedAt: now,
            consentCapturedById: ctx.userId,
          },
        });
        break;
      } catch (e) {
        // UHID race between two desks: take the next number.
        if (attempt >= 2 || (e as { code?: string }).code !== "P2002") throw e;
      }
    }

    let tokenNo: number | null = null;
    if (v.queue) {
      const appt = await enqueue(ctx, { patientId: patient.id, doctorId: v.queue.doctorId, kind: v.queue.kind, reason: v.queue.reason });
      tokenNo = appt.tokenNo;
      revalidatePath("/today");
    }
    revalidatePath("/patients");
    return { id: patient.id, uhid: patient.uhid, name: patient.name, tokenNo };
  });
}

// ── Profile actions ─────────────────────────────────────────

const pid = z.string().cuid();

export async function loadPatients(query: string, cursor?: string) {
  const { ctx } = await requireActionUser();
  return listPatients(ctx, { query: z.string().max(60).parse(query), cursor: cursor ? pid.parse(cursor) : undefined });
}

export async function updatePatient(patientId: string, input: z.input<typeof updateSchema>) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const v = updateSchema.parse(input);
    const dob =
      v.ageMode === "dob"
        ? { dob: new Date(`${v.dob}T00:00:00Z`), dobIsEstimated: false }
        : { dob: new Date(Date.UTC(new Date().getUTCFullYear() - (v.ageYears ?? 0), 6, 1)), dobIsEstimated: true };
    await db(ctx).patient.update({
      where: { id: pid.parse(patientId) },
      data: {
        name: v.name.replace(/\s+/g, " "),
        sex: v.sex,
        mobile: v.mobile,
        altMobile: v.altMobile ?? null,
        address: v.address ?? null,
        city: v.city ?? null,
        pincode: v.pincode ?? null,
        preferredLanguage: v.preferredLanguage,
        ...(v.ageChanged ? dob : {}),
      },
    });
    revalidatePath(`/patients/${patientId}`);
    return null;
  });
}

const consentUpdate = z.object({
  consentWhatsApp: z.boolean(),
  consentAbdmSharing: z.boolean(),
});

/** Optional consents can be given or withdrawn any time (DPDP). Each change is audited with before/after. */
export async function updateConsent(patientId: string, input: z.input<typeof consentUpdate>) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const v = consentUpdate.parse(input);
    const d = db(ctx);
    const p = await d.patient.findFirstOrThrow({ where: { id: pid.parse(patientId) }, select: { abhaNumber: true } });
    if (v.consentAbdmSharing && !p.abhaNumber) throw new Error("Link an ABHA first");
    await d.patient.update({
      where: { id: patientId },
      data: { ...v, consentNoticeVersion: CONSENT_NOTICE_VERSION, consentCapturedAt: new Date(), consentCapturedById: ctx.userId },
    });
    revalidatePath(`/patients/${patientId}`);
    return null;
  });
}

const abhaLink = z.object({
  abhaNumber: z.string().regex(/^\d{2}-\d{4}-\d{4}-\d{4}$/),
  abhaAddress: z.string().nullable(),
  linkToken: z.string().min(10),
});

export async function linkAbha(patientId: string, input: z.input<typeof abhaLink>) {
  return run(async () => {
    const { ctx } = await requireActionUser();
    const v = abhaLink.parse(input);
    if (!verifyAbhaLink(v.linkToken, ctx.clinicId, v.abhaNumber, v.abhaAddress)) {
      throw new Error("ABHA verification expired. Verify again.");
    }
    const d = db(ctx);
    const id = pid.parse(patientId);
    const taken = await d.patient.findFirst({ where: { abhaNumber: v.abhaNumber, id: { not: id } }, select: { uhid: true } });
    if (taken) throw new Error(`This ABHA is already linked to ${taken.uhid}`);
    await d.patient.update({
      where: { id },
      data: { abhaNumber: v.abhaNumber, abhaAddress: v.abhaAddress, abhaLinkedAt: new Date(), consentAbdmSharing: true },
    });
    revalidatePath(`/patients/${id}`);
    return null;
  });
}

/** DPDP right of access: the patient’s own record as JSON. Audited as EXPORT. */
export async function exportPatientData(patientId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR", "ASSISTANT"]);
    const id = pid.parse(patientId);
    const d = db(ctx);
    const hidden = { clinicId: true, createdById: true, deletedAt: true } as const;
    const patient = await d.patient.findFirstOrThrow({ where: { id }, omit: { ...hidden, consentCapturedById: true } });
    const [encounters, imaging, surgeryCases, outcomes] = await Promise.all([
      d.encounter.findMany({
        where: { patientId: id },
        omit: hidden,
        include: { diagnoses: { where: { deletedAt: null } }, prescription: true },
      }),
      d.imagingStudy.findMany({ where: { patientId: id }, omit: { ...hidden, files: true } }),
      d.surgeryCase.findMany({
        where: { patientId: id },
        omit: hidden,
        include: { implants: { where: { deletedAt: null } }, followUps: true, opNote: true },
      }),
      d.outcomeScore.findMany({ where: { patientId: id }, omit: hidden }),
    ]);
    await writeAudit(ctx, "EXPORT", "Patient", id, id, null);
    return { exportedAt: new Date().toISOString(), noticeVersion: CONSENT_NOTICE_VERSION, patient, encounters, imaging, surgeryCases, outcomes };
  });
}

/** Start a consult from the profile: puts the patient in the queue if needed, then opens the visit. */
export async function startConsultForPatient(patientId: string) {
  return run(async () => {
    const { ctx, user } = await requireActionUser(["DOCTOR", "ASSISTANT"]);
    const id = pid.parse(patientId);
    const d = db(ctx);
    let appt = await d.appointment.findFirst({
      where: { patientId: id, date: istDay(), status: { notIn: ["CANCELLED", "NO_SHOW", "DONE"] } },
      select: { id: true },
    });
    if (!appt) {
      const doctorId =
        user.role === "DOCTOR"
          ? user.id
          : (await d.user.findFirstOrThrow({ where: { role: "DOCTOR", active: true }, select: { id: true } })).id;
      appt = await enqueue(ctx, { patientId: id, doctorId, kind: "WALK_IN" });
    }
    const res = await startConsult(appt.id);
    if (!res.ok) throw new Error(res.error);
    return res.data;
  });
}
