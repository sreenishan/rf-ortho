import { describe, expect, it } from "vitest";
import {
  buildOpConsultBundle, buildOpNoteBundle, buildPrescriptionBundle, stableUuid, validateBundle,
  type Bundle, type Common, type Resource,
} from "@/adapters/abdm/fhir";

const common: Common = {
  generatedAt: "2026-11-17T10:00:00.000Z",
  patient: { id: "pat1", clinicId: "cli1", uhid: "RFO-000123", name: "Sunita Deshpande", sex: "FEMALE", dob: "1968-04-02", abhaNumber: "91-1234-5678-9012", abhaAddress: "sunita@abdm" },
  practitioner: { id: "doc1", name: "Dr. Arjun Mehta", registrationNo: "MMC-2011-04567", hprId: null, qualifications: "MS (Ortho)" },
  organization: { id: "cli1", name: "Mehta Ortho Clinic", hfrId: "IN2710000123", phone: "020 2567 8901", address: "Kothrud, Pune 411038" },
};

const diagnoses = [
  { id: "dx1", icd10Code: "M17.1", icd10Label: "Primary osteoarthritis of knee", side: "RIGHT" as const, classification: null, isPrimary: true },
  { id: "dx2", icd10Code: "S82.10", icd10Label: "Fracture of upper end of tibia", side: "LEFT" as const, classification: "Schatzker II", isPrimary: false },
];

const prescription = {
  id: "rx1",
  items: [
    { drug: "Aceclofenac + Paracetamol", strength: "100/325 mg", form: "Tab", dose: "1", frequency: "1-0-1", timing: "After food", durationDays: 5 },
    { drug: "Pantoprazole", strength: "40 mg", form: "Tab", dose: "1", frequency: "1-0-0", timing: "Before breakfast", durationDays: 5 },
  ],
  investigations: [{ name: "X-ray knee AP + lateral, standing" }, { name: "Vitamin D3", note: "fasting" }],
  advice: "Quadriceps strengthening; avoid squatting.",
  followUpOn: "2026-12-01",
};

const consult = () =>
  buildOpConsultBundle({
    ...common,
    encounterId: "enc1",
    date: "2026-11-17T09:30:00.000Z",
    version: "2026-11-17T09:45:00.000Z",
    chiefComplaint: "Knee pain, 6 months",
    regionLabel: "Knee",
    side: "RIGHT",
    findings: [
      { label: "Pain (VAS)", value: "7/10", abnormal: true },
      { label: "McMurray", value: "+ R", abnormal: true },
    ],
    notes: "Medial joint line tenderness.",
    diagnoses,
    prescription,
  });

const byType = (b: Bundle, t: string) => b.entry.map((e) => e.resource).filter((r) => r.resourceType === t) as Resource[];

