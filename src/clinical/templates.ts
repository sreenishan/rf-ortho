import type { ExamTemplate, Field, Section } from "./types";
import { TEST_ABNORMAL, TEST_OPTIONS, testRows, type SpecialTestId } from "./special-tests";
import type { Region } from "@/generated/prisma/enums";

// ── Shared building blocks ───────────────────────────────────

const DURATION: Field = {
  kind: "chips", id: "duration", label: "Duration",
  options: ["< 1 week", "1–4 weeks", "1–3 months", "3–6 months", "6–12 months", "> 1 year"],
};
const ONSET: Field = {
  kind: "chips", id: "onset", label: "Onset",
  options: ["Insidious", "After injury", "After fall", "Sports", "RTA", "Post-op"],
};
const VAS: Field = {
  kind: "scale", id: "vas", label: "Pain (VAS)", min: 0, max: 10, lowLabel: "No pain", highLabel: "Worst",
};
const NV_OPTIONS = ["Intact", "Reduced", "Absent"];

const nvLower: Field = {
  kind: "grid", id: "nv", label: "Neurovascular", sided: true, options: NV_OPTIONS, abnormal: ["Reduced", "Absent"],
  rows: [
    { id: "dpa", label: "Dorsalis pedis" },
    { id: "pta", label: "Posterior tibial" },
    { id: "sensation", label: "Sensation" },
    { id: "ehl", label: "EHL / ankle DF" },
    { id: "crt", label: "Capillary refill" },
  ],
};
const nvUpper: Field = {
  kind: "grid", id: "nv", label: "Neurovascular", sided: true, options: NV_OPTIONS, abnormal: ["Reduced", "Absent"],
  rows: [
    { id: "radial", label: "Radial pulse" },
    { id: "median", label: "Median nerve" },
    { id: "ulnar", label: "Ulnar nerve" },
    { id: "radial_n", label: "Radial nerve" },
    { id: "axillary", label: "Axillary (regimental badge)" },
    { id: "crt", label: "Capillary refill" },
  ],
};

const tests = (ids: SpecialTestId[]): Field => ({
  kind: "grid", id: "tests", label: "Special tests", sided: true,
  rows: testRows(ids), options: TEST_OPTIONS, abnormal: TEST_ABNORMAL,
});

const history = (extra: Field[] = []): Section => ({
  id: "history", title: "History", fields: [DURATION, ONSET, ...extra, VAS],
});

// ── Templates ────────────────────────────────────────────────

const knee: ExamTemplate = {
  id: "knee", version: 1, region: "KNEE", title: "Knee",
  complaints: ["Knee pain", "Swelling", "Locking", "Giving way", "Stiffness", "Difficulty climbing stairs", "Clicking"],
  sections: [
    history([
      { kind: "chips", id: "aggravating", label: "Worse with", multi: true,
        options: ["Stairs", "Squatting", "Cross-legged sitting", "Walking", "Rising from chair", "Twisting", "Night pain"] },
      { kind: "chips", id: "walking", label: "Walking distance", options: ["Unlimited", "> 1 km", "500 m", "100 m", "Indoors only", "Bed-bound"] },
    ]),
    { id: "inspection", title: "Inspection & palpation", fields: [
      { kind: "chips", id: "inspection", label: "Inspection", multi: true,
        options: ["Normal", "Varus", "Valgus", "Effusion", "Quadriceps wasting", "FFD", "Scar", "Antalgic gait"] },
      { kind: "chips", id: "tenderness", label: "Tenderness", multi: true,
        options: ["Medial joint line", "Lateral joint line", "Patellar facets", "Pes anserine", "Tibial tuberosity", "MCL", "LCL", "None"] },
      { kind: "chips", id: "crepitus", label: "Crepitus", options: ["None", "Patellofemoral", "Tibiofemoral", "Both"] },
    ]},
    { id: "rom", title: "Range of motion", fields: [
      { kind: "rom", id: "rom", label: "ROM (°)", movements: [
        { id: "flexion", label: "Flexion", normal: 135 },
        { id: "ext_lag", label: "Extension lag / FFD", normal: 0 },
      ]},
    ]},
    { id: "tests", title: "Special tests", fields: [
      tests(["lachman", "ant_drawer", "post_drawer", "pivot_shift", "mcmurray", "thessaly", "valgus_30", "varus_30", "patellar_apprehension", "clarke", "patellar_tap"]),
    ]},
    { id: "nv", title: "Neurovascular", fields: [nvLower] },
  ],
  commonDiagnoses: ["M17.1", "M17.0", "S83.2", "S83.5", "M23.2", "M22.4", "M76.5", "M70.4", "M17.3", "S82.1", "S82.0"],
  investigations: ["X-ray knee AP + lateral (standing)", "X-ray knee skyline view", "MRI knee", "CBC", "ESR / CRP", "Vitamin D3", "Uric acid", "RA factor"],
  classifications: ["SCHATZKER", "AO_OTA"],
};

