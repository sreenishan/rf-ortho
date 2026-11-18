"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, restore, softDelete, stamp } from "@/lib/scoped-db";
import { createStudySchema, studyTagsSchema, type CreateStudyInput, type StudyTags } from "./schema";
import { verifyReceipt } from "./processing";
import { annotationsSchema, type Annotation } from "./annotations";

const ROLES = ["DOCTOR", "ASSISTANT"] as const;
const id = z.string().cuid();

export async function createImagingStudy(input: CreateStudyInput) {
  return run(async () => {
    const { ctx } = await requireActionUser([...ROLES]);
    const v = createStudySchema.parse(input);
    for (const f of v.files) {
      if (!verifyReceipt(ctx.clinicId, f.file, f.receipt)) throw new Error("Upload expired. Please add the file again.");
    }
    const d = db(ctx);
    await d.patient.findFirstOrThrow({ where: { id: v.patientId }, select: { id: true } });
    if (v.surgeryCaseId) await d.surgeryCase.findFirstOrThrow({ where: { id: v.surgeryCaseId, patientId: v.patientId }, select: { id: true } });
    if (v.encounterId) await d.encounter.findFirstOrThrow({ where: { id: v.encounterId, patientId: v.patientId }, select: { id: true } });

    const study = await d.imagingStudy.create({
      data: {
        ...stamp(ctx),
        patientId: v.patientId,
        encounterId: v.encounterId,
        surgeryCaseId: v.surgeryCaseId,
        modality: v.modality,
        region: v.region,
        side: v.side,
        takenOn: new Date(`${v.takenOn}T00:00:00Z`),
        phase: v.phase,
        view: v.view,
        note: v.note,
        files: v.files.map((f) => f.file),
      },
    });
    revalidatePath(`/patients/${v.patientId}`);
    revalidatePath(`/patients/${v.patientId}/imaging`);
    return { studyId: study.id };
  });
}

/** Re-tag a study (fix the side, add the phase…). */
export async function updateImagingStudy(studyId: string, tags: StudyTags) {
  return run(async () => {
    const { ctx } = await requireActionUser([...ROLES]);
    const v = studyTagsSchema.parse(tags);
    const d = db(ctx);
    const s = await d.imagingStudy.update({
      where: { id: id.parse(studyId) },
      data: {
        modality: v.modality, region: v.region, side: v.side, phase: v.phase, view: v.view ?? null, note: v.note ?? null,
        takenOn: new Date(`${v.takenOn}T00:00:00Z`), surgeryCaseId: v.surgeryCaseId,
      },
    });
    revalidatePath(`/patients/${s.patientId}/imaging`);
    return null;
  });
}

/**
 * Save the measurements drawn on a study (the whole list; last save wins). Doctors and assistants.
 * The audit row records that annotations changed, not the coordinates.
 */
export async function saveAnnotations(studyId: string, annotations: Annotation[]) {
  return run(async () => {
    const { ctx, user } = await requireActionUser([...ROLES]);
    const list = annotationsSchema.parse(annotations);
    const d = db(ctx);
    const s = await d.imagingStudy.findFirstOrThrow({ where: { id: id.parse(studyId) }, select: { id: true, files: true } });
    const fileCount = Array.isArray(s.files) ? s.files.length : 0;
    if (list.some((a) => a.fileIdx >= fileCount)) throw new Error("Measurement refers to a missing image");
    const now = new Date().toISOString();
    await d.imagingStudy.update({
      where: { id: s.id },
      data: { annotations: list.map((a) => ({ ...a, by: a.by ?? user.name.slice(0, 40), at: a.at ?? now })) },
    });
    return { savedAt: now };
  });
}

/** Soft delete (clinical records are never hard-deleted). Pair with restoreImagingStudy for undo. */
export async function deleteImagingStudy(studyId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser([...ROLES]);
    await softDelete(ctx, "imagingStudy", id.parse(studyId));
    return null;
  });
}

export async function restoreImagingStudy(studyId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser([...ROLES]);
    await restore(ctx, "imagingStudy", id.parse(studyId));
    return null;
  });
}
