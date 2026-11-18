import type { Field } from "./types";

/**
 * Op-note templates. Tap-to-fill fields (reusing exam field kinds) + pre-written steps the surgeon edits.
 * Stored on OpNote as { templateId, templateVersion, answers, steps, findings, complications, postOpPlan }.
 */
export type OpNoteTemplate = { id: string; version: number; title: string; fields: Field[]; steps: string; postOp: string[] };

const ANAESTHESIA: Field = {
  kind: "chips", id: "anaesthesia", label: "Anaesthesia",
  options: ["Spinal", "Spinal + epidural", "General", "Regional block", "GA + block"],
};
const TOURNIQUET: Field = {
  kind: "chips", id: "tourniquet", label: "Tourniquet",
  options: ["Not used", "< 60 min", "60–90 min", "90–120 min", "> 120 min"],
};
const BLOOD: Field = { kind: "chips", id: "bloodLoss", label: "Blood loss", options: ["< 100 ml", "100–300 ml", "300–500 ml", "> 500 ml"] };
const DRAIN: Field = { kind: "chips", id: "drain", label: "Drain", options: ["None", "Suction drain", "Corrugated drain"] };
const CLOSURE: Field = {
  kind: "chips", id: "closure", label: "Closure",
  options: ["Layers + staples", "Layers + subcuticular", "Layers + interrupted sutures", "Steri-strips"],
};
const COMPLICATIONS: Field = {
  kind: "chips", id: "complications", label: "Intra-op complications", multi: true,
  options: ["Nil", "Excess bleeding", "Fracture", "Nerve injury", "Vascular injury", "Dural tear", "Implant change"],
};
const ANTIBIOTIC: Field = { kind: "chips", id: "antibiotic", label: "Antibiotic prophylaxis", options: ["Cefuroxime 1.5 g", "Cefazolin 2 g", "Vancomycin (allergy)"] };

const common = (specific: Field[]): Field[] => [ANAESTHESIA, ANTIBIOTIC, ...specific, TOURNIQUET, BLOOD, DRAIN, CLOSURE, COMPLICATIONS];

