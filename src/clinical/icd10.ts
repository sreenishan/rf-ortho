/**
 * ICD-10 (WHO) orthopaedic subset. Small enough to ship to the client for instant,
 * offline-friendly search. Extend from the full WHO table as pilots ask.
 */
export type Icd = { code: string; label: string; terms?: string };

export const ICD10: Icd[] = [
  // Knee
  { code: "M17.0", label: "Primary gonarthrosis, bilateral", terms: "osteoarthritis knee OA both" },
  { code: "M17.1", label: "Other primary gonarthrosis (unilateral)", terms: "osteoarthritis knee OA" },
  { code: "M17.3", label: "Other post-traumatic gonarthrosis", terms: "osteoarthritis knee injury" },
  { code: "M17.5", label: "Other secondary gonarthrosis", terms: "osteoarthritis knee" },
  { code: "M22.4", label: "Chondromalacia patellae", terms: "anterior knee pain patellofemoral" },
  { code: "M23.2", label: "Derangement of meniscus due to old tear", terms: "meniscus tear chronic" },
  { code: "M23.5", label: "Chronic instability of knee", terms: "acl deficient" },
  { code: "M70.4", label: "Prepatellar bursitis", terms: "housemaid knee" },
  { code: "M76.5", label: "Patellar tendinitis", terms: "jumper's knee" },
  { code: "M71.2", label: "Synovial cyst of popliteal space [Baker]", terms: "baker cyst" },
  { code: "S83.2", label: "Tear of meniscus, current", terms: "meniscal tear acute" },
  { code: "S83.5", label: "Sprain of (anterior)(posterior) cruciate ligament of knee", terms: "acl pcl tear rupture" },
  { code: "S83.4", label: "Sprain of (medial)(lateral) collateral ligament of knee", terms: "mcl lcl" },
  { code: "S82.0", label: "Fracture of patella", terms: "patella fracture" },
  { code: "S82.1", label: "Fracture of upper end of tibia", terms: "tibial plateau schatzker" },
  // Hip
  { code: "M16.0", label: "Primary coxarthrosis, bilateral", terms: "hip osteoarthritis" },
  { code: "M16.1", label: "Other primary coxarthrosis (unilateral)", terms: "hip osteoarthritis" },
  { code: "M16.3", label: "Other dysplastic coxarthrosis", terms: "ddh hip arthritis" },
  { code: "M87.0", label: "Idiopathic aseptic necrosis of bone", terms: "avn avascular necrosis femoral head" },
  { code: "M87.1", label: "Osteonecrosis due to drugs", terms: "avn steroid" },
  { code: "M70.6", label: "Trochanteric bursitis", terms: "greater trochanteric pain" },
  { code: "S72.0", label: "Fracture of neck of femur", terms: "nof hip fracture garden" },
  { code: "S72.1", label: "Pertrochanteric fracture", terms: "intertrochanteric it hip fracture" },
  { code: "S72.2", label: "Subtrochanteric fracture", terms: "hip fracture" },
  { code: "S72.3", label: "Fracture of shaft of femur", terms: "femur shaft" },
  { code: "S72.4", label: "Fracture of lower end of femur", terms: "distal femur supracondylar" },
  { code: "S32.4", label: "Fracture of acetabulum", terms: "acetabular pelvis" },
  // Shoulder
  { code: "M75.0", label: "Adhesive capsulitis of shoulder", terms: "frozen shoulder periarthritis" },
  { code: "M75.1", label: "Rotator cuff syndrome", terms: "rotator cuff tear supraspinatus" },
  { code: "M75.2", label: "Bicipital tendinitis", terms: "biceps" },
  { code: "M75.3", label: "Calcific tendinitis of shoulder", terms: "calcific" },
  { code: "M75.4", label: "Impingement syndrome of shoulder", terms: "subacromial impingement" },
  { code: "M19.0", label: "Primary arthrosis of other joints (shoulder)", terms: "glenohumeral arthritis" },
  { code: "M24.4", label: "Recurrent dislocation and subluxation of joint", terms: "recurrent shoulder dislocation instability bankart" },
  { code: "S43.0", label: "Dislocation of shoulder joint", terms: "shoulder dislocation" },
  { code: "S43.1", label: "Dislocation of acromioclavicular joint", terms: "ac joint" },
  { code: "S42.0", label: "Fracture of clavicle", terms: "clavicle collarbone" },
  { code: "S42.2", label: "Fracture of upper end of humerus", terms: "proximal humerus neer" },
  { code: "S42.3", label: "Fracture of shaft of humerus", terms: "humerus shaft" },
  { code: "S42.4", label: "Fracture of lower end of humerus", terms: "supracondylar distal humerus" },
  // Spine
  { code: "M54.2", label: "Cervicalgia", terms: "neck pain" },
  { code: "M54.4", label: "Lumbago with sciatica", terms: "low back pain sciatica" },
  { code: "M54.5", label: "Low back pain", terms: "lumbago lbp" },
  { code: "M47.2", label: "Other spondylosis with radiculopathy", terms: "cervical lumbar spondylosis" },
  { code: "M47.8", label: "Other spondylosis", terms: "spondylosis degenerative" },
  { code: "M48.0", label: "Spinal stenosis", terms: "lumbar canal stenosis lcs claudication" },
  { code: "M43.1", label: "Spondylolisthesis", terms: "listhesis slip" },
  { code: "M50.1", label: "Cervical disc disorder with radiculopathy", terms: "cervical disc prolapse pivd" },
  { code: "M51.1", label: "Lumbar and other intervertebral disc disorders with radiculopathy", terms: "pivd disc prolapse herniation" },
  { code: "M80.0", label: "Postmenopausal osteoporosis with pathological fracture", terms: "osteoporotic vertebral fracture" },
  { code: "M81.0", label: "Postmenopausal osteoporosis", terms: "osteoporosis" },
  { code: "S32.0", label: "Fracture of lumbar vertebra", terms: "lumbar spine fracture" },
  { code: "S22.0", label: "Fracture of thoracic vertebra", terms: "dorsal spine fracture" },
  { code: "S12.9", label: "Fracture of neck, part unspecified", terms: "cervical spine fracture" },
  // Hand / wrist / elbow
  { code: "G56.0", label: "Carpal tunnel syndrome", terms: "cts median nerve" },
  { code: "G56.2", label: "Lesion of ulnar nerve", terms: "cubital tunnel" },
  { code: "M65.3", label: "Trigger finger", terms: "stenosing tenosynovitis" },
  { code: "M65.4", label: "Radial styloid tenosynovitis [de Quervain]", terms: "de quervain" },
  { code: "M67.4", label: "Ganglion", terms: "wrist ganglion cyst" },
  { code: "M72.0", label: "Palmar fascial fibromatosis [Dupuytren]", terms: "dupuytren" },
  { code: "M77.0", label: "Medial epicondylitis", terms: "golfer's elbow" },
  { code: "M77.1", label: "Lateral epicondylitis", terms: "tennis elbow" },
  { code: "S52.5", label: "Fracture of lower end of radius", terms: "distal radius colles smith" },
  { code: "S52.2", label: "Fracture of shaft of ulna", terms: "forearm" },
  { code: "S52.3", label: "Fracture of shaft of radius", terms: "forearm" },
  { code: "S52.0", label: "Fracture of upper end of ulna", terms: "olecranon" },
  { code: "S62.0", label: "Fracture of navicular [scaphoid] bone of hand", terms: "scaphoid" },
  { code: "S62.3", label: "Fracture of other metacarpal bone", terms: "metacarpal boxer" },
  { code: "S62.6", label: "Fracture of other finger", terms: "phalanx finger" },
  // Foot / ankle
  { code: "M72.2", label: "Plantar fascial fibromatosis (plantar fasciitis)", terms: "plantar fasciitis heel pain" },
  { code: "M77.3", label: "Calcaneal spur", terms: "heel spur" },
  { code: "M76.6", label: "Achilles tendinitis", terms: "achilles tendinopathy" },
  { code: "M20.1", label: "Hallux valgus (acquired)", terms: "bunion" },
  { code: "M21.4", label: "Flat foot [pes planus] (acquired)", terms: "flatfoot" },
  { code: "M19.07", label: "Primary arthrosis, ankle and foot", terms: "ankle arthritis" },
  { code: "S93.4", label: "Sprain of ankle", terms: "ankle sprain atfl ligament" },
  { code: "S86.0", label: "Injury of Achilles tendon", terms: "achilles rupture" },
  { code: "S82.5", label: "Fracture of medial malleolus", terms: "ankle fracture" },
  { code: "S82.6", label: "Fracture of lateral malleolus", terms: "ankle fracture weber fibula" },
  { code: "S82.8", label: "Fractures of other parts of lower leg (bi/trimalleolar)", terms: "bimalleolar trimalleolar ankle" },
  { code: "S82.2", label: "Fracture of shaft of tibia", terms: "tibia shaft" },
  { code: "S82.3", label: "Fracture of lower end of tibia", terms: "pilon distal tibia" },
  { code: "S92.0", label: "Fracture of calcaneus", terms: "calcaneum heel" },
  { code: "S92.3", label: "Fracture of metatarsal bone", terms: "metatarsal" },
  // General
  { code: "M10.0", label: "Idiopathic gout", terms: "gout uric" },
  { code: "M06.9", label: "Rheumatoid arthritis, unspecified", terms: "ra" },
  { code: "M79.6", label: "Pain in limb", terms: "limb pain" },
  { code: "M25.5", label: "Pain in joint", terms: "arthralgia" },
  { code: "E55.9", label: "Vitamin D deficiency, unspecified", terms: "vit d" },
  { code: "M86.9", label: "Osteomyelitis, unspecified", terms: "infection bone" },
  { code: "T84.0", label: "Mechanical complication of internal joint prosthesis", terms: "loosening arthroplasty" },
  { code: "T84.5", label: "Infection and inflammatory reaction due to internal joint prosthesis", terms: "pji infection" },
  { code: "Z96.6", label: "Presence of orthopaedic joint implants", terms: "post tkr thr arthroplasty status" },
];

export const ICD_BY_CODE = Object.fromEntries(ICD10.map((i) => [i.code, i])) as Record<string, Icd>;

export function searchIcd(q: string, preferred: string[] = [], limit = 12): Icd[] {
  const query = q.trim().toLowerCase();
  if (!query) return preferred.map((c) => ICD_BY_CODE[c]).filter(Boolean).slice(0, limit);
  const words = query.split(/\s+/);
  const scored = ICD10.map((i) => {
    const hay = `${i.code} ${i.label} ${i.terms ?? ""}`.toLowerCase();
    if (!words.every((w) => hay.includes(w))) return null;
    let score = 0;
    if (i.code.toLowerCase().startsWith(query)) score += 10;
    if (i.label.toLowerCase().startsWith(query)) score += 5;
    if (preferred.includes(i.code)) score += 3;
    return { i, score };
  }).filter(Boolean) as { i: Icd; score: number }[];
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.i);
}