const hip: ExamTemplate = {
  id: "hip", version: 1, region: "HIP", title: "Hip",
  complaints: ["Hip pain", "Groin pain", "Limp", "Stiffness", "Difficulty sitting cross-legged", "Thigh pain"],
  sections: [
    history([
      { kind: "chips", id: "risk", label: "Risk factors", multi: true,
        options: ["Steroid use", "Alcohol", "Sickle cell", "Previous trauma", "None"] },
      { kind: "chips", id: "walking", label: "Walking distance", options: ["Unlimited", "> 1 km", "500 m", "100 m", "Indoors only", "Bed-bound"] },
    ]),
    { id: "inspection", title: "Inspection & palpation", fields: [
      { kind: "chips", id: "inspection", label: "Inspection", multi: true,
        options: ["Normal", "Antalgic gait", "Trendelenburg gait", "Shortening", "Flexion deformity", "External rotation", "Wasting", "Scar"] },
      { kind: "chips", id: "tenderness", label: "Tenderness", multi: true,
        options: ["Groin / Scarpa's triangle", "Greater trochanter", "Posterior", "Ischial tuberosity", "None"] },
      { kind: "chips", id: "lld", label: "Limb length discrepancy", options: ["None", "< 1 cm", "1–2 cm", "> 2 cm"] },
    ]},
    { id: "rom", title: "Range of motion", fields: [
      { kind: "rom", id: "rom", label: "ROM (°)", movements: [
        { id: "flexion", label: "Flexion", normal: 120 },
        { id: "extension", label: "Extension", normal: 30 },
        { id: "abduction", label: "Abduction", normal: 45 },
        { id: "adduction", label: "Adduction", normal: 30 },
        { id: "ir", label: "Internal rotation", normal: 40 },
        { id: "er", label: "External rotation", normal: 45 },
      ]},
    ]},
    { id: "tests", title: "Special tests", fields: [tests(["faber", "fadir", "trendelenburg", "thomas", "log_roll", "ober", "stinchfield"])] },
    { id: "nv", title: "Neurovascular", fields: [nvLower] },
  ],
  commonDiagnoses: ["M16.1", "M16.0", "M87.0", "S72.0", "S72.1", "M70.6", "M16.3"],
  investigations: ["X-ray pelvis AP with both hips", "X-ray hip lateral", "MRI both hips", "CBC", "ESR / CRP", "Vitamin D3", "Lipid profile"],
  classifications: ["GARDEN", "AO_OTA"],
};

