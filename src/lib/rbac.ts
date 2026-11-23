import type { Role } from "@/generated/prisma/client";

/** Who can do what. Enforced server-side in every action; the UI only hides what you can't use. */
export const can = {
  viewClinical: (r: Role) => r === "DOCTOR" || r === "ASSISTANT",
  editEncounterDraft: (r: Role) => r === "DOCTOR" || r === "ASSISTANT",
  signEncounter: (r: Role) => r === "DOCTOR",
  adviseSurgery: (r: Role) => r === "DOCTOR",
  manageSurgeryCase: (r: Role) => r === "DOCTOR" || r === "ASSISTANT",
  uploadImaging: (r: Role) => r === "DOCTOR" || r === "ASSISTANT",
  registerPatient: () => true,
  manageQueue: () => true,
  manageSettings: (r: Role) => r === "DOCTOR",
};

export const CLINICAL_ROLES: Role[] = ["DOCTOR", "ASSISTANT"];

export const roleLabel: Record<Role, string> = {
  DOCTOR: "Doctor",
  ASSISTANT: "Assistant",
  FRONT_DESK: "Front desk",
};

/** Where each role lands after signing in. Today is role-aware (queue for the front desk, consults for clinicians). */
export const homePath: Record<Role, string> = {
  DOCTOR: "/today",
  ASSISTANT: "/today",
  FRONT_DESK: "/today",
};