describe("FHIR R4 document bundles", () => {
  it("builds a valid OPConsultRecord", () => {
    const b = consult();
    expect(validateBundle(b)).toEqual([]);
    const comp = b.entry[0].resource as Resource & { type: { coding: { code: string }[] }; section: { title: string }[] };
    expect(comp.resourceType).toBe("Composition");
    expect(comp.type.coding[0].code).toBe("371530004");
    expect(comp.section.map((s) => s.title)).toEqual([
      "Chief complaints", "Physical examination", "Diagnosis", "Medications", "Investigation advice", "Follow up",
    ]);
    expect(byType(b, "MedicationRequest")).toHaveLength(2);
    expect(byType(b, "ServiceRequest")).toHaveLength(2);
    expect(byType(b, "Appointment")).toHaveLength(1);
  });

  it("codes diagnoses with ICD-10 and keeps classifications as text", () => {
    const conds = byType(consult(), "Condition").filter((c) => (c.code as { coding?: unknown[] }).coding);
    expect(conds.map((c) => (c.code as { coding: { system: string; code: string }[] }).coding[0])).toEqual([
      expect.objectContaining({ system: "http://hl7.org/fhir/sid/icd-10", code: "M17.1" }),
      expect.objectContaining({ system: "http://hl7.org/fhir/sid/icd-10", code: "S82.10" }),
    ]);
    expect(JSON.stringify(conds[1])).toContain("Schatzker II");
  });

  it("links each medication to the primary diagnosis", () => {
    const b = consult();
    const primary = byType(b, "Condition").find((c) => JSON.stringify(c).includes("M17.1"))!;
    for (const m of byType(b, "MedicationRequest")) {
      expect((m.reasonReference as { reference: string }[])[0].reference).toBe(`urn:uuid:${primary.id}`);
    }
  });

  it("is deterministic for the same record version", () => {
    expect(JSON.stringify(consult())).toBe(JSON.stringify(consult()));
    expect(stableUuid("x")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("carries identity but no contact details", () => {
    const p = byType(consult(), "Patient")[0];
    const json = JSON.stringify(p);
    expect(json).toContain("91-1234-5678-9012");
    expect(json).toContain("RFO-000123");
    expect(p.telecom).toBeUndefined();
    expect(p.address).toBeUndefined();
  });

  it("builds a valid PrescriptionRecord", () => {
    const b = buildPrescriptionBundle({ ...common, encounterId: "enc1", date: "2026-11-17T09:30:00.000Z", version: "v1", diagnoses, prescription });
    expect(validateBundle(b)).toEqual([]);
    expect((b.entry[0].resource.type as { coding: { code: string }[] }).coding[0].code).toBe("440545006");
  });

  it("builds a valid op note with implants as Devices", () => {
    const b = buildOpNoteBundle({
      ...common,
      caseId: "case1", opNoteId: "op1", date: "2026-11-10", version: "v1",
      procedureName: "Total knee replacement", side: "RIGHT", hospital: "Sunrise Multispeciality Hospital", indication: "End-stage OA",
      fields: [{ label: "Approach", value: "Medial parapatellar" }],
      findings: "Tricompartmental OA", steps: "Standard TKR", complications: null, postOpPlan: "Walker mobilisation day 1",
      implants: [
        { id: "im1", component: "Femoral", brand: "Zimmer", model: "NexGen CR", size: "E", lotNumber: "LOT123", serialNumber: null },
        { id: "im2", component: "Tibial tray", brand: "Zimmer", model: "NexGen", size: "4", lotNumber: "LOT456", serialNumber: "SN9" },
      ],
    });
    expect(validateBundle(b)).toEqual([]);
    const devices = byType(b, "Device");
    expect(devices.map((d) => d.lotNumber)).toEqual(["LOT123", "LOT456"]);
    const proc = byType(b, "Procedure")[0] as Resource & { focalDevice: unknown[] };
    expect(proc.focalDevice).toHaveLength(2);
  });

  it("omits empty sections", () => {
    const b = buildOpConsultBundle({
      ...common, encounterId: "enc2", date: "2026-11-17T09:30:00.000Z", version: "v1",
      chiefComplaint: null, regionLabel: null, side: null, findings: [], notes: null, diagnoses: [], prescription: null,
    });
    expect(validateBundle(b)).toEqual([]);
    expect((b.entry[0].resource.section as unknown[]).length).toBe(0);
  });
});

describe("validateBundle", () => {
  it("catches unresolved references", () => {
    const b = consult();
    (b.entry[1].resource as Record<string, unknown>).subject = { reference: "urn:uuid:00000000-0000-5000-8000-000000000000" };
    expect(validateBundle(b).some((e) => e.includes("unresolved reference"))).toBe(true);
  });

  it("catches entries missing from the Composition", () => {
    const b = consult();
    const comp = b.entry[0].resource as Resource & { section: { entry: unknown[] }[] };
    comp.section[1].entry = [];
    expect(validateBundle(b).some((e) => e.includes("not listed in any Composition section"))).toBe(true);
  });

  it("catches bad dates and missing required fields", () => {
    const b = consult();
    const med = b.entry.find((e) => e.resource.resourceType === "MedicationRequest")!.resource as Record<string, unknown>;
    med.authoredOn = "17/11/2026";
    delete med.intent;
    const errors = validateBundle(b);
    expect(errors.some((e) => e.includes("authoredOn"))).toBe(true);
    expect(errors.some((e) => e.includes("missing intent"))).toBe(true);
  });
});