const shoulder: ExamTemplate = {
  id: "shoulder", version: 1, region: "SHOULDER", title: "Shoulder",
  complaints: ["Shoulder pain", "Stiffness", "Night pain", "Weakness", "Instability", "Clicking", "Unable to lift arm"],
  sections: [
    history([
      { kind: "chips", id: "assoc", label: "Associated", multi: true,
        options: ["Diabetes", "Thyroid disorder", "Previous dislocation", "Overhead sports", "Night pain", "None"] },
    ]),
    { id: "inspection", title: "Inspection & palpation", fields: [
      { kind: "chips", id: "inspection", label: "Inspection", multi: true,
        options: ["Normal", "Wasting – supraspinatus", "Wasting – deltoid", "Squaring", "Swelling", "Winging", "Scar"] },
      { kind: "chips", id: "tenderness", label: "Tenderness", multi: true,
        options: ["Greater tuberosity", "Bicipital groove", "AC joint", "Coracoid", "Posterior joint line", "None"] },
      { kind: "chips", id: "painful_arc", label: "Painful arc", options: ["None", "60–120°", "> 160° (AC)"] },
    ]},
    { id: "rom", title: "Range of motion", fields: [
      { kind: "rom", id: "rom", label: "ROM (°)", movements: [
        { id: "flexion", label: "Forward flexion", normal: 180 },
        { id: "abduction", label: "Abduction", normal: 180 },
        { id: "extension", label: "Extension", normal: 60 },
        { id: "er", label: "External rotation", normal: 90 },
        { id: "ir", label: "Internal rotation", normal: 70 },
      ]},
    ]},
    { id: "tests", title: "Special tests", fields: [tests(["neer", "hawkins", "empty_can", "drop_arm", "er_lag", "lift_off", "belly_press", "speed", "yergason", "obrien", "apprehension", "relocation", "cross_body"])] },
    { id: "nv", title: "Neurovascular", fields: [nvUpper] },
  ],
  commonDiagnoses: ["M75.0", "M75.1", "M75.4", "M75.3", "M75.2", "M19.0", "S43.0", "M24.4", "S42.2", "S42.0"],
  investigations: ["X-ray shoulder AP + axillary", "X-ray shoulder outlet view", "MRI shoulder", "USG shoulder", "FBS / HbA1c", "TSH"],
  classifications: ["NEER", "AO_OTA"],
};

