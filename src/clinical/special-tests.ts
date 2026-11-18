/** Special tests: label + a one-line "how / what it means" hint shown on long-press / hover. */
export const SPECIAL_TESTS = {
  // Knee
  lachman: { label: "Lachman", hint: "Anterior tibial translation at 20–30° flexion — ACL" },
  ant_drawer: { label: "Anterior drawer", hint: "Knee at 90°, anterior pull — ACL" },
  post_drawer: { label: "Posterior drawer", hint: "Knee at 90°, posterior push — PCL" },
  pivot_shift: { label: "Pivot shift", hint: "Valgus + IR from extension to flexion — ACL rotatory instability" },
  mcmurray: { label: "McMurray", hint: "Flexion–rotation with click/pain — meniscal tear" },
  thessaly: { label: "Thessaly", hint: "Single-leg rotation at 20° — meniscal tear" },
  apley: { label: "Apley grind", hint: "Prone compression + rotation — meniscus" },
  valgus_30: { label: "Valgus stress 30°", hint: "MCL laxity" },
  varus_30: { label: "Varus stress 30°", hint: "LCL laxity" },
  patellar_apprehension: { label: "Patellar apprehension", hint: "Lateral patellar push — instability" },
  clarke: { label: "Patellar grind (Clarke)", hint: "Patellofemoral pain / chondromalacia" },
  patellar_tap: { label: "Patellar tap / bulge", hint: "Knee effusion" },
  // Hip
  faber: { label: "FABER (Patrick)", hint: "Flexion-abduction-ER — hip / SI joint" },
  fadir: { label: "FADIR", hint: "Flexion-adduction-IR — FAI / labral" },
  trendelenburg: { label: "Trendelenburg", hint: "Pelvic drop on stance — abductor weakness" },
  thomas: { label: "Thomas", hint: "Fixed flexion deformity of hip" },
  log_roll: { label: "Log roll", hint: "Intra-articular hip pathology" },
  ober: { label: "Ober", hint: "Tight ITB" },
  stinchfield: { label: "Stinchfield", hint: "Resisted SLR — intra-articular hip" },
  // Shoulder
  neer: { label: "Neer", hint: "Passive forward flexion with IR — impingement" },
  hawkins: { label: "Hawkins-Kennedy", hint: "90° flexion + IR — impingement" },
  empty_can: { label: "Empty can (Jobe)", hint: "Supraspinatus" },
  drop_arm: { label: "Drop arm", hint: "Full-thickness RC tear" },
  speed: { label: "Speed's", hint: "Biceps / SLAP" },
  yergason: { label: "Yergason's", hint: "Biceps tendon / transverse ligament" },
  apprehension: { label: "Apprehension", hint: "Anterior instability" },
  relocation: { label: "Relocation", hint: "Relief = anterior instability" },
  obrien: { label: "O'Brien's", hint: "SLAP / AC joint" },
  lift_off: { label: "Lift-off", hint: "Subscapularis" },
  belly_press: { label: "Belly press", hint: "Subscapularis" },
  er_lag: { label: "ER lag sign", hint: "Infraspinatus / teres minor tear" },
  cross_body: { label: "Cross-body adduction", hint: "AC joint" },
  // Spine
  slr: { label: "SLR", hint: "Radicular pain 30–70° — L5/S1 root tension" },
  crossed_slr: { label: "Crossed SLR", hint: "Contralateral pain — large disc herniation" },
  fnst: { label: "Femoral nerve stretch", hint: "L2–L4 root" },
  slump: { label: "Slump", hint: "Neural tension" },
  spurling: { label: "Spurling", hint: "Cervical radiculopathy" },
  gaenslen: { label: "Gaenslen", hint: "SI joint" },
  // Hand / wrist / elbow
  phalen: { label: "Phalen", hint: "Wrist flexion 60 s — carpal tunnel" },
  tinel_carpal: { label: "Tinel (carpal)", hint: "Median nerve percussion" },
  durkan: { label: "Durkan", hint: "Carpal compression — CTS" },
  finkelstein: { label: "Finkelstein", hint: "De Quervain's" },
  watson: { label: "Watson (scaphoid shift)", hint: "Scapholunate instability" },
  froment: { label: "Froment", hint: "Ulnar nerve — adductor pollicis" },
  cozen: { label: "Cozen", hint: "Resisted wrist extension — lateral epicondylitis" },
  mill: { label: "Mill's", hint: "Passive wrist flexion — tennis elbow" },
  golfer: { label: "Golfer's elbow test", hint: "Medial epicondylitis" },
  allen: { label: "Allen", hint: "Radial / ulnar artery patency" },
  // Foot / ankle
  ankle_drawer: { label: "Anterior drawer (ankle)", hint: "ATFL" },
  talar_tilt: { label: "Talar tilt", hint: "CFL" },
  thompson: { label: "Thompson", hint: "Achilles rupture" },
  squeeze: { label: "Squeeze test", hint: "Syndesmosis injury" },
  kleiger: { label: "External rotation (Kleiger)", hint: "High ankle sprain" },
  windlass: { label: "Windlass", hint: "Plantar fasciitis" },
  mulder: { label: "Mulder's click", hint: "Morton's neuroma" },
  heel_raise: { label: "Single heel raise", hint: "Tibialis posterior dysfunction" },
} as const;

export type SpecialTestId = keyof typeof SPECIAL_TESTS;

export const testRows = (ids: SpecialTestId[]) =>
  ids.map((id) => ({ id, label: SPECIAL_TESTS[id].label, hint: SPECIAL_TESTS[id].hint }));

/** Standard result options for special tests. */
export const TEST_OPTIONS = ["−", "+", "±"];
export const TEST_ABNORMAL = ["+", "±"];
