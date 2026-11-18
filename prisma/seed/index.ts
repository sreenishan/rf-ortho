/* eslint-disable @typescript-eslint/no-explicit-any */
import "dotenv/config";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { pgConfig } from "../../src/lib/pg-config.mjs";
import type { Region, Side, Sex, SurgeryStatus, ImagingPhase } from "../../src/generated/prisma/enums";
import { TEMPLATE_BY_REGION } from "../../src/clinical/templates";
import { ICD_BY_CODE } from "../../src/clinical/icd10";
import { STARTER_DRUG_SETS } from "../../src/clinical/drugs";
import { defaultChecklist, FOLLOW_UP_SCHEDULE, PROCEDURE_BY_CODE } from "../../src/clinical/procedures";
import { renderSticker, renderXray, type XrayKind } from "./xray";
import { financialYear } from "../../src/lib/money";
import { DEFAULT_FEES } from "../../src/features/billing/schema";
import { suggestProtocols } from "../../src/clinical/exercises";

const prisma = new PrismaClient({ adapter: new PrismaPg(pgConfig(process.env.DATABASE_URL!)) });
const STORAGE = path.resolve(process.env.STORAGE_DIR ?? "./storage");

// ── deterministic randomness ─────────────────────────────────
let seed = 20261117;
const rand = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rand() * a.length)];
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const sample = <T,>(a: readonly T[], n: number) => [...a].sort(() => rand() - 0.5).slice(0, n);

// ── dates (IST calendar days stored as UTC midnight) ─────────
const IST = 330 * 60_000;
const nowIst = new Date(Date.now() + IST);
const TODAY = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate()));
const day = (offset: number) => new Date(TODAY.getTime() + offset * 86_400_000);
/** A timestamp on a given IST day at hh:mm IST */
const at = (d: Date, hh: number, mm = 0) => new Date(d.getTime() + (hh * 60 + mm) * 60_000 - IST);

