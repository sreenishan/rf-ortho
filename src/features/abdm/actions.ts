"use server";

import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, writeAudit } from "@/lib/scoped-db";
import { hip } from "@/adapters/abdm/hip";
import { bundleFor, careContextsFor } from "./service";

const pid = z.string().cuid();
const ROLES: ("DOCTOR" | "ASSISTANT")[] = ["DOCTOR", "ASSISTANT"];

async function shareablePatient(ctx: Parameters<typeof db>[0], patientId: string) {
  const p = await db(ctx).patient.findFirstOrThrow({
    where: { id: patientId },
    select: { id: true, name: true, abhaNumber: true, abhaAddress: true, consentAbdmSharing: true },
  });
  if (!p.abhaNumber) throw new Error("Link an ABHA first");
  if (!p.consentAbdmSharing) throw new Error("The patient has not consented to ABDM sharing. Update consent first.");
  return p as typeof p & { abhaNumber: string };
}

/**
 * HIP-initiated linking: tell ABDM which signed records belong to this ABHA so the patient sees them in their PHR app.
 * Every bundle is built and validated first, so a record that can't be served later is never advertised.
 */
export async function linkRecordsToAbha(patientId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const id = pid.parse(patientId);
    const p = await shareablePatient(ctx, id);
    const records = await careContextsFor(ctx, id);
    if (!records.length) throw new Error("No signed visits or op notes to link yet");
    for (const r of records) await bundleFor(ctx, id, r);
    const res = await hip.linkCareContexts({
      abhaNumber: p.abhaNumber,
      abhaAddress: p.abhaAddress,
      patientReference: id,
      display: p.name,
      contexts: records.map(({ referenceNumber, display, hiType, kind }) => ({ referenceNumber, display, hiType, kind })),
    });
    await writeAudit(ctx, "SHARE", "Patient", id, id, {
      abdm: "care-contexts-linked",
      count: res.linked,
      requestId: res.requestId,
      contexts: records.map((r) => r.referenceNumber),
    });
    return { linked: res.linked };
  });
}

/** Download the FHIR R4 document bundles (what an HIU would receive). Logged as an export. */
export async function exportFhirBundles(patientId: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(ROLES);
    const id = pid.parse(patientId);
    const records = await careContextsFor(ctx, id);
    if (!records.length) throw new Error("No signed visits or op notes yet");
    const generatedAt = new Date().toISOString();
    const bundles = [];
    for (const r of records) bundles.push({ careContext: r.referenceNumber, hiType: r.hiType, bundle: await bundleFor(ctx, id, r, generatedAt) });
    await writeAudit(ctx, "EXPORT", "Patient", id, id, { format: "fhir-r4", count: bundles.length });
    return { generatedAt, bundles };
  });
}
