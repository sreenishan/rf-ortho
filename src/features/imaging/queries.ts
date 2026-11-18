import "server-only";
import { notFound } from "next/navigation";
import { audit, db, type Ctx } from "@/lib/scoped-db";
import { ageFromDob } from "@/lib/dates";
import { storage } from "@/adapters/storage";
import type { ImagingPhase, Modality, Region, Side } from "@/generated/prisma/enums";
import type { StoredFile } from "./processing";
import { annotationsSchema, type Annotation } from "./annotations";

export type StudyView = {
  id: string;
  modality: Modality;
  region: Region;
  side: Side;
  takenOn: string;
  phase: ImagingPhase;
  view: string | null;
  note: string | null;
  surgeryCaseId: string | null;
  encounterId: string | null;
  files: { url: string; thumbUrl: string; mime: string; width?: number; height?: number; pages?: number; name?: string }[];
  annotations: Annotation[];
};

export async function getPatientImaging(ctx: Ctx, patientId: string) {
  const d = db(ctx);
  const patient = await d.patient.findFirst({ where: { id: patientId }, select: { id: true, name: true, dob: true, sex: true, uhid: true } });
  if (!patient) notFound();
  await audit.view(ctx, "ImagingStudy", patient.id, patient.id);

  const [studies, cases, lastEnc] = await Promise.all([
    d.imagingStudy.findMany({ where: { patientId }, orderBy: [{ takenOn: "desc" }, { createdAt: "desc" }] }),
    d.surgeryCase.findMany({
      where: { patientId },
      select: { id: true, procedureName: true, side: true, actualDate: true },
      orderBy: { createdAt: "desc" },
    }),
    d.encounter.findFirst({ where: { patientId }, orderBy: { date: "desc" }, select: { region: true, side: true } }),
  ]);

  // Signed URLs live 2 hours: long enough for a clinic session, short enough not to be shareable.
  const ttl = 2 * 60 * 60;
  return {
    patient: { id: patient.id, name: patient.name, age: ageFromDob(patient.dob), sex: patient.sex, uhid: patient.uhid },
    studies: studies.map<StudyView>((s) => ({
      id: s.id,
      modality: s.modality,
      region: s.region,
      side: s.side,
      takenOn: s.takenOn.toISOString().slice(0, 10),
      phase: s.phase,
      view: s.view,
      note: s.note,
      surgeryCaseId: s.surgeryCaseId,
      encounterId: s.encounterId,
      // Drop anything malformed so the viewer never chokes on old data.
      annotations: (() => {
        const r = annotationsSchema.safeParse(s.annotations ?? []);
        return r.success ? r.data : [];
      })(),
      files: ((s.files as StoredFile[]) ?? []).map((f) => ({
        url: storage.signedUrl(f.key, ttl),
        thumbUrl: storage.signedUrl(f.thumbKey ?? f.key, ttl),
        mime: f.mime,
        width: f.width,
        height: f.height,
        pages: f.pages,
        name: f.originalName,
      })),
    })),
    cases: cases.map((c) => ({ id: c.id, label: `${c.procedureName}${c.side === "LEFT" ? " · Left" : c.side === "RIGHT" ? " · Right" : ""}`, actualDate: c.actualDate?.toISOString() ?? null })),
    // New uploads usually continue the latest series, so default to its region/side; else the last visit's.
    defaults: { region: studies[0]?.region ?? lastEnc?.region ?? null, side: studies[0]?.side ?? lastEnc?.side ?? null },
  };
}

export type PatientImaging = Awaited<ReturnType<typeof getPatientImaging>>;