const MRC = ["0", "1", "2", "3", "4", "5"];
const spine: ExamTemplate = {
  id: "spine", version: 1, region: "SPINE", title: "Spine",
  complaints: ["Low back pain", "Neck pain", "Radiating leg pain", "Radiating arm pain", "Numbness / tingling", "Weakness", "Claudication"],
  sections: [
    history([
      { kind: "chips", id: "level", label: "Level", options: ["Cervical", "Thoracic", "Lumbar", "Lumbosacral"] },
      { kind: "chips", id: "radiation", label: "Radiation", options: ["None", "Buttock", "Above knee", "Below knee", "Arm", "Hand"] },
      { kind: "chips", id: "red_flags", label: "Red flags", multi: true,
        options: ["None", "Bladder / bowel", "Saddle anaesthesia", "Weight loss", "Fever", "Night pain", "Trauma", "Malignancy h/o", "Progressive weakness"] },
      { kind: "chips", id: "claudication", label: "Claudication distance", options: ["None", "> 500 m", "100–500 m", "< 100 m"] },
    ]),
    { id: "inspection", title: "Inspection & palpation", fields: [
      { kind: "chips", id: "inspection", label: "Inspection", multi: true,
        options: ["Normal", "Loss of lordosis", "Scoliosis", "Kyphosis", "Step-off", "Paraspinal spasm", "Listing"] },
      { kind: "chips", id: "tenderness", label: "Tenderness", multi: true,
        options: ["Midline", "Paraspinal", "SI joint", "Facet", "None"] },
    ]},
    { id: "rom", title: "Range of motion", fields: [
      { kind: "rom", id: "rom", label: "ROM (°)", movements: [
        { id: "flexion", label: "Flexion", normal: 60 },
        { id: "extension", label: "Extension", normal: 25 },
        { id: "lat_flex", label: "Lateral flexion", normal: 25 },
        { id: "rotation", label: "Rotation", normal: 30 },
      ]},
    ]},
    { id: "tests", title: "Special tests", fields: [tests(["slr", "crossed_slr", "fnst", "slump", "spurling", "gaenslen"])] },
    { id: "neuro", title: "Neurology", fields: [
      { kind: "grid", id: "power", label: "Power (MRC)", sided: true, options: MRC, abnormal: ["0", "1", "2", "3", "4"], rows: [
        { id: "l2", label: "L2 hip flexion" },
        { id: "l3", label: "L3 knee extension" },
        { id: "l4", label: "L4 ankle DF" },
        { id: "l5", label: "L5 EHL" },
        { id: "s1", label: "S1 ankle PF" },
        { id: "c5", label: "C5 shoulder abd" },
        { id: "c6", label: "C6 wrist ext" },
        { id: "c7", label: "C7 elbow ext" },
        { id: "c8", label: "C8 finger flex" },
      ]},
      { kind: "grid", id: "reflexes", label: "Reflexes", sided: true, options: ["Normal", "Brisk", "Diminished", "Absent"],
        abnormal: ["Brisk", "Diminished", "Absent"], rows: [
          { id: "knee", label: "Knee (L4)" },
          { id: "ankle", label: "Ankle (S1)" },
          { id: "biceps", label: "Biceps (C5)" },
          { id: "triceps", label: "Triceps (C7)" },
          { id: "plantar", label: "Plantar (upgoing = abnormal)" },
        ]},
      { kind: "chips", id: "sensory", label: "Sensory deficit", multi: true,
        options: ["None", "L4", "L5", "S1", "C5", "C6", "C7", "C8", "Saddle"] },
    ]},
  ],
  commonDiagnoses: ["M54.5", "M54.4", "M51.1", "M47.8", "M48.0", "M43.1", "M54.2", "M50.1", "M47.2", "S32.0", "M80.0"],
  investigations: ["X-ray LS spine AP + lateral", "X-ray LS spine flexion/extension", "X-ray cervical spine AP + lateral", "MRI LS spine", "MRI cervical spine", "CBC", "ESR / CRP", "Vitamin D3", "DEXA scan"],
  classifications: ["AO_OTA"],
};

const handWrist: ExamTemplate = {
  id: "hand-wrist", version: 1, region: "HAND_WRIST", title: "Hand, wrist & elbow",
  complaints: ["Wrist pain", "Numbness in fingers", "Finger locking", "Swelling / lump", "Elbow pain", "Weak grip", "Thumb pain"],
  sections: [
    history([
      { kind: "chips", id: "dominance", label: "Hand dominance", options: ["Right", "Left", "Ambidextrous"] },
      { kind: "chips", id: "occupation", label: "Occupation load", options: ["Desk / typing", "Manual labour", "Homemaker", "Sports", "Driver"] },
      { kind: "chips", id: "night_symptoms", label: "Night symptoms", options: ["None", "Tingling wakes at night", "Pain at night"] },
    ]),
    { id: "inspection", title: "Inspection & palpation", fields: [
      { kind: "chips", id: "inspection", label: "Inspection", multi: true,
        options: ["Normal", "Thenar wasting", "Swelling", "Deformity", "Ganglion", "Nodule", "Contracture", "Scar"] },
      { kind: "chips", id: "tenderness", label: "Tenderness", multi: true,
        options: ["Radial styloid", "Snuffbox", "DRUJ", "A1 pulley", "Lateral epicondyle", "Medial epicondyle", "None"] },
    ]},
    { id: "rom", title: "Range of motion", fields: [
      { kind: "rom", id: "rom", label: "ROM (°)", movements: [
        { id: "wrist_flex", label: "Wrist flexion", normal: 80 },
        { id: "wrist_ext", label: "Wrist extension", normal: 70 },
        { id: "radial_dev", label: "Radial deviation", normal: 20 },
        { id: "ulnar_dev", label: "Ulnar deviation", normal: 30 },
        { id: "pronation", label: "Pronation", normal: 80 },
        { id: "supination", label: "Supination", normal: 80 },
        { id: "elbow_flex", label: "Elbow flexion", normal: 150 },
      ]},
      { kind: "chips", id: "grip", label: "Grip strength", options: ["Normal", "Mildly reduced", "Markedly reduced"] },
    ]},
    { id: "tests", title: "Special tests", fields: [tests(["phalen", "tinel_carpal", "durkan", "finkelstein", "watson", "froment", "cozen", "mill", "golfer", "allen"])] },
    { id: "nv", title: "Neurovascular", fields: [nvUpper] },
  ],
  commonDiagnoses: ["G56.0", "M65.4", "M65.3", "M67.4", "M77.1", "M77.0", "S52.5", "S62.0", "M72.0"],
  investigations: ["X-ray wrist AP + lateral", "X-ray scaphoid views", "X-ray elbow AP + lateral", "NCV / EMG", "USG wrist", "MRI wrist", "FBS / HbA1c", "TSH"],
  classifications: ["AO_OTA"],
};

