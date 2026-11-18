import "server-only";
import { randomUUID } from "node:crypto";
import { ABDM_OFF, guarded, integrations } from "@/lib/integrations";
import type { Bundle, DocKind } from "./fhir";

/**
 * ABDM Milestone 2 — we act as a Health Information Provider (HIP).
 *
 * Real flow (sandbox → prod): HIP-initiated linking tells the gateway which care contexts (one per signed visit or op
 * note) belong to an ABHA. Later, when the patient approves a consent request from an HIU, the gateway calls our
 * `/health-information/hip/request`; we build the bundles for the consented care contexts and date range, encrypt
 * them (Fidelius ECDH + AES-GCM) and push them to the HIU's dataPushUrl.
 *
 * The mock records linked contexts in memory and "transfers" by accepting the bundles; the app code above it
 * (care-context selection, bundle building, validation, consent checks, audit) is the same either way.
 */
export type CareContext = {
  referenceNumber: string; // our stable id for the record, e.g. "enc_<id>"
  display: string; // "OP consult · 12 Nov 2026 · Dr. Mehta"
  hiType: "OPConsultation" | "Prescription" | "HealthDocumentRecord";
  kind: DocKind;
};

export interface HipAdapter {
  linkCareContexts(input: { abhaNumber: string; abhaAddress: string | null; patientReference: string; display: string; contexts: CareContext[] }): Promise<{ requestId: string; linked: number }>;
  /** Push encrypted bundles to an HIU after a consented request. */
  transfer(input: { transactionId: string; consentId: string; bundles: { careContextReference: string; bundle: Bundle }[] }): Promise<{ acknowledged: number }>;
}

class MockHip implements HipAdapter {
  private linked = new Map<string, Set<string>>();

  async linkCareContexts(input: Parameters<HipAdapter["linkCareContexts"]>[0]) {
    const set = this.linked.get(input.abhaNumber) ?? new Set<string>();
    for (const c of input.contexts) set.add(c.referenceNumber);
    this.linked.set(input.abhaNumber, set);
    return { requestId: randomUUID(), linked: input.contexts.length };
  }

  async transfer(input: Parameters<HipAdapter["transfer"]>[0]) {
    return { acknowledged: input.bundles.length };
  }
}

export const hip: HipAdapter = guarded(new MockHip(), () => integrations().abdm, ABDM_OFF);