export const OP_NOTE_TEMPLATES: Record<string, OpNoteTemplate> = {
  tkr: {
    id: "tkr", version: 1, title: "Total knee replacement",
    fields: common([
      { kind: "chips", id: "position", label: "Position", options: ["Supine, knee flexed", "Supine with leg holder"] },
      { kind: "chips", id: "approach", label: "Approach", options: ["Medial parapatellar", "Subvastus", "Midvastus", "Lateral parapatellar"] },
      { kind: "chips", id: "findings", label: "Findings", multi: true, options: ["Tricompartmental OA", "Grade IV medial", "Grade IV lateral", "Patellofemoral OA", "Osteophytes ++", "ACL deficient", "Fixed flexion deformity"] },
      { kind: "chips", id: "design", label: "Implant design", options: ["Posterior stabilised (PS)", "Cruciate retaining (CR)", "Medial pivot", "Constrained (CCK)"] },
      { kind: "chips", id: "patella", label: "Patella", options: ["Resurfaced", "Not resurfaced, denervated"] },
      { kind: "chips", id: "cement", label: "Fixation", options: ["Cemented", "Uncemented", "Hybrid"] },
      { kind: "chips", id: "balance", label: "Final balance", options: ["Balanced in flexion & extension", "Slight medial laxity", "Release done"] },
    ]),
    steps:
      "Parts painted and draped. Tourniquet inflated. Midline skin incision and arthrotomy as above. Osteophytes removed. Distal femoral cut with IM guide at 5° valgus; proximal tibial cut perpendicular to the mechanical axis with EM guide. Rotation set to the transepicondylar axis. Flexion and extension gaps balanced. Trial components inserted; stability and tracking satisfactory. Bone surfaces lavaged and definitive components cemented. Periarticular infiltration given. Tourniquet released and haemostasis secured. Wound closed in layers.",
    postOp: ["DVT prophylaxis", "Walker mobilisation POD 1", "Quadriceps & ankle pumps", "IV antibiotics 24 h", "Check X-ray", "Suture removal day 14"],
  },
  thr: {
    id: "thr", version: 1, title: "Total hip replacement",
    fields: common([
      { kind: "chips", id: "position", label: "Position", options: ["Lateral decubitus", "Supine"] },
      { kind: "chips", id: "approach", label: "Approach", options: ["Posterior", "Direct lateral (Hardinge)", "Anterolateral", "Direct anterior"] },
      { kind: "chips", id: "findings", label: "Findings", multi: true, options: ["AVN femoral head", "Collapsed head", "Acetabular OA", "Dysplastic acetabulum", "Protrusio"] },
      { kind: "chips", id: "cement", label: "Fixation", options: ["Uncemented", "Cemented", "Hybrid", "Reverse hybrid"] },
      { kind: "chips", id: "bearing", label: "Bearing", options: ["Ceramic-on-poly", "Metal-on-poly", "Ceramic-on-ceramic", "Dual mobility"] },
      { kind: "chips", id: "stability", label: "Stability", options: ["Stable through full ROM", "Posterior capsule repaired"] },
    ]),
    steps:
      "Parts painted and draped in lateral position. Posterior approach; short external rotators and capsule tagged. Femoral neck osteotomy. Acetabulum reamed sequentially and cup impacted at 40° inclination and 15–20° anteversion. Femur broached; trial reduction showed equal leg length and stability through full range. Definitive stem and head inserted. Capsule and rotators repaired. Wound closed in layers.",
    postOp: ["Hip precautions", "DVT prophylaxis", "Walker mobilisation POD 1", "Abduction pillow", "Check X-ray", "Suture removal day 14"],
  },
  acl: {
    id: "acl", version: 1, title: "ACL reconstruction",
    fields: common([
      { kind: "chips", id: "graft", label: "Graft", options: ["Hamstring (ST-G) quadrupled", "BTB", "Peroneus longus", "Quadriceps tendon"] },
      { kind: "chips", id: "graftSize", label: "Graft diameter", options: ["7 mm", "7.5 mm", "8 mm", "8.5 mm", "9 mm"] },
      { kind: "chips", id: "findings", label: "Arthroscopic findings", multi: true, options: ["Complete ACL tear", "Medial meniscus tear", "Lateral meniscus tear", "Chondral lesion", "Ramp lesion"] },
      { kind: "chips", id: "meniscus", label: "Meniscus", options: ["Intact", "Repaired", "Partial meniscectomy", "Left in situ"] },
      { kind: "chips", id: "femoralFix", label: "Femoral fixation", options: ["Adjustable loop button", "Fixed loop button", "Interference screw"] },
      { kind: "chips", id: "tibialFix", label: "Tibial fixation", options: ["Bio-interference screw", "Metal interference screw", "Button"] },
    ]),
    steps:
      "Diagnostic arthroscopy through standard AL and AM portals; findings as above. Graft harvested and prepared. ACL stump debrided preserving footprint. Femoral tunnel drilled through AM portal at the anatomical footprint; tibial tunnel drilled with guide. Graft passed and fixed on femoral side; cycled and tensioned in near extension, fixed on tibial side. No impingement in full extension. Portals closed.",
    postOp: ["Knee brace in extension", "Cryotherapy", "Quadriceps sets & SLR", "Weight bearing as tolerated", "ACL rehab protocol"],
  },
  arthroscopy: {
    id: "arthroscopy", version: 1, title: "Arthroscopy",
    fields: common([
      { kind: "chips", id: "joint", label: "Joint", options: ["Knee", "Shoulder", "Ankle", "Hip", "Wrist"] },
      { kind: "chips", id: "findings", label: "Findings", multi: true, options: ["Meniscal tear", "Loose body", "Synovitis", "Chondral damage", "Rotator cuff tear", "Labral tear", "Impingement"] },
      { kind: "chips", id: "procedure", label: "Procedure done", multi: true, options: ["Partial meniscectomy", "Meniscal repair", "Loose body removal", "Synovectomy", "Chondroplasty", "Cuff repair", "Bankart repair", "Subacromial decompression"] },
    ]),
    steps: "Standard portals. Diagnostic arthroscopy performed; findings as above. Procedure performed as listed. Joint lavaged. Portals closed.",
    postOp: ["Cryotherapy", "Early ROM exercises", "Weight bearing as advised", "Suture removal day 10–14"],
  },
  orif_plate: {
    id: "orif_plate", version: 1, title: "ORIF – plate fixation",
    fields: common([
      { kind: "chips", id: "approach", label: "Approach", options: ["Volar (Henry)", "Dorsal", "Lateral", "Anterolateral", "Posteromedial", "MIPO"] },
      { kind: "chips", id: "reduction", label: "Reduction", options: ["Anatomical", "Near-anatomical", "Acceptable"] },
      { kind: "chips", id: "plate", label: "Construct", options: ["Locking plate", "Compression plate (DCP/LC-DCP)", "Buttress plate", "Lag screw + neutralisation plate"] },
      { kind: "chips", id: "bonegraft", label: "Bone graft", options: ["None", "Autograft", "Allograft / substitute"] },
    ]),
    steps:
      "Parts painted and draped. Approach as above. Fracture exposed, haematoma cleared and fracture reduced under direct vision and fluoroscopy. Provisional K-wire fixation. Plate applied and fixed with screws as recorded in the implant log. Final fluoroscopy confirmed reduction and implant position. Wound closed in layers.",
    postOp: ["Limb elevation", "Splint / sling", "Finger / toe movements", "Check X-ray", "Non-weight bearing as advised"],
  },
  orif_nail: {
    id: "orif_nail", version: 1, title: "Intramedullary nailing",
    fields: common([
      { kind: "chips", id: "bone", label: "Bone", options: ["Tibia", "Femur", "Humerus"] },
      { kind: "chips", id: "entry", label: "Entry", options: ["Infrapatellar", "Suprapatellar", "Piriformis", "Trochanteric", "Antegrade humeral"] },
      { kind: "chips", id: "reaming", label: "Reaming", options: ["Reamed", "Unreamed"] },
      { kind: "chips", id: "reduction", label: "Reduction", options: ["Closed", "Open (mini)", "Poller screw assisted"] },
      { kind: "chips", id: "locking", label: "Locking", options: ["Static", "Dynamic", "Proximal static + distal static"] },
    ]),
    steps:
      "Positioned on traction / radiolucent table. Entry point made under fluoroscopy. Guide wire passed across the fracture after closed reduction. Canal reamed sequentially. Nail of recorded size inserted. Proximal locking with jig, distal locking free-hand under fluoroscopy. End cap applied. Alignment, rotation and length checked. Wounds closed.",
    postOp: ["Weight bearing as tolerated / as advised", "Knee / hip ROM", "DVT prophylaxis", "Check X-ray"],
  },
  spine_fixation: {
    id: "spine_fixation", version: 1, title: "Spine fixation (pedicle screw)",
    fields: common([
      { kind: "chips", id: "levels", label: "Levels", multi: true, options: ["L2–L3", "L3–L4", "L4–L5", "L5–S1", "T12–L1", "Thoracic"] },
      { kind: "chips", id: "technique", label: "Technique", options: ["Open posterior", "MIS / percutaneous", "TLIF", "PLIF", "Posterolateral fusion"] },
      { kind: "chips", id: "decompression", label: "Decompression", options: ["Laminectomy", "Laminotomy", "Discectomy", "Foraminotomy", "None"] },
      { kind: "chips", id: "neuromonitoring", label: "Neuromonitoring", options: ["Not used", "Stable signals", "Signal change – recovered"] },
      { kind: "chips", id: "dura", label: "Dura", options: ["Intact", "Tear repaired"] },
    ]),
    steps:
      "Prone on spinal frame. Level confirmed with fluoroscopy. Midline incision and subperiosteal exposure. Pedicle screws inserted at the levels above and position confirmed. Decompression done as recorded; nerve roots free. Interbody cage inserted with bone graft. Rods contoured and fixed with set screws; compression applied. Final fluoroscopy satisfactory. Wound closed in layers over drain.",
    postOp: ["Log roll", "Mobilise with brace POD 1–2", "Neuro charting", "Drain removal 48 h", "Check X-ray"],
  },
};

export const opNoteTemplateFor = (id: string) => OP_NOTE_TEMPLATES[id] ?? OP_NOTE_TEMPLATES.arthroscopy;