const footAnkle: ExamTemplate = {
  id: "foot-ankle", version: 1, region: "FOOT_ANKLE", title: "Foot & ankle",
  complaints: ["Heel pain", "Ankle pain", "Ankle sprain", "Swelling", "Forefoot pain", "Bunion", "Instability"],
  sections: [
    history([
      { kind: "chips", id: "pattern", label: "Pattern", multi: true,
        options: ["First-step pain", "Pain after standing", "Recurrent sprains", "Night pain", "Diabetic"] },
      { kind: "chips", id: "footwear", label: "Footwear", options: ["Flat / chappals", "Sports shoes", "Heels", "Barefoot at home"] },
    ]),
    { id: "inspection", title: "Inspection & palpation", fields: [
      { kind: "chips", id: "inspection", label: "Inspection", multi: true,
        options: ["Normal", "Swelling", "Flat foot", "Cavus", "Hallux valgus", "Callosity", "Ulcer", "Deformity"] },
      { kind: "chips", id: "tenderness", label: "Tenderness", multi: true,
        options: ["Medial calcaneal tubercle", "Achilles insertion", "Achilles mid-portion", "ATFL", "Medial malleolus", "Lateral malleolus", "Base of 5th MT", "Navicular", "None"] },
    ]},
    { id: "rom", title: "Range of motion", fields: [
      { kind: "rom", id: "rom", label: "ROM (°)", movements: [
        { id: "df", label: "Dorsiflexion", normal: 20 },
        { id: "pf", label: "Plantarflexion", normal: 50 },
        { id: "inversion", label: "Inversion", normal: 35 },
        { id: "eversion", label: "Eversion", normal: 15 },
      ]},
    ]},
    { id: "tests", title: "Special tests", fields: [tests(["ankle_drawer", "talar_tilt", "thompson", "squeeze", "kleiger", "windlass", "mulder", "heel_raise"])] },
    { id: "nv", title: "Neurovascular", fields: [nvLower] },
  ],
  commonDiagnoses: ["M72.2", "M77.3", "M76.6", "S93.4", "M20.1", "M21.4", "S82.6", "S82.8", "S92.0", "S92.3"],
  investigations: ["X-ray ankle AP + lateral + mortise", "X-ray foot AP + oblique", "X-ray calcaneum axial + lateral", "MRI ankle", "USG Achilles", "FBS / HbA1c", "Uric acid"],
  classifications: ["WEBER", "AO_OTA"],
};

