// Choices on the Orthopaedic doctor registration form. Plain data, shared by the form and the server validation.

/** Registration authorities: the National Medical Commission and the state medical councils. */
export const MEDICAL_COUNCILS = [
  "National Medical Commission (NMC)",
  "Andhra Pradesh Medical Council",
  "Arunachal Pradesh Medical Council",
  "Assam Medical Council",
  "Bihar Medical Council",
  "Chhattisgarh Medical Council",
  "Delhi Medical Council",
  "Goa Medical Council",
  "Gujarat Medical Council",
  "Haryana Medical Council",
  "Himachal Pradesh Medical Council",
  "Jammu & Kashmir Medical Council",
  "Jharkhand Medical Council",
  "Karnataka Medical Council",
  "Travancore-Cochin (Kerala) Medical Council",
  "Madhya Pradesh Medical Council",
  "Maharashtra Medical Council",
  "Manipur Medical Council",
  "Meghalaya Medical Council",
  "Mizoram Medical Council",
  "Nagaland Medical Council",
  "Odisha Council of Medical Registration",
  "Punjab Medical Council",
  "Rajasthan Medical Council",
  "Sikkim Medical Council",
  "Tamil Nadu Medical Council",
  "Telangana State Medical Council",
  "Tripura State Medical Council",
  "Uttar Pradesh Medical Council",
  "Uttarakhand Medical Council",
  "West Bengal Medical Council",
] as const;

export const QUALIFICATIONS = ["MBBS", "MS (Orthopaedics)", "DNB (Orthopaedics)", "D.Ortho", "MCh (Orthopaedics)", "Fellowship", "FRCS (Tr & Orth)"] as const;

export const SPECIALIZATIONS = [
  "General Orthopaedics",
  "Joint Replacement (Arthroplasty)",
  "Arthroscopy & Sports Medicine",
  "Spine Surgery",
  "Orthopaedic Trauma",
  "Paediatric Orthopaedics",
  "Hand & Upper Limb",
  "Foot & Ankle",
  "Orthopaedic Oncology",
] as const;

/** Usernames that could be mistaken for staff of the platform. */
export const RESERVED_USERNAMES = new Set([
  "admin", "administrator", "root", "support", "help", "system", "staff", "doctor", "rfhealth", "rf-health", "rfortho",
  "rf-ortho", "ortho", "login", "signup", "security", "info", "contact", "billing", "test", "null", "undefined",
]);
