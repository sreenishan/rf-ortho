import type { FollowUpKind, Region, SurgeryStatus } from "@/generated/prisma/enums";

export type ChecklistGroup = "investigations" | "fitness" | "consent" | "insurance";
export type ChecklistStatus = "PENDING" | "DONE" | "NA";
export type ChecklistItem = {
  key: string;
  group: ChecklistGroup;
  label: string;
  status: ChecklistStatus;
  note?: string;
  fileKey?: string;
  updatedAt?: string;
  updatedBy?: string;
};

export type Procedure = {
  code: string;
  name: string;
  region: Region;
  opNoteTemplate: string;
  /** Extra investigations for this procedure, on top of the common pre-op set */
  extraInvestigations: string[];
  implantComponents: string[];
};

export const PROCEDURES: Procedure[] = [
  { code: "TKR", name: "Total knee replacement", region: "KNEE", opNoteTemplate: "tkr",
    extraInvestigations: ["X-ray knee standing AP + lateral", "Scanogram / long-leg film"],
    implantComponents: ["Femoral component", "Tibial tray", "Tibial insert", "Patellar button", "Bone cement"] },
  { code: "THR", name: "Total hip replacement", region: "HIP", opNoteTemplate: "thr",
    extraInvestigations: ["X-ray pelvis AP with both hips", "Templating"],
    implantComponents: ["Acetabular cup", "Liner", "Femoral stem", "Femoral head", "Screws"] },
  { code: "ACL_RECON", name: "ACL reconstruction", region: "KNEE", opNoteTemplate: "acl",
    extraInvestigations: ["MRI knee"],
    implantComponents: ["Femoral fixation (button)", "Tibial interference screw", "Sheath"] },
  { code: "ARTHROSCOPY", name: "Arthroscopy", region: "KNEE", opNoteTemplate: "arthroscopy",
    extraInvestigations: ["MRI of joint"],
    implantComponents: ["Suture anchor", "Meniscal repair device"] },
  { code: "ORIF_PLATE", name: "ORIF – plate fixation", region: "TRAUMA", opNoteTemplate: "orif_plate",
    extraInvestigations: ["X-ray of fracture AP + lateral", "CT scan (if articular)"],
    implantComponents: ["Plate", "Locking screws", "Cortical screws"] },
  { code: "ORIF_NAIL", name: "Intramedullary nailing", region: "TRAUMA", opNoteTemplate: "orif_nail",
    extraInvestigations: ["X-ray full length of bone"],
    implantComponents: ["Nail", "Proximal locking screws", "Distal locking screws", "End cap"] },
  { code: "SPINE_FIXATION", name: "Spine fixation (pedicle screw)", region: "SPINE", opNoteTemplate: "spine_fixation",
    extraInvestigations: ["MRI spine", "X-ray flexion/extension"],
    implantComponents: ["Pedicle screws", "Rods", "Cage", "Set screws"] },
];

export const PROCEDURE_BY_CODE = Object.fromEntries(PROCEDURES.map((p) => [p.code, p])) as Record<string, Procedure>;

const COMMON_INVESTIGATIONS = ["CBC", "Blood group", "RBS / HbA1c", "Serum creatinine", "Serum electrolytes", "PT / INR", "HIV / HBsAg / HCV", "Urine routine", "ECG", "Chest X-ray"];

/** Default pre-op checklist for a procedure. */
export function defaultChecklist(procedureCode: string): ChecklistItem[] {
  const p = PROCEDURE_BY_CODE[procedureCode];
  const inv = [...COMMON_INVESTIGATIONS, ...(p?.extraInvestigations ?? [])];
  return [
    ...inv.map((label, i) => ({ key: `inv_${i}`, group: "investigations" as const, label, status: "PENDING" as const })),
    { key: "fit_physician", group: "fitness", label: "Physician fitness", status: "PENDING" },
    { key: "fit_anaesthesia", group: "fitness", label: "Anaesthesia fitness (PAC)", status: "PENDING" },
    { key: "fit_cardiac", group: "fitness", label: "Cardiology clearance (if indicated)", status: "PENDING" },
    { key: "consent_procedure", group: "consent", label: "Procedure-specific consent signed", status: "PENDING" },
    { key: "consent_anaesthesia", group: "consent", label: "Anaesthesia consent (at hospital)", status: "PENDING" },
    { key: "consent_blood", group: "consent", label: "Blood transfusion consent", status: "PENDING" },
    { key: "ins_policy", group: "insurance", label: "Insurance card / policy copy", status: "PENDING" },
    { key: "ins_id", group: "insurance", label: "Aadhaar / photo ID copy", status: "PENDING" },
    { key: "ins_preauth", group: "insurance", label: "Pre-authorisation submitted by hospital", status: "PENDING" },
    { key: "ins_estimate", group: "insurance", label: "Cost estimate shared with patient", status: "PENDING" },
  ];
}

export const CHECKLIST_GROUP_LABEL: Record<ChecklistGroup, string> = {
  investigations: "Investigations",
  fitness: "Fitness",
  consent: "Consent",
  insurance: "Insurance documents",
};

export function checklistProgress(items: ChecklistItem[]) {
  const relevant = items.filter((i) => i.status !== "NA");
  const done = relevant.filter((i) => i.status === "DONE").length;
  return { done, total: relevant.length, pct: relevant.length ? Math.round((done / relevant.length) * 100) : 0 };
}

/** Automatic follow-up schedule after surgery (days after surgery date). */
export const FOLLOW_UP_SCHEDULE: { kind: FollowUpKind; days: number; label: string }[] = [
  { kind: "SUTURE_REMOVAL", days: 14, label: "Suture removal" },
  { kind: "WEEK_6", days: 42, label: "6 weeks" },
  { kind: "MONTH_3", days: 91, label: "3 months" },
  { kind: "MONTH_6", days: 182, label: "6 months" },
  { kind: "YEAR_1", days: 365, label: "1 year" },
];

export const FOLLOW_UP_LABEL = Object.fromEntries(FOLLOW_UP_SCHEDULE.map((f) => [f.kind, f.label])) as Record<FollowUpKind, string>;

/** Board columns (CLOSED and CANCELLED are filtered views, not columns). */
export const BOARD_COLUMNS: { status: SurgeryStatus; label: string }[] = [
  { status: "ADVISED", label: "Advised" },
  { status: "PRE_OP", label: "Pre-op" },
  { status: "SCHEDULED", label: "Scheduled" },
  { status: "DONE", label: "Done" },
  { status: "FOLLOW_UP", label: "Follow-up" },
];

export const SURGERY_STATUS_LABEL: Record<SurgeryStatus, string> = {
  ADVISED: "Advised", PRE_OP: "Pre-op", SCHEDULED: "Scheduled", DONE: "Done",
  FOLLOW_UP: "Follow-up", CLOSED: "Closed", CANCELLED: "Cancelled",
};

export const HOSPITALS = ["Sunrise Multispeciality Hospital", "City Care Nursing Home", "Greenfield General Hospital", "Lotus Ortho & Trauma Centre"];