const trauma: ExamTemplate = {
  id: "trauma", version: 1, region: "TRAUMA", title: "Trauma",
  complaints: ["Fall", "Road traffic accident", "Sports injury", "Assault", "Crush injury", "Twisting injury"],
  sections: [
    { id: "history", title: "Injury", fields: [
      { kind: "chips", id: "mechanism", label: "Mechanism", options: ["Fall at home", "Fall from height", "RTA – 2-wheeler", "RTA – 4-wheeler", "Pedestrian", "Sports", "Assault", "Crush"] },
      { kind: "chips", id: "time_since", label: "Time since injury", options: ["< 6 h", "6–24 h", "1–3 days", "3–7 days", "> 1 week"] },
      { kind: "chips", id: "first_aid", label: "Before arrival", multi: true, options: ["None", "Splint", "Bandage", "Native bonesetter", "Other hospital"] },
      VAS,
    ]},
    { id: "inspection", title: "Local examination", fields: [
      { kind: "chips", id: "wound", label: "Wound", options: ["Closed", "Gustilo I", "Gustilo II", "Gustilo IIIA", "Gustilo IIIB", "Gustilo IIIC"] },
      { kind: "chips", id: "local", label: "Findings", multi: true,
        options: ["Swelling", "Deformity", "Abnormal mobility", "Crepitus", "Bruising", "Blisters", "Tense compartment"] },
      { kind: "chips", id: "skin", label: "Skin condition", options: ["Healthy", "Abrasion", "Fracture blisters", "Degloving", "Compromised"] },
      { kind: "chips", id: "compartment", label: "Compartment syndrome signs", multi: true,
        options: ["None", "Pain on passive stretch", "Pain out of proportion", "Tense swelling", "Paraesthesia"] },
    ]},
    { id: "nv", title: "Neurovascular (distal)", fields: [{
      kind: "grid", id: "nv", label: "Neurovascular", sided: true, options: NV_OPTIONS, abnormal: ["Reduced", "Absent"],
      rows: [
        { id: "pulse", label: "Distal pulse" },
        { id: "sensation", label: "Sensation" },
        { id: "motor", label: "Motor" },
        { id: "crt", label: "Capillary refill" },
      ],
    }]},
    { id: "assoc", title: "Associated injuries", fields: [
      { kind: "chips", id: "associated", label: "Associated", multi: true,
        options: ["None", "Head injury", "Chest", "Abdomen", "Spine", "Other fracture", "Vascular"] },
      { kind: "chips", id: "plan", label: "Immediate plan", multi: true,
        options: ["Above-knee slab", "Below-knee slab", "Above-elbow slab", "Below-elbow slab", "Arm sling", "Skin traction", "Admit", "Refer"] },
    ]},
  ],
  commonDiagnoses: ["S72.0", "S72.1", "S72.3", "S82.2", "S82.1", "S52.5", "S42.2", "S42.0", "S42.3", "S82.6", "S82.8", "S32.4", "S62.6", "S92.3"],
  investigations: ["X-ray of affected part AP + lateral", "X-ray joint above and below", "CT scan", "CBC", "Blood group", "RBS", "Serum creatinine", "ECG", "Coagulation profile"],
  classifications: ["AO_OTA", "SCHATZKER", "GARDEN", "NEER", "WEBER"],
};

export const TEMPLATES: Record<string, ExamTemplate> = {
  knee, hip, shoulder, spine, "hand-wrist": handWrist, "foot-ankle": footAnkle, trauma,
};

export const TEMPLATE_BY_REGION: Record<Region, ExamTemplate> = {
  KNEE: knee, HIP: hip, SHOULDER: shoulder, SPINE: spine, HAND_WRIST: handWrist, FOOT_ANKLE: footAnkle, TRAUMA: trauma,
};

export const REGION_LABEL: Record<Region, string> = {
  KNEE: "Knee", HIP: "Hip", SHOULDER: "Shoulder", SPINE: "Spine",
  HAND_WRIST: "Hand / wrist", FOOT_ANKLE: "Foot / ankle", TRAUMA: "Trauma",
};

export const REGIONS: Region[] = ["KNEE", "HIP", "SHOULDER", "SPINE", "HAND_WRIST", "FOOT_ANKLE", "TRAUMA"];

export function getTemplate(id: string): ExamTemplate {
  const t = TEMPLATES[id];
  if (!t) throw new Error(`Unknown template ${id}`);
  return t;
}