// Staging (STORAGE_DRIVER=s3, e.g. Supabase Storage): demo images go to the bucket, like real uploads.
const S3 = process.env.STORAGE_DRIVER === "s3";
let s3Client: import("@aws-sdk/client-s3").S3Client | null = null;
async function putFile(key: string, body: Buffer) {
  if (S3) {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    s3Client ??= new S3Client({
      region: process.env.S3_REGION ?? "ap-south-1",
      ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true } : {}),
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
    const sse = process.env.S3_SSE ?? "AES256";
    await s3Client.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!, Key: `${process.env.S3_PREFIX ?? ""}${key}`, // same as S3Storage.k()
      Body: body, ContentType: key.endsWith(".png") ? "image/png" : "image/jpeg",
      ...(sse === "none" ? {} : { ServerSideEncryption: sse as "AES256" }),
    }));
    return;
  }
  const p = path.join(STORAGE, key);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, body);
}
const key = (clinicId: string, kind: string, ext: string) =>
  `${clinicId}/${kind}/${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;

// ── people ───────────────────────────────────────────────────
const MALE = ["Rajesh", "Suresh", "Amit", "Vikram", "Sanjay", "Anil", "Prakash", "Rohan", "Imran", "Harpreet", "Venkatesh", "Mahesh", "Arvind", "Joseph", "Deepak", "Nitin", "Ramesh", "Faisal", "Gopal", "Karthik"];
const FEMALE = ["Sunita", "Priya", "Lakshmi", "Meena", "Anjali", "Kavita", "Shabana", "Geeta", "Rekha", "Neha", "Asha", "Fatima", "Sneha", "Usha", "Jaspreet", "Divya", "Pushpa", "Mary", "Savitri", "Radha"];
const SURNAMES = ["Sharma", "Patil", "Kulkarni", "Deshmukh", "Reddy", "Nair", "Iyer", "Khan", "Singh", "Gupta", "Joshi", "Pawar", "Shaikh", "Menon", "Rao", "Jadhav", "Verma", "Fernandes", "Chavan", "Agarwal", "Bhosale", "Pillai", "Mishra", "Gill"];
const CITIES = [["Pune", "411038"], ["Pune", "411004"], ["Pimpri-Chinchwad", "411018"], ["Pune", "411001"], ["Hadapsar", "411028"], ["Wakad", "411057"]] as const;
const STREETS = ["Karve Road", "FC Road", "Paud Road", "Baner Road", "Aundh", "Kothrud", "Shivaji Nagar", "Viman Nagar", "Sinhagad Road", "Bibwewadi"];

// ── consult scenarios (region → realistic answers) ───────────
type Scenario = {
  region: Region; complaint: string; dx: string; setName?: string; classification?: [string, string];
  answers: () => Record<string, unknown>; ageRange: [number, number]; sexBias?: Sex; bilateral?: boolean;
};

const scenarios: Scenario[] = [
  { region: "KNEE", complaint: "Knee pain", dx: "M17.1", setName: "OA knee flare", ageRange: [52, 78], sexBias: "FEMALE",
    answers: () => ({ duration: pick(["6–12 months", "> 1 year"]), onset: "Insidious", vas: int(5, 8),
      aggravating: ["Stairs", "Squatting", "Cross-legged sitting"], walking: pick(["500 m", "100 m", "> 1 km"]),
      inspection: pick([["Varus", "Effusion"], ["Varus", "Quadriceps wasting"], ["Varus"]]),
      tenderness: ["Medial joint line"], crepitus: "Tibiofemoral",
      rom: { flexion: { R: int(95, 115), L: int(100, 120) }, ext_lag: { R: int(0, 10), L: int(0, 5) } },
      tests: { patellar_tap: { R: pick(["+", "−"]) }, clarke: { R: "+" }, lachman: { R: "−" }, mcmurray: { R: "−" } },
      nv: { dpa: { R: "Intact", L: "Intact" }, pta: { R: "Intact", L: "Intact" }, sensation: { R: "Intact", L: "Intact" } } }) },
  { region: "KNEE", complaint: "Giving way", dx: "S83.5", ageRange: [19, 34], sexBias: "MALE",
    answers: () => ({ duration: "1–3 months", onset: "Sports", vas: int(3, 5), aggravating: ["Twisting"],
      inspection: ["Normal"], tenderness: ["Lateral joint line"],
      rom: { flexion: { R: 130, L: 135 }, ext_lag: { R: 0, L: 0 } },
      tests: { lachman: { R: "+" }, ant_drawer: { R: "+" }, pivot_shift: { R: "+" }, mcmurray: { R: "±" } },
      nv: { dpa: { R: "Intact" }, sensation: { R: "Intact" } } }) },
  { region: "KNEE", complaint: "Locking", dx: "S83.2", ageRange: [25, 48],
    answers: () => ({ duration: "1–4 weeks", onset: "Sports", vas: 5, aggravating: ["Squatting", "Twisting"],
      inspection: ["Effusion"], tenderness: ["Medial joint line"],
      rom: { flexion: { L: 110 }, ext_lag: { L: 5 } },
      tests: { mcmurray: { L: "+" }, thessaly: { L: "+" }, lachman: { L: "−" } } }) },
  { region: "HIP", complaint: "Groin pain", dx: "M87.0", ageRange: [30, 50], sexBias: "MALE",
    answers: () => ({ duration: "3–6 months", onset: "Insidious", vas: 7, risk: ["Alcohol"],
      inspection: ["Antalgic gait"], tenderness: ["Groin / Scarpa's triangle"], lld: "None",
      rom: { flexion: { R: 90 }, abduction: { R: 25 }, ir: { R: 10 }, er: { R: 30 } },
      tests: { faber: { R: "+" }, log_roll: { R: "+" }, thomas: { R: "−" } } }) },
  { region: "HIP", complaint: "Limp", dx: "M16.1", ageRange: [55, 80],
    answers: () => ({ duration: "> 1 year", onset: "Insidious", vas: 7, walking: "100 m",
      inspection: ["Antalgic gait", "Flexion deformity"], tenderness: ["Groin / Scarpa's triangle"], lld: "1–2 cm",
      rom: { flexion: { L: 80 }, abduction: { L: 15 }, ir: { L: 0 }, er: { L: 20 } },
      tests: { trendelenburg: { L: "+" }, thomas: { L: "+" } } }) },
  { region: "SHOULDER", complaint: "Stiffness", dx: "M75.0", setName: "Frozen shoulder", ageRange: [45, 62], sexBias: "FEMALE",
    answers: () => ({ duration: "3–6 months", onset: "Insidious", vas: 6, assoc: ["Diabetes", "Night pain"],
      inspection: ["Normal"], tenderness: ["None"], painful_arc: "None",
      rom: { flexion: { L: 100 }, abduction: { L: 80 }, er: { L: 15 }, ir: { L: 30 } },
      tests: { neer: { L: "−" }, hawkins: { L: "−" } } }) },
  { region: "SHOULDER", complaint: "Night pain", dx: "M75.1", ageRange: [48, 70],
    answers: () => ({ duration: "1–3 months", onset: "Insidious", vas: 6, assoc: ["Night pain"],
      inspection: ["Wasting – supraspinatus"], tenderness: ["Greater tuberosity"], painful_arc: "60–120°",
      rom: { flexion: { R: 150 }, abduction: { R: 120 }, er: { R: 60 }, ir: { R: 60 } },
      tests: { neer: { R: "+" }, hawkins: { R: "+" }, empty_can: { R: "+" }, drop_arm: { R: "−" } } }) },
  { region: "SPINE", complaint: "Low back pain", dx: "M54.5", setName: "Acute low back pain", ageRange: [28, 55],
    answers: () => ({ duration: "< 1 week", onset: pick(["Insidious", "After injury"]), vas: 6, level: "Lumbar", radiation: "None",
      red_flags: ["None"], claudication: "None", inspection: ["Paraspinal spasm"], tenderness: ["Paraspinal"],
      rom: { flexion: { R: 40 }, extension: { R: 15 } }, tests: { slr: { R: "−", L: "−" } },
      power: { l4: { R: "5", L: "5" }, l5: { R: "5", L: "5" }, s1: { R: "5", L: "5" } } }) },
  { region: "SPINE", complaint: "Radiating leg pain", dx: "M51.1", setName: "Sciatica / radiculopathy", ageRange: [30, 58],
    answers: () => ({ duration: "1–4 weeks", onset: "Insidious", vas: 8, level: "Lumbosacral", radiation: "Below knee",
      red_flags: ["None"], claudication: "None", inspection: ["Listing", "Paraspinal spasm"], tenderness: ["Midline"],
      rom: { flexion: { R: 30 } }, tests: { slr: { L: "+", R: "−" }, crossed_slr: { R: "−" } },
      power: { l4: { L: "5" }, l5: { L: "4", R: "5" }, s1: { L: "5" } }, reflexes: { ankle: { L: "Diminished", R: "Normal" } },
      sensory: ["L5"] }) },
  { region: "SPINE", complaint: "Claudication", dx: "M48.0", ageRange: [58, 76],
    answers: () => ({ duration: "> 1 year", onset: "Insidious", vas: 6, level: "Lumbar", radiation: "Below knee",
      red_flags: ["None"], claudication: "< 100 m", inspection: ["Loss of lordosis"], tenderness: ["None"],
      tests: { slr: { L: "−", R: "−" } } }) },
  { region: "HAND_WRIST", complaint: "Numbness in fingers", dx: "G56.0", setName: "Carpal tunnel / neuropathic", ageRange: [35, 60], sexBias: "FEMALE",
    answers: () => ({ duration: "3–6 months", onset: "Insidious", vas: 4, dominance: "Right", occupation: "Homemaker",
      night_symptoms: "Tingling wakes at night", inspection: ["Normal"], tenderness: ["None"], grip: "Mildly reduced",
      tests: { phalen: { R: "+" }, tinel_carpal: { R: "+" }, durkan: { R: "+" } } }) },
  { region: "HAND_WRIST", complaint: "Elbow pain", dx: "M77.1", ageRange: [32, 55],
    answers: () => ({ duration: "1–3 months", onset: "Insidious", vas: 5, dominance: "Right", occupation: "Desk / typing",
      inspection: ["Normal"], tenderness: ["Lateral epicondyle"], grip: "Mildly reduced",
      tests: { cozen: { R: "+" }, mill: { R: "+" } } }) },
  { region: "HAND_WRIST", complaint: "Thumb pain", dx: "M65.4", ageRange: [28, 50], sexBias: "FEMALE",
    answers: () => ({ duration: "1–3 months", onset: "Insidious", vas: 5, dominance: "Right", occupation: "Homemaker",
      tenderness: ["Radial styloid"], tests: { finkelstein: { R: "+" } } }) },
  { region: "FOOT_ANKLE", complaint: "Heel pain", dx: "M72.2", setName: "Plantar fasciitis", ageRange: [35, 60],
    answers: () => ({ duration: "1–3 months", onset: "Insidious", vas: 6, pattern: ["First-step pain"], footwear: "Flat / chappals",
      inspection: ["Normal"], tenderness: ["Medial calcaneal tubercle"],
      rom: { df: { R: 10 }, pf: { R: 45 } }, tests: { windlass: { R: "+" } } }) },
  { region: "FOOT_ANKLE", complaint: "Ankle sprain", dx: "S93.4", ageRange: [18, 40],
    answers: () => ({ duration: "< 1 week", onset: "Sports", vas: 6, pattern: [], inspection: ["Swelling"], tenderness: ["ATFL"],
      tests: { ankle_drawer: { L: "±" }, talar_tilt: { L: "−" }, squeeze: { L: "−" } } }) },
  { region: "TRAUMA", complaint: "Fall", dx: "S52.5", setName: "Fracture – conservative", ageRange: [50, 75], sexBias: "FEMALE",
    answers: () => ({ mechanism: "Fall at home", time_since: "< 6 h", first_aid: ["None"], vas: 8, wound: "Closed",
      local: ["Swelling", "Deformity"], skin: "Healthy", compartment: ["None"],
      nv: { pulse: { R: "Intact" }, sensation: { R: "Intact" }, motor: { R: "Intact" }, crt: { R: "Intact" } },
      associated: ["None"], plan: ["Below-elbow slab"] }) },
  { region: "TRAUMA", complaint: "Road traffic accident", dx: "S82.1", classification: ["SCHATZKER", "II"], ageRange: [24, 50], sexBias: "MALE",
    answers: () => ({ mechanism: "RTA – 2-wheeler", time_since: "6–24 h", first_aid: ["Splint"], vas: 8, wound: "Closed",
      local: ["Swelling", "Bruising"], skin: "Healthy", compartment: ["None"],
      nv: { pulse: { L: "Intact" }, sensation: { L: "Intact" }, motor: { L: "Intact" } },
      associated: ["None"], plan: ["Above-knee slab", "Admit"] }) },
  { region: "TRAUMA", complaint: "Fall", dx: "S72.0", classification: ["GARDEN", "IV"], ageRange: [68, 85],
    answers: () => ({ mechanism: "Fall at home", time_since: "6–24 h", first_aid: ["None"], vas: 8, wound: "Closed",
      local: ["Swelling"], skin: "Healthy", compartment: ["None"], associated: ["None"], plan: ["Skin traction", "Admit"] }) },
  { region: "TRAUMA", complaint: "Twisting injury", dx: "S82.6", classification: ["WEBER", "B"], ageRange: [25, 55],
    answers: () => ({ mechanism: "Fall at home", time_since: "< 6 h", first_aid: ["None"], vas: 7, wound: "Closed",
      local: ["Swelling", "Bruising"], skin: "Healthy", compartment: ["None"], associated: ["None"], plan: ["Below-knee slab"] }) },
];

const XRAY_FOR_REGION: Partial<Record<Region, { kind: XrayKind; view: string }[]>> = {
  KNEE: [{ kind: "knee_ap", view: "AP standing" }, { kind: "knee_lat", view: "Lateral" }],
  HIP: [{ kind: "hip_ap", view: "Pelvis AP" }],
  SHOULDER: [{ kind: "shoulder_ap", view: "AP" }],
  SPINE: [{ kind: "lspine_lat", view: "LS spine lateral" }],
  HAND_WRIST: [{ kind: "wrist_ap", view: "AP" }],
  FOOT_ANKLE: [{ kind: "ankle_ap", view: "Mortise" }],
  TRAUMA: [{ kind: "wrist_ap", view: "AP" }],
};

/** Trauma X-ray placeholder that matches the injured bone. */
const TRAUMA_XRAY = (dx: string): { kind: XrayKind; view: string } =>
  dx.startsWith("S72") ? { kind: "hip_ap", view: "Pelvis AP" }
  : dx.startsWith("S82.1") ? { kind: "knee_ap", view: "AP" }
  : dx.startsWith("S82.6") || dx.startsWith("S82.8") ? { kind: "ankle_ap", view: "Mortise" }
  : dx.startsWith("S82.2") ? { kind: "tibia_nail", view: "AP" }
  : { kind: "wrist_ap", view: "AP" };

/** A body-diagram mark at the hotspot for this region/side (coordinates as fractions of the 240×480 diagram). */
const HOTSPOT_XY: Partial<Record<Region, [number, number, number]>> = {
  // [x if RIGHT (front view), x if LEFT, y]
  KNEE: [101, 139, 334], HIP: [100, 140, 236], SHOULDER: [80, 160, 104], HAND_WRIST: [56, 184, 246], FOOT_ANKLE: [101, 139, 438],
};
function seedMark(region: Region, side: Side) {
  if (region === "SPINE") return [{ id: "seed-spine", view: "back", x: 0.5, y: 205 / 480, label: "Lumbar spine" }];
  const xy = HOTSPOT_XY[region === "TRAUMA" ? "HAND_WRIST" : region];
  if (!xy || side === "NOT_APPLICABLE") return [];
  const sides = side === "BILATERAL" ? (["RIGHT", "LEFT"] as const) : ([side] as const);
  return sides.map((sd) => ({
    id: `seed-${region}-${sd}`, view: "front", x: (sd === "RIGHT" ? xy[0] : xy[1]) / 240, y: xy[2] / 480,
  }));
}

async function main() {
  // The seed TRUNCATEs every table. Refuse anything that looks like a real deployment.
  const url = process.env.DATABASE_URL ?? "";
  const local = /@(localhost|127\.0\.0\.1|\[::1\]):/.test(url);
  if ((!local || process.env.NODE_ENV === "production" || process.env.STORAGE_DRIVER === "s3") && process.env.SEED_ALLOW_WIPE !== "yes") {
    console.error("[seed] Refusing to wipe a non-local or production database. Set SEED_ALLOW_WIPE=yes for a disposable staging DB.");
    process.exit(1);
  }
  console.log("[seed] resetting database and storage…");
  await prisma.$executeRawUnsafe(`ALTER TABLE "audit_log" DISABLE TRIGGER audit_log_no_update`);
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE "audit_log", "rate_limits", "outcome_requests", "receipts", "outbound_messages", "follow_ups", "outcome_scores", "implants", "op_notes", "imaging_studies",
    "surgery_cases", "prescriptions", "diagnoses", "encounters", "appointments", "drug_sets", "patients", "users", "clinics" RESTART IDENTITY CASCADE`);
  await prisma.$executeRawUnsafe(`ALTER TABLE "audit_log" ENABLE TRIGGER audit_log_no_update`);
  if (!S3) await rm(STORAGE, { recursive: true, force: true });

  // ── Clinic & users ──
  const clinic = await prisma.clinic.create({
    data: {
      name: "RF Ortho & Spine Clinic",
      address: "2nd Floor, Shanti Arcade, Karve Road, Kothrud, Pune 411038",
      phone: "+91 20 4000 1234",
      email: "care@rfortho.example",
      hfrId: "IN2710000123",
      letterhead: {
        headerLines: ["RF Ortho & Spine Clinic", "Joint Replacement · Arthroscopy · Spine · Trauma"],
        footer: "Mon–Sat 10 am – 2 pm, 5 pm – 9 pm · Emergency: +91 98 2000 1234",
        accentHex: "#0F766E",
        showSignature: true,
      },
      settings: { tokenPrefix: "", opdHours: "10:00–14:00, 17:00–21:00", defaultFollowUpDays: 14 },
    },
  });
  const C = clinic.id;

  const drMehta = await prisma.user.create({ data: {
    clinicId: C, name: "Dr. Arjun Mehta", mobile: "9800000001", email: "arjun@rfortho.example", role: "DOCTOR",
    hprId: "71-2345-6789-0012", registrationNo: "MMC 2009/04/1234", qualifications: "MS (Ortho), DNB (Ortho), Fellowship in Arthroplasty",
    preferences: { defaultRegion: "KNEE" } } });
  const drIyer = await prisma.user.create({ data: {
    clinicId: C, name: "Dr. Kavya Iyer", mobile: "9800000002", email: "kavya@rfortho.example", role: "DOCTOR",
    hprId: "71-9876-5432-1098", registrationNo: "MMC 2014/07/5678", qualifications: "MS (Ortho), Fellowship in Spine Surgery",
    preferences: { defaultRegion: "SPINE" } } });
  const assistant = await prisma.user.create({ data: {
    clinicId: C, name: "Pooja Shinde", mobile: "9800000003", role: "ASSISTANT", createdById: drMehta.id } });
  const frontDesk = await prisma.user.create({ data: {
    clinicId: C, name: "Rahul Patil", mobile: "9800000004", role: "FRONT_DESK", createdById: drMehta.id } });
  const doctors = [drMehta, drIyer];

  // ── Drug sets (clinic-wide starters) ──
  for (const s of STARTER_DRUG_SETS) {
    await prisma.drugSet.create({ data: {
      clinicId: C, ownerId: null, name: s.name, region: (s.region as Region) ?? null, items: s.items as any,
      investigations: s.investigations, advice: s.advice, usageCount: int(5, 60), createdById: drMehta.id } });
  }

  // ── Patients ──
  console.log("[seed] patients…");
  const patients: { id: string; sex: Sex; age: number; name: string; mobile: string }[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const sex: Sex = i % 2 === 0 ? "FEMALE" : "MALE";
    let name = "";
    do name = `${pick(sex === "FEMALE" ? FEMALE : MALE)} ${pick(SURNAMES)}`; while (usedNames.has(name));
    usedNames.add(name);
    const age = int(19, 82);
    const dob = new Date(Date.UTC(TODAY.getUTCFullYear() - age, int(0, 11), int(1, 28)));
    const [city, pincode] = pick(CITIES);
    const mobile = `9${int(6, 9)}${String(int(10000000, 99999999))}`;
    const hasAbha = i % 3 === 0;
    const createdAt = day(-int(30, 540));
    const p = await prisma.patient.create({ data: {
      clinicId: C, uhid: `RFO-${String(i + 1).padStart(6, "0")}`, name, sex, dob, dobIsEstimated: i % 7 === 0,
      mobile, address: `${int(1, 220)}, ${pick(STREETS)}`, city, pincode, preferredLanguage: i % 4 === 0 ? "hi" : "en",
      abhaNumber: hasAbha ? `91-${int(1000, 9999)}-${int(1000, 9999)}-${int(1000, 9999)}` : null,
      abhaAddress: hasAbha ? `${name.split(" ")[0].toLowerCase()}${int(10, 99)}@abdm` : null,
      abhaLinkedAt: hasAbha ? createdAt : null,
      consentNoticeVersion: "2026-11-v1", consentTreatment: true, consentDataProcessing: true,
      consentWhatsApp: i % 5 !== 0, consentAbdmSharing: hasAbha, consentCapturedAt: createdAt, consentCapturedById: frontDesk.id,
      createdAt, createdById: frontDesk.id } });
    patients.push({ id: p.id, sex, age, name, mobile });
  }

  // ── Pre-render X-ray placeholders once per kind/side ──
  console.log("[seed] rendering X-ray placeholders…");
  const xrayCache = new Map<string, Buffer>();
  async function xray(kind: XrayKind, side: "L" | "R", caption: string) {
    const k = `${kind}-${side}-${caption}`;
    if (!xrayCache.has(k)) xrayCache.set(k, await renderXray(kind, side, caption));
    return xrayCache.get(k)!;
  }
  async function addImaging(opts: { patientId: string; encounterId?: string; surgeryCaseId?: string; region: Region; side: Side;
    takenOn: Date; phase: ImagingPhase; kind: XrayKind; view: string; createdById: string; note?: string }) {
    const s = opts.side === "LEFT" ? "L" : "R";
    const buf = await xray(opts.kind, s, opts.phase === "OTHER" ? opts.view : `${opts.view} · ${opts.phase.replace("_", " ")}`);
    const k = key(C, "imaging", "jpg");
    await putFile(k, buf);
    return prisma.imagingStudy.create({ data: {
      clinicId: C, patientId: opts.patientId, encounterId: opts.encounterId, surgeryCaseId: opts.surgeryCaseId,
      modality: "XRAY", region: opts.region, side: opts.side, takenOn: opts.takenOn, phase: opts.phase, view: opts.view,
      files: [{ key: k, mime: "image/jpeg", bytes: buf.length, width: 900, height: 1100 }], note: opts.note,
      createdById: opts.createdById, createdAt: at(opts.takenOn, 12) } });
  }

  const drugSets = await prisma.drugSet.findMany({ where: { clinicId: C } });

  async function createEncounter(opts: { patient: typeof patients[number]; scenario: Scenario; date: Date; doctorId: string;
    appointmentId?: string; signed?: boolean; side?: Side; withXray?: boolean }) {
    const { scenario: sc } = opts;
    const tmpl = TEMPLATE_BY_REGION[sc.region];
    const side: Side = opts.side ?? (sc.bilateral ? "BILATERAL" : pick<Side>(["LEFT", "RIGHT"]));
    const enc = await prisma.encounter.create({ data: {
      clinicId: C, patientId: opts.patient.id, doctorId: opts.doctorId, appointmentId: opts.appointmentId,
      date: at(opts.date, int(10, 20), int(0, 59)), chiefComplaint: sc.complaint, region: sc.region, side,
      templateId: tmpl.id, templateVersion: tmpl.version, answers: sc.answers() as any,
      bodyMarks: seedMark(sc.region, side),
      vitals: { bp: `${int(112, 148)}/${int(70, 92)}`, pulse: int(68, 96), weightKg: int(52, 92) },
      status: opts.signed === false ? "DRAFT" : "SIGNED", signedAt: opts.signed === false ? null : at(opts.date, 21),
      createdById: opts.doctorId, createdAt: at(opts.date, 10) } });
    const icd = ICD_BY_CODE[sc.dx];
    await prisma.diagnosis.create({ data: {
      clinicId: C, encounterId: enc.id, icd10Code: icd.code, icd10Label: icd.label, side,
      classificationSystem: sc.classification?.[0], classificationCode: sc.classification?.[1], isPrimary: true,
      createdById: opts.doctorId, createdAt: enc.createdAt } });
    if (opts.signed !== false) {
      // Named set, else a set for the same region, else the conservative fracture set for trauma.
      const set =
        drugSets.find((d) => d.name === sc.setName) ??
        (sc.region === "TRAUMA" ? drugSets.find((d) => d.name === "Fracture – conservative") : undefined) ??
        drugSets.find((d) => d.region === sc.region) ??
        drugSets[0];
      await prisma.prescription.create({ data: {
        clinicId: C, encounterId: enc.id, items: set.items as any, investigations: (set.investigations as string[]).map((name) => ({ name })),
        advice: set.advice, followUpOn: new Date(opts.date.getTime() + 14 * 86_400_000), drugSetIds: [set.id],
        // Most conservative-care visits leave with the matching exercise sheet (P1 handouts).
        handouts: suggestProtocols([icd.code]).slice(0, 1).filter(() => rand() > 0.3)
          .map((pr) => ({ protocolId: pr.id, version: pr.version, exercises: pr.exercises.slice(0, 5) })),
        printedAt: at(opts.date, 21), sharedAt: rand() > 0.4 ? at(opts.date, 21, 5) : null,
        createdById: opts.doctorId, createdAt: enc.createdAt } });
    }
    if (opts.withXray) {
      const views = sc.region === "TRAUMA" ? [TRAUMA_XRAY(sc.dx)] : XRAY_FOR_REGION[sc.region] ?? [];
      for (const v of views) {
        await addImaging({ patientId: opts.patient.id, encounterId: enc.id, region: sc.region, side: side === "BILATERAL" ? "RIGHT" : side,
          takenOn: opts.date, phase: "OTHER", kind: v.kind, view: v.view, createdById: assistant.id });
      }
    }
    return enc;
  }

  // ── Past visits (68) ──
  console.log("[seed] encounters…");
  const patientScenario = new Map<string, Scenario>();
  for (const p of patients) {
    const options = scenarios.filter((s) => p.age >= s.ageRange[0] - 6 && p.age <= s.ageRange[1] + 6 && (!s.sexBias || s.sexBias === p.sex || rand() > 0.6));
    patientScenario.set(p.id, pick(options.length ? options : scenarios));
  }
  let visits = 0;
  for (let i = 0; visits < 56; i++) {
    const p = patients[i % patients.length];
    const sc = patientScenario.get(p.id)!;
    const offset = -int(3, 520);
    await createEncounter({ patient: p, scenario: sc, date: day(offset), doctorId: pick(doctors).id, withXray: rand() > 0.55 });
    visits++;
  }

  // ── Today's queue (12 tokens; 12 more encounters → 80 total visits incl. today's done + in-progress) ──
  console.log("[seed] today's queue…");
  const todays = sample(patients, 12);
  const statuses = ["DONE", "DONE", "DONE", "IN_CONSULT", "WAITING", "WAITING", "WAITING", "WAITING", "WAITING", "BOOKED", "BOOKED", "DONE"] as const;
  const kinds = ["WALK_IN", "SCHEDULED", "FOLLOW_UP"] as const;
  const tokenCounter: Record<string, number> = {};
  for (let i = 0; i < todays.length; i++) {
    const p = todays[i];
    const doc = i % 3 === 2 ? drIyer : drMehta;
    tokenCounter[doc.id] = (tokenCounter[doc.id] ?? 0) + 1;
    const status = statuses[i];
    // Times relative to now so wait times look live whenever the seed runs.
    const ago = (min: number) => new Date(Date.now() - min * 60_000);
    const checkedInAt = status === "BOOKED" ? null : ago(95 - i * 7);
    const appt = await prisma.appointment.create({ data: {
      clinicId: C, patientId: p.id, doctorId: doc.id, date: TODAY, slotAt: at(TODAY, 10, i * 15), tokenNo: tokenCounter[doc.id],
      kind: i % 4 === 0 ? "FOLLOW_UP" : pick(kinds), status, reason: patientScenario.get(p.id)!.complaint,
      checkedInAt, calledAt: status === "DONE" || status === "IN_CONSULT" ? ago(80 - i * 7) : null,
      completedAt: status === "DONE" ? ago(70 - i * 7) : null, createdById: frontDesk.id, createdAt: ago(120) } });
    if (status === "DONE" || status === "IN_CONSULT") {
      await createEncounter({ patient: p, scenario: patientScenario.get(p.id)!, date: TODAY, doctorId: doc.id,
        appointmentId: appt.id, signed: status === "DONE", withXray: i === 0 });
      visits++;
    }
  }
  // ── Fees (P1): receipts for today's finished tokens except the last one, so "Receipt" shows on Today ──
  console.log("[seed] receipts and future bookings…");
  const fy = financialYear(TODAY);
  let receiptSeq = 0;
  const doneAppts = await prisma.appointment.findMany({ where: { clinicId: C, date: TODAY, status: "DONE" }, orderBy: { completedAt: "asc" } });
  for (const a of doneAppts.slice(0, -1)) {
    const fee = a.kind === "FOLLOW_UP" ? DEFAULT_FEES[1] : DEFAULT_FEES[0];
    const items = receiptSeq === 0 ? [fee, DEFAULT_FEES[2]] : [fee];
    await prisma.receipt.create({ data: {
      clinicId: C, patientId: a.patientId, appointmentId: a.id, receiptNo: `${fy}/${String(++receiptSeq).padStart(5, "0")}`,
      items, totalInr: items.reduce((x, i) => x + i.amountInr, 0), mode: receiptSeq % 2 ? "UPI" : "CASH",
      paidAt: a.completedAt ?? new Date(), createdById: frontDesk.id } });
  }
  // Booked visits over the next two weeks; two tomorrow so the reminder job has something to send.
  const todayIds = new Set(todays.map((p) => p.id));
  const bookable = patients.filter((p) => !todayIds.has(p.id));
  const bookings = [
    { offset: 1, time: [10, 30] as const }, { offset: 1, time: null }, { offset: 3, time: [11, 0] as const },
    { offset: 7, time: null }, { offset: 10, time: [17, 30] as const }, { offset: 14, time: null },
  ];
  const futureTokens: Record<string, number> = {};
  for (const [i, b] of bookings.entries()) {
    const doc = i % 2 ? drIyer : drMehta;
    const k = `${doc.id}:${b.offset}`;
    futureTokens[k] = (futureTokens[k] ?? 0) + 1;
    await prisma.appointment.create({ data: {
      clinicId: C, patientId: bookable[i * 3].id, doctorId: doc.id, date: day(b.offset), slotAt: b.time ? at(day(b.offset), b.time[0], b.time[1]) : null,
      tokenNo: futureTokens[k], kind: i % 2 ? "SCHEDULED" : "FOLLOW_UP", status: "BOOKED",
      reason: patientScenario.get(bookable[i * 3].id)!.complaint, createdById: frontDesk.id } });
  }

  // fill to 80 visits with a few more recent ones
  while (visits < 70) { // +10 surgery-advising visits below = 80
    const p = pick(patients);
    await createEncounter({ patient: p, scenario: patientScenario.get(p.id)!, date: day(-int(1, 20)), doctorId: pick(doctors).id });
    visits++;
  }

  // ── Surgery cases (10) ──
  console.log("[seed] surgery cases, implants, follow-ups…");
  type CaseSpec = { proc: string; status: SurgeryStatus; region: Region; dx: string; plannedOffset: number; doneOffset?: number; hospital: string; estimate: number };
  const caseSpecs: CaseSpec[] = [
    { proc: "TKR", status: "ADVISED", region: "KNEE", dx: "M17.1", plannedOffset: 30, hospital: "Sunrise Multispeciality Hospital", estimate: 250000 },
    { proc: "SPINE_FIXATION", status: "ADVISED", region: "SPINE", dx: "M43.1", plannedOffset: 40, hospital: "Lotus Ortho & Trauma Centre", estimate: 320000 },
    { proc: "THR", status: "PRE_OP", region: "HIP", dx: "M87.0", plannedOffset: 12, hospital: "Sunrise Multispeciality Hospital", estimate: 280000 },
    { proc: "ACL_RECON", status: "PRE_OP", region: "KNEE", dx: "S83.5", plannedOffset: 9, hospital: "City Care Nursing Home", estimate: 140000 },
    { proc: "TKR", status: "SCHEDULED", region: "KNEE", dx: "M17.1", plannedOffset: 0, hospital: "Sunrise Multispeciality Hospital", estimate: 245000 },
    { proc: "ORIF_PLATE", status: "SCHEDULED", region: "TRAUMA", dx: "S82.1", plannedOffset: 2, hospital: "Lotus Ortho & Trauma Centre", estimate: 160000 },
    { proc: "ORIF_PLATE", status: "DONE", region: "TRAUMA", dx: "S52.5", plannedOffset: -5, doneOffset: -5, hospital: "City Care Nursing Home", estimate: 85000 },
    { proc: "TKR", status: "FOLLOW_UP", region: "KNEE", dx: "M17.1", plannedOffset: -40, doneOffset: -40, hospital: "Sunrise Multispeciality Hospital", estimate: 240000 },
    { proc: "THR", status: "FOLLOW_UP", region: "HIP", dx: "M16.1", plannedOffset: -95, doneOffset: -95, hospital: "Sunrise Multispeciality Hospital", estimate: 275000 },
    { proc: "ORIF_NAIL", status: "FOLLOW_UP", region: "TRAUMA", dx: "S82.2", plannedOffset: -190, doneOffset: -190, hospital: "Lotus Ortho & Trauma Centre", estimate: 120000 },
  ];
  const IMPLANTS: Record<string, { component: string; brand: string; model: string; size: string }[]> = {
    TKR: [
      { component: "Femoral component", brand: "Orthova", model: "Genu PS Femoral", size: "C" },
      { component: "Tibial tray", brand: "Orthova", model: "Genu Tibial Baseplate", size: "3" },
      { component: "Tibial insert", brand: "Orthova", model: "Genu PS Insert", size: "3 × 10 mm" },
      { component: "Bone cement", brand: "Kinetix", model: "Bonecem HV 40 g", size: "40 g" },
    ],
    THR: [
      { component: "Acetabular cup", brand: "Axiom Implants", model: "TriLock Cup", size: "52 mm" },
      { component: "Liner", brand: "Axiom Implants", model: "XLPE Liner", size: "52/32" },
      { component: "Femoral stem", brand: "Axiom Implants", model: "Taper Stem uncemented", size: "11" },
      { component: "Femoral head", brand: "Axiom Implants", model: "Ceramic Head", size: "32 +0" },
    ],
    ORIF_PLATE: [
      { component: "Plate", brand: "Medisphere", model: "Volar Distal Radius LCP", size: "3-hole, right" },
      { component: "Locking screws", brand: "Medisphere", model: "2.4 mm Locking Screw", size: "×6, 18–22 mm" },
    ],
    ORIF_NAIL: [
      { component: "Nail", brand: "Kinetix", model: "Expert Tibial Nail", size: "9 × 330 mm" },
      { component: "Proximal locking screws", brand: "Kinetix", model: "4.5 mm Locking Bolt", size: "×2" },
      { component: "Distal locking screws", brand: "Kinetix", model: "4.5 mm Locking Bolt", size: "×2" },
    ],
  };
  const XRAY_PRE: Record<string, XrayKind> = { TKR: "knee_ap", THR: "hip_ap", ORIF_PLATE: "wrist_ap", ORIF_NAIL: "tibia_nail", ACL_RECON: "knee_lat", SPINE_FIXATION: "lspine_lat" };
  const XRAY_POST: Record<string, XrayKind> = { TKR: "knee_tkr", THR: "hip_thr", ORIF_PLATE: "wrist_plate", ORIF_NAIL: "tibia_nail" };

  // Plausible ages per procedure (ACL in young adults, arthroplasty in older patients).
  const AGE_RANGE: Record<string, [number, number]> = {
    TKR: [55, 82], THR: [35, 80], ACL_RECON: [18, 40], ARTHROSCOPY: [20, 55],
    ORIF_PLATE: [20, 80], ORIF_NAIL: [18, 60], SPINE_FIXATION: [35, 70],
  };
  const used = new Set<string>();
  const surgicalPatients = caseSpecs.map((spec) => {
    const [lo, hi] = AGE_RANGE[spec.proc];
    const fit = patients.filter((p) => !used.has(p.id) && p.age >= lo && p.age <= hi);
    const chosen = fit.length ? pick(fit) : pick(patients.filter((p) => !used.has(p.id)));
    used.add(chosen.id);
    return chosen;
  });
  for (let i = 0; i < caseSpecs.length; i++) {
    const spec = caseSpecs[i];
    const p = surgicalPatients[i];
    const proc = PROCEDURE_BY_CODE[spec.proc];
    const surgeon = spec.region === "SPINE" ? drIyer : drMehta;
    const side: Side = spec.region === "SPINE" ? "NOT_APPLICABLE" : pick<Side>(["LEFT", "RIGHT"]);
    // Advised in the past: before surgery for done cases, otherwise in the last few weeks.
    const advisedDate = day(Math.min(spec.plannedOffset, spec.doneOffset ?? 0, 0) - int(5, 20));
    const sc = scenarios.find((s) => s.dx === spec.dx) ?? scenarios.find((s) => s.region === spec.region)!;
    const advEnc = await createEncounter({ patient: p, scenario: { ...sc, region: spec.region === "TRAUMA" ? "TRAUMA" : sc.region },
      date: advisedDate, doctorId: surgeon.id, side: side === "NOT_APPLICABLE" ? "BILATERAL" : side });

    const checklist = defaultChecklist(spec.proc).map((item) => {
      const progressed = ["SCHEDULED", "DONE", "FOLLOW_UP"].includes(spec.status);
      const partial = spec.status === "PRE_OP";
      const status = progressed ? (item.key === "fit_cardiac" ? "NA" : "DONE") : partial ? (rand() > 0.45 ? "DONE" : "PENDING") : "PENDING";
      return { ...item, status, updatedAt: status !== "PENDING" ? advisedDate.toISOString() : undefined, updatedBy: status !== "PENDING" ? assistant.id : undefined };
    });
    const done = spec.doneOffset !== undefined;
    const sCase = await prisma.surgeryCase.create({ data: {
      clinicId: C, patientId: p.id, surgeonId: surgeon.id, advisedEncounterId: advEnc.id, procedureCode: spec.proc, procedureName: proc.name,
      side, indication: ICD_BY_CODE[spec.dx].label, hospital: spec.hospital, plannedDate: day(spec.plannedOffset),
      actualDate: done ? day(spec.doneOffset!) : null, estimateInr: spec.estimate, status: spec.status, statusChangedAt: done ? day(spec.doneOffset!) : advisedDate,
      boardOrder: i, checklist: checklist as any, consentLanguage: ["SCHEDULED", "DONE", "FOLLOW_UP"].includes(spec.status) ? (i % 2 ? "hi" : "en") : null,
      consentSignedAt: ["SCHEDULED", "DONE", "FOLLOW_UP"].includes(spec.status) ? advisedDate : null,
      createdById: surgeon.id, createdAt: at(advisedDate, 19) } });

    const imgSide: Side = side === "NOT_APPLICABLE" ? "RIGHT" : side;
    const pre = XRAY_PRE[spec.proc];
    if (pre) await addImaging({ patientId: p.id, encounterId: advEnc.id, surgeryCaseId: sCase.id, region: spec.region, side: imgSide,
      takenOn: advisedDate, phase: "PRE_OP", kind: pre, view: "AP", createdById: assistant.id });

    if (done) {
      const surgeryDay = day(spec.doneOffset!);
      const post = XRAY_POST[spec.proc] ?? pre;
      await prisma.opNote.create({ data: {
        clinicId: C, surgeryCaseId: sCase.id, templateId: proc.opNoteTemplate, templateVersion: 1,
        answers: { anaesthesia: "Spinal + epidural", tourniquetMin: int(55, 90), approach: spec.proc === "TKR" ? "Medial parapatellar" : spec.proc === "THR" ? "Posterior" : "Standard", bloodLossMl: int(150, 400) },
        findings: spec.proc === "TKR" ? "Tricompartmental OA, grade IV medial compartment, osteophytes ++, ACL deficient." : "As per pre-op imaging.",
        steps: "Painted and draped. Standard approach. Procedure performed as planned. Wound closed in layers over drain. Sterile dressing.",
        complications: "Nil", postOpPlan: "DVT prophylaxis, mobilisation with walker POD1, IV antibiotics 24 h.",
        signedAt: at(surgeryDay, 15), createdById: surgeon.id, createdAt: at(surgeryDay, 14) } });
      for (const imp of IMPLANTS[spec.proc] ?? []) {
        const lot = `${imp.brand.slice(0, 2).toUpperCase()}${int(100000, 999999)}`;
        const stickerKey = key(C, "implants", "jpg");
        await putFile(stickerKey, await renderSticker(imp.brand, imp.model, imp.size, lot));
        await prisma.implant.create({ data: {
          clinicId: C, surgeryCaseId: sCase.id, component: imp.component, brand: imp.brand, model: imp.model, size: imp.size,
          lotNumber: lot, serialNumber: rand() > 0.5 ? `SN${int(1000000, 9999999)}` : null, stickerPhotoKey: stickerKey,
          createdById: assistant.id, createdAt: at(surgeryDay, 16) } });
      }
      await addImaging({ patientId: p.id, surgeryCaseId: sCase.id, region: spec.region, side: imgSide,
        takenOn: day(spec.doneOffset! + 1), phase: "POST_OP", kind: post, view: "AP", createdById: assistant.id });
      if (spec.doneOffset! <= -42) await addImaging({ patientId: p.id, surgeryCaseId: sCase.id, region: spec.region, side: imgSide,
        takenOn: day(spec.doneOffset! + 42), phase: "WEEK_6", kind: post, view: "AP", createdById: assistant.id });
      if (spec.doneOffset! <= -91) await addImaging({ patientId: p.id, surgeryCaseId: sCase.id, region: spec.region, side: imgSide,
        takenOn: day(spec.doneOffset! + 91), phase: "MONTH_3", kind: post, view: "AP", createdById: assistant.id });

      for (const f of FOLLOW_UP_SCHEDULE) {
        const due = day(spec.doneOffset! + f.days);
        const past = due.getTime() < TODAY.getTime();
        await prisma.followUp.create({ data: {
          clinicId: C, surgeryCaseId: sCase.id, patientId: p.id, kind: f.kind, dueOn: due,
          status: past ? (rand() > 0.15 ? "DONE" : "MISSED") : due.getTime() - TODAY.getTime() <= 3 * 86_400_000 ? "REMINDED" : "DUE",
          reminderSentAt: past || due.getTime() - TODAY.getTime() <= 3 * 86_400_000 ? at(day(spec.doneOffset! + f.days - 2), 9) : null,
          createdById: surgeon.id, createdAt: at(surgeryDay, 18) } });
      }
      if (spec.status === "FOLLOW_UP") {
        await prisma.outcomeScore.create({ data: {
          clinicId: C, patientId: p.id, surgeryCaseId: sCase.id, instrument: spec.proc === "THR" ? "OHS" : spec.proc === "TKR" ? "OKS" : "VAS",
          score: spec.proc === "ORIF_NAIL" ? 2 : int(32, 42), answers: {}, recordedOn: day(Math.min(spec.doneOffset! + 42, -1)), createdById: assistant.id } });
      }
    }
  }

  // ── Optional: a year of closed cases for the surgeon dashboard (npm run db:seed:history) ──
  // Off by default so the standard seed stays as specified (10 active cases). Lighter than the main cases: no imaging
  // or sticker photos, just what the dashboard reads (implants, follow-ups, outcome scores, complications).
  if (process.env.SEED_HISTORY === "1" || process.argv.includes("--history")) {
    console.log("[seed] history for the dashboard…");
    const HIST: { proc: string; n: number; brands: { brand: string; model: string; component: string; size: string; delta: number }[] }[] = [
      { proc: "TKR", n: 14, brands: [
        { brand: "Orthova", model: "Genu PS Femoral", component: "Femoral component", size: "C", delta: 0 },
        { brand: "Kinetix", model: "Primus CR Femoral", component: "Femoral component", size: "D", delta: -3 },
      ] },
      { proc: "THR", n: 8, brands: [
        { brand: "Axiom Implants", model: "TriLock Cup", component: "Acetabular cup", size: "52 mm", delta: 0 },
        { brand: "Medisphere", model: "Duo Cemented Cup", component: "Acetabular cup", size: "50 mm", delta: -2 },
      ] },
      { proc: "ACL_RECON", n: 6, brands: [{ brand: "Kinetix", model: "FlipLoop Button", component: "Femoral fixation", size: "15 mm", delta: 0 }] },
      { proc: "ORIF_PLATE", n: 5, brands: [{ brand: "Medisphere", model: "Volar Distal Radius LCP", component: "Plate", size: "3-hole", delta: 0 }] },
      { proc: "ARTHROSCOPY", n: 4, brands: [] },
    ];
    const CX = ["SSI_SUPERFICIAL", "STIFFNESS", "DVT_PE", "WOUND", "DISLOCATION", "READMISSION"] as const;
    // Typical recovery curves: Oxford scores rise (0–48), Quick-check pain falls (0–10).
    const OXFORD: Record<string, [number, number]> = { pre: [14, 22], w6: [24, 31], m3: [30, 37], m6: [34, 41], y1: [37, 45] };
    const PAIN: Record<string, [number, number]> = { pre: [6, 8], w6: [3, 5], m3: [2, 4], m6: [1, 3], y1: [0, 2] };
    const WINDOWS = [{ k: "pre", d: -7 }, { k: "w6", d: 42 }, { k: "m3", d: 91 }, { k: "m6", d: 182 }, { k: "y1", d: 365 }];
    for (const h of HIST) {
      const proc = PROCEDURE_BY_CODE[h.proc];
      for (let i = 0; i < h.n; i++) {
        const [lo, hi] = AGE_RANGE[h.proc] ?? [30, 70];
        const p = pick(patients.filter((x) => x.age >= lo && x.age <= hi).concat(patients).slice(0, 40));
        const done = -int(20, 400);
        const surgeryDay = day(done);
        const brand = h.brands.length ? h.brands[i % h.brands.length] : null;
        const cx = rand() < 0.16 ? [{ id: `h${randomBytes(5).toString("hex")}`, type: pick(CX), severity: rand() < 0.3 ? "major" : "minor",
          on: day(done + int(3, 40)).toISOString().slice(0, 10), by: drMehta.name, at: day(done + 40).toISOString() }] : [];
        const sc = await prisma.surgeryCase.create({ data: {
          clinicId: C, patientId: p.id, surgeonId: i % 5 === 4 ? drIyer.id : drMehta.id, procedureCode: h.proc, procedureName: proc.name,
          side: pick<Side>(["LEFT", "RIGHT"]), hospital: pick(["Sunrise Multispeciality Hospital", "City Care Nursing Home"]),
          plannedDate: surgeryDay, actualDate: surgeryDay, estimateInr: proc.code === "TKR" ? 260000 : 120000,
          status: done < -365 ? "CLOSED" : "FOLLOW_UP", statusChangedAt: surgeryDay, boardOrder: 100 + i,
          checklist: defaultChecklist(h.proc).map((it) => ({ ...it, status: "DONE" })) as any, complications: cx as any,
          createdById: drMehta.id, createdAt: at(day(done - int(10, 45)), 18) } });
        if (brand) await prisma.implant.create({ data: {
          clinicId: C, surgeryCaseId: sc.id, component: brand.component, brand: brand.brand, model: brand.model, size: brand.size,
          lotNumber: `${brand.brand.slice(0, 2).toUpperCase()}${int(100000, 999999)}`, createdById: assistant.id, createdAt: at(surgeryDay, 16) } });
        for (const f of FOLLOW_UP_SCHEDULE) {
          const due = day(done + f.days);
          const past = due.getTime() < TODAY.getTime();
          await prisma.followUp.create({ data: {
            clinicId: C, surgeryCaseId: sc.id, patientId: p.id, kind: f.kind, dueOn: due,
            status: past ? (rand() > 0.12 ? "DONE" : "MISSED") : "DUE", createdById: drMehta.id, createdAt: at(surgeryDay, 18) } });
        }
        const oxford = h.proc === "TKR" ? "OKS" : h.proc === "THR" ? "OHS" : null;
        for (const w of WINDOWS) {
          const when = day(done + w.d);
          if (when.getTime() >= TODAY.getTime()) continue;
          const answered = w.k === "pre" || rand() > 0.2; // some patients don't reply
          await prisma.outcomeRequest.create({ data: {
            clinicId: C, patientId: p.id, surgeryCaseId: sc.id, instrument: oxford ?? "QUICK", channel: w.k === "pre" ? "IN_CLINIC" : "WHATSAPP",
            tokenHash: randomBytes(32).toString("hex"), expiresAt: day(done + w.d + 14), completedAt: answered ? when : null,
            createdById: "system:reminders", createdAt: at(day(done + w.d - 1), 9) } });
          if (!answered) continue;
          const [a, b] = (oxford ? OXFORD : PAIN)[w.k];
          const raw = int(a, b) + (oxford ? (brand?.delta ?? 0) : 0);
          await prisma.outcomeScore.create({ data: {
            clinicId: C, patientId: p.id, surgeryCaseId: sc.id, instrument: oxford ?? "QUICK",
            score: Math.max(0, Math.min(oxford ? 48 : 10, raw)), answers: {}, recordedOn: when, createdById: "patient-link:seed" } });
        }
      }
    }
  }

  const counts = {
    patients: await prisma.patient.count(), encounters: await prisma.encounter.count(), appointments: await prisma.appointment.count(),
    surgeryCases: await prisma.surgeryCase.count(), implants: await prisma.implant.count(), followUps: await prisma.followUp.count(),
    imaging: await prisma.imagingStudy.count(), drugSets: await prisma.drugSet.count(),
    receipts: await prisma.receipt.count(), futureBookings: await prisma.appointment.count({ where: { date: { gt: TODAY } } }),
  };
  console.log("[seed] done", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
