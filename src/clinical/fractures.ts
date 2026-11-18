import type { FractureSystemId } from "./types";

export type FractureClass = { code: string; label: string; hint: string; severity: 0 | 1 | 2 | 3 };

export type FractureSystem = {
  id: FractureSystemId;
  name: string;
  appliesTo: string;
  classes?: FractureClass[];
};

export const FRACTURE_SYSTEMS: Record<Exclude<FractureSystemId, "AO_OTA">, FractureSystem> = {
  SCHATZKER: {
    id: "SCHATZKER", name: "Schatzker", appliesTo: "Tibial plateau",
    classes: [
      { code: "I", label: "Lateral split", hint: "Wedge fracture of lateral plateau, no depression. Younger, good bone.", severity: 0 },
      { code: "II", label: "Lateral split-depression", hint: "Lateral split with articular depression. Most common.", severity: 1 },
      { code: "III", label: "Lateral pure depression", hint: "Central depression, intact rim. Osteoporotic bone.", severity: 1 },
      { code: "IV", label: "Medial plateau", hint: "High energy; watch for knee dislocation and popliteal artery injury.", severity: 2 },
      { code: "V", label: "Bicondylar", hint: "Both plateaux, metaphysis intact from diaphysis.", severity: 2 },
      { code: "VI", label: "Metaphyseal–diaphyseal dissociation", hint: "Plateau separated from shaft. Watch compartments.", severity: 3 },
    ],
  },
  GARDEN: {
    id: "GARDEN", name: "Garden", appliesTo: "Femoral neck",
    classes: [
      { code: "I", label: "Incomplete / valgus impacted", hint: "Stable. Usually fixation (CC screws).", severity: 0 },
      { code: "II", label: "Complete, undisplaced", hint: "Stable. Fixation in young; consider in elderly.", severity: 1 },
      { code: "III", label: "Complete, partially displaced", hint: "Unstable. Trabeculae misaligned. Hemi/THR in elderly.", severity: 2 },
      { code: "IV", label: "Complete, fully displaced", hint: "Unstable. High AVN risk. Arthroplasty in elderly.", severity: 3 },
    ],
  },
  NEER: {
    id: "NEER", name: "Neer", appliesTo: "Proximal humerus",
    classes: [
      { code: "1-part", label: "One-part", hint: "No segment displaced > 1 cm or angulated > 45°. Sling.", severity: 0 },
      { code: "2-part", label: "Two-part", hint: "One segment displaced (surgical neck most common).", severity: 1 },
      { code: "3-part", label: "Three-part", hint: "Two segments displaced; tuberosity + head/shaft.", severity: 2 },
      { code: "4-part", label: "Four-part", hint: "All four segments displaced. High AVN risk.", severity: 3 },
      { code: "FD", label: "Fracture-dislocation", hint: "Head dislocated with fracture.", severity: 3 },
    ],
  },
  WEBER: {
    id: "WEBER", name: "Danis–Weber", appliesTo: "Lateral malleolus",
    classes: [
      { code: "A", label: "Infra-syndesmotic", hint: "Below the joint line. Syndesmosis intact. Usually stable.", severity: 0 },
      { code: "B", label: "Trans-syndesmotic", hint: "At the level of syndesmosis. Check medial side and stress view.", severity: 1 },
      { code: "C", label: "Supra-syndesmotic", hint: "Above syndesmosis — syndesmotic injury. Usually unstable.", severity: 2 },
    ],
  },
};

/** AO/OTA: bone + segment → type (A/B/C) → group (1–3). Code e.g. "31-A2". */
export const AO_SEGMENTS: { code: string; label: string; types: Record<"A" | "B" | "C", string> }[] = [
  { code: "11", label: "Humerus, proximal", types: { A: "Extra-articular unifocal", B: "Extra-articular bifocal", C: "Articular / anatomical neck" } },
  { code: "12", label: "Humerus, shaft", types: { A: "Simple", B: "Wedge", C: "Multifragmentary" } },
  { code: "13", label: "Humerus, distal", types: { A: "Extra-articular", B: "Partial articular", C: "Complete articular" } },
  { code: "21", label: "Radius/ulna, proximal", types: { A: "Extra-articular", B: "Partial articular", C: "Complete articular" } },
  { code: "22", label: "Radius/ulna, shaft", types: { A: "Simple", B: "Wedge", C: "Multifragmentary" } },
  { code: "23", label: "Radius/ulna, distal", types: { A: "Extra-articular", B: "Partial articular", C: "Complete articular" } },
  { code: "31", label: "Femur, proximal", types: { A: "Trochanteric", B: "Neck", C: "Head" } },
  { code: "32", label: "Femur, shaft", types: { A: "Simple", B: "Wedge", C: "Multifragmentary" } },
  { code: "33", label: "Femur, distal", types: { A: "Extra-articular", B: "Partial articular", C: "Complete articular" } },
  { code: "41", label: "Tibia, proximal", types: { A: "Extra-articular", B: "Partial articular", C: "Complete articular" } },
  { code: "42", label: "Tibia, shaft", types: { A: "Simple", B: "Wedge", C: "Multifragmentary" } },
  { code: "43", label: "Tibia, distal (pilon)", types: { A: "Extra-articular", B: "Partial articular", C: "Complete articular" } },
  { code: "44", label: "Malleolar", types: { A: "Infra-syndesmotic", B: "Trans-syndesmotic", C: "Supra-syndesmotic" } },
];

export const SYSTEM_LABEL: Record<FractureSystemId, string> = {
  AO_OTA: "AO/OTA", SCHATZKER: "Schatzker", GARDEN: "Garden", NEER: "Neer", WEBER: "Weber",
};

export function formatClassification(system: string | null | undefined, code: string | null | undefined) {
  if (!system || !code) return null;
  return `${SYSTEM_LABEL[system as FractureSystemId] ?? system} ${code}`;
}
