import type { RxItem } from "./types";

/** Common orthopaedic OPD drugs (generic names, Indian strengths). */
export type Drug = { name: string; strength?: string; form: string; defaultDose: string; defaultFrequency: string; defaultTiming: string; defaultDays: number };

export const DRUGS: Drug[] = [
  { name: "Paracetamol", strength: "650 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-1-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Aceclofenac + Paracetamol", strength: "100/325 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Aceclofenac + Paracetamol + Serratiopeptidase", strength: "100/325/15 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Etoricoxib", strength: "90 mg", form: "Tab", defaultDose: "1", defaultFrequency: "0-0-1", defaultTiming: "After food", defaultDays: 7 },
  { name: "Etoricoxib", strength: "60 mg", form: "Tab", defaultDose: "1", defaultFrequency: "0-0-1", defaultTiming: "After food", defaultDays: 7 },
  { name: "Diclofenac sodium", strength: "50 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Diclofenac diethylamine gel", strength: "1.16%", form: "Gel", defaultDose: "Apply", defaultFrequency: "1-1-1", defaultTiming: "Local", defaultDays: 14 },
  { name: "Tramadol + Paracetamol", strength: "37.5/325 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Thiocolchicoside", strength: "4 mg", form: "Cap", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Chlorzoxazone + Paracetamol", strength: "250/325 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Tizanidine", strength: "2 mg", form: "Tab", defaultDose: "1", defaultFrequency: "0-0-1", defaultTiming: "After food", defaultDays: 7 },
  { name: "Pregabalin + Methylcobalamin", strength: "75 mg/750 mcg", form: "Cap", defaultDose: "1", defaultFrequency: "0-0-1", defaultTiming: "After food", defaultDays: 14 },
  { name: "Pregabalin", strength: "75 mg", form: "Cap", defaultDose: "1", defaultFrequency: "0-0-1", defaultTiming: "After food", defaultDays: 14 },
  { name: "Gabapentin", strength: "300 mg", form: "Cap", defaultDose: "1", defaultFrequency: "0-0-1", defaultTiming: "After food", defaultDays: 14 },
  { name: "Duloxetine", strength: "30 mg", form: "Cap", defaultDose: "1", defaultFrequency: "0-0-1", defaultTiming: "After food", defaultDays: 30 },
  { name: "Methylcobalamin", strength: "1500 mcg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-0", defaultTiming: "After food", defaultDays: 30 },
  { name: "Pantoprazole", strength: "40 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-0", defaultTiming: "Before breakfast", defaultDays: 5 },
  { name: "Rabeprazole", strength: "20 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-0", defaultTiming: "Before breakfast", defaultDays: 5 },
  { name: "Calcium carbonate + Vitamin D3", strength: "500 mg/250 IU", form: "Tab", defaultDose: "1", defaultFrequency: "0-1-0", defaultTiming: "After food", defaultDays: 30 },
  { name: "Calcium citrate + Calcitriol", strength: "500 mg/0.25 mcg", form: "Tab", defaultDose: "1", defaultFrequency: "0-1-0", defaultTiming: "After food", defaultDays: 30 },
  { name: "Cholecalciferol", strength: "60,000 IU", form: "Sachet", defaultDose: "1", defaultFrequency: "Once weekly", defaultTiming: "With milk", defaultDays: 56 },
  { name: "Glucosamine + Chondroitin", strength: "750/600 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 60 },
  { name: "Diacerein", strength: "50 mg", form: "Cap", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 60 },
  { name: "Alendronate", strength: "70 mg", form: "Tab", defaultDose: "1", defaultFrequency: "Once weekly", defaultTiming: "Empty stomach, upright 30 min", defaultDays: 84 },
  { name: "Amoxicillin + Clavulanic acid", strength: "625 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Cefuroxime axetil", strength: "500 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-1", defaultTiming: "After food", defaultDays: 5 },
  { name: "Rivaroxaban", strength: "10 mg", form: "Tab", defaultDose: "1", defaultFrequency: "1-0-0", defaultTiming: "After food", defaultDays: 14 },
  { name: "Aspirin", strength: "150 mg", form: "Tab", defaultDose: "1", defaultFrequency: "0-1-0", defaultTiming: "After food", defaultDays: 28 },
  { name: "Ondansetron", strength: "4 mg", form: "Tab", defaultDose: "1", defaultFrequency: "SOS", defaultTiming: "Before food", defaultDays: 3 },
];

export const FREQUENCIES = ["1-0-0", "0-1-0", "0-0-1", "1-0-1", "1-1-1", "1-1-1-1", "SOS", "Once weekly", "Alternate days"];
export const TIMINGS = ["After food", "Before food", "Before breakfast", "With milk", "Empty stomach, upright 30 min", "Local"];
export const DURATIONS = [3, 5, 7, 10, 14, 21, 30, 60, 90];

export function drugToItem(d: Drug): RxItem {
  return {
    drug: d.name, strength: d.strength, form: d.form, dose: d.defaultDose,
    frequency: d.defaultFrequency, timing: d.defaultTiming, durationDays: d.defaultDays,
  };
}

const find = (name: string, strength?: string) => {
  const d = DRUGS.find((x) => x.name === name && (!strength || x.strength === strength));
  if (!d) throw new Error(`Drug not in list: ${name} ${strength ?? ""}`);
  return drugToItem(d);
};

/** Starter favourite sets seeded for every doctor (editable in Settings). */
export const STARTER_DRUG_SETS: { name: string; region?: string; items: RxItem[]; investigations: string[]; advice: string }[] = [
  {
    name: "OA knee flare", region: "KNEE",
    items: [find("Etoricoxib", "60 mg"), find("Pantoprazole"), find("Diclofenac diethylamine gel"), find("Calcium carbonate + Vitamin D3"), find("Glucosamine + Chondroitin")],
    investigations: ["X-ray knee AP + lateral (standing)", "Vitamin D3"],
    advice: "Quadriceps strengthening (SLR, VMO) 3×15 daily. Avoid squatting and cross-legged sitting. Weight reduction. Hot fomentation.",
  },
  {
    name: "Acute low back pain", region: "SPINE",
    items: [find("Aceclofenac + Paracetamol"), find("Thiocolchicoside"), find("Pantoprazole")],
    investigations: ["X-ray LS spine AP + lateral"],
    advice: "Stay active; avoid bed rest. Avoid forward bending and lifting weights. Firm mattress. Back extension exercises after pain settles.",
  },
  {
    name: "Sciatica / radiculopathy", region: "SPINE",
    items: [find("Etoricoxib", "90 mg"), find("Pregabalin + Methylcobalamin"), find("Pantoprazole")],
    investigations: ["MRI LS spine", "Vitamin D3"],
    advice: "Avoid forward bending and lifting. Report immediately if bladder/bowel symptoms or leg weakness.",
  },
  {
    name: "Frozen shoulder", region: "SHOULDER",
    items: [find("Etoricoxib", "60 mg"), find("Pantoprazole")],
    investigations: ["FBS / HbA1c", "TSH"],
    advice: "Pendulum, wall-climbing and stick exercises 4–5 times daily. Hot fomentation before exercise.",
  },
  {
    name: "Plantar fasciitis", region: "FOOT_ANKLE",
    items: [find("Aceclofenac + Paracetamol"), find("Pantoprazole"), find("Diclofenac diethylamine gel")],
    investigations: [],
    advice: "Soft MCR footwear / silicone heel cup. Calf and plantar fascia stretching. Roll foot on a cold bottle. Avoid barefoot walking.",
  },
  {
    name: "Fracture – conservative", region: "TRAUMA",
    items: [find("Aceclofenac + Paracetamol + Serratiopeptidase"), find("Pantoprazole"), find("Calcium citrate + Calcitriol")],
    investigations: ["X-ray of affected part AP + lateral"],
    advice: "Limb elevation. Finger/toe movements hourly. Keep slab dry. Return immediately if swelling, numbness, colour change or severe pain.",
  },
  {
    name: "Post-op TKR / THR discharge", region: "KNEE",
    items: [find("Tramadol + Paracetamol"), find("Paracetamol"), find("Pantoprazole"), find("Rivaroxaban"), find("Calcium carbonate + Vitamin D3")],
    investigations: [],
    advice: "Walker-assisted walking. Ankle pumps, quadriceps sets and knee bending as taught. Keep dressing dry. Suture removal on day 14.",
  },
  {
    name: "Carpal tunnel / neuropathic", region: "HAND_WRIST",
    items: [find("Pregabalin + Methylcobalamin"), find("Methylcobalamin")],
    investigations: ["NCV / EMG", "FBS / HbA1c", "TSH"],
    advice: "Night wrist splint in neutral. Avoid repetitive wrist flexion.",
  },
];
