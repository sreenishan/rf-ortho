# RF Health Ortho — Phase 0 proposal (for approval)

Scope: P0 only, per `RF-Health-Ortho-Clinic-MVP-Plan.md`. Nothing from "What to leave out" (no OT scheduling, wards, pharmacy, claims, PACS/DICOM, lab integrations, WHO checklist/anaesthesia record, AI).

---

## 1. Stack decisions

| Concern | Choice | Note |
|---|---|---|
| App | Next.js (App Router, latest stable) + TypeScript strict + Tailwind v4 + shadcn/ui | PWA via `app/manifest.ts` + a small service worker (app shell cache only — no patient data cached offline) |
| DB | Postgres + Prisma (driver adapter `@prisma/adapter-pg`) | camelCase in TS, snake_case in DB via `@map` |
| Tenancy | Prisma client extension `forClinic(session)` injects `clinicId` into every query and throws if a model is queried without it | Postgres RLS can be layered on later |
| Audit | Same extension writes CREATE/UPDATE/DELETE rows; loaders call `audit.view()` explicitly for patient reads | `audit_log` is append-only (DB trigger blocks UPDATE/DELETE) |
| Soft delete | `deletedAt` on every clinical table; extension filters it out; no hard deletes anywhere | |
| Auth | Own lightweight session: signed, httpOnly JWT cookie (`jose`); `OtpProvider` adapter with `MockOtpProvider` (OTP shown in dev console / fixed `123456`) | Swap for MSG91/managed auth later |
| Roles | `DOCTOR` all; `ASSISTANT` queue, vitals, imaging upload, checklist, implants, drafts (cannot sign/advise surgery); `FRONT_DESK` registration, ABHA, queue, appointments, demographics only (no clinical notes) | Enforced server-side in every action |
| Validation | zod schemas shared by forms and server actions | |
| Files | `StorageAdapter` → `LocalDiskStorage` (dev, `./storage`) / `S3Storage` (Mumbai bucket); served only via short-lived signed URLs with opaque keys | |
| PDF | HTML → PDF with Playwright Chromium (server-side) | Chosen over react-pdf because Hindi (Devanagari) conjuncts render correctly only with a real text shaper. Fonts: Inter + Noto Sans Devanagari |
| WhatsApp | `WhatsAppAdapter` → `MockWhatsApp` (writes to an in-app "Outbox" view) | Gupshup/Interakt/Meta Cloud later |
| ABDM | `AbhaAdapter` (M1: create via Aadhaar/mobile OTP, verify, link) → `MockAbha`; `fhir/` bundle builders (OPConsult, Prescription, OpNote as R4 `Bundle`) behind `HipAdapter` → mock | Builders are real code, validated against R4 shapes in tests |
| Clinical content | Templates, special tests, fracture classifications, procedures, op-note templates, ICD-10 ortho subset, drug list = versioned TS/JSON in `src/clinical/`; encounter stores `templateId` + `templateVersion` + `answers` JSON | Templates change weekly without migrations |
| Tests | Vitest (zod, FHIR builders, scoping), Playwright (full flow at 375/768/1024/1440/1920/3840) | |

---

## 2. Folder structure

```
rf-health-ortho/
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed/                     index.ts, patients.ts, encounters.ts, surgeries.ts, xray-placeholders.ts
├─ public/                      icons/, fonts/, xray-placeholders/
├─ storage/                     (dev file store, gitignored)
├─ src/
│  ├─ app/
│  │  ├─ (auth)/login/
│  │  ├─ (app)/                 layout.tsx = AppShell (bottom tabs <768 · icon rail 768–1279 · full sidebar ≥1280)
│  │  │  ├─ today/
│  │  │  ├─ patients/           page (list) · new/ · [patientId]/ (timeline) · [patientId]/imaging/compare/
│  │  │  ├─ consult/[encounterId]/
│  │  │  ├─ surgeries/          page (kanban) · [caseId]/ (checklist · consent · op note · implants · follow-ups)
│  │  │  ├─ outbox/             mock WhatsApp messages
│  │  │  └─ settings/           clinic · letterhead · favourites · templates · users
│  │  ├─ display/               Clinic Display (kiosk): queue/ · ot-board/
│  │  ├─ api/                   files/[...key] (signed) · pdf/[kind]/[id] · display/feed
│  │  ├─ manifest.ts
│  │  └─ globals.css            imports styles/tokens.css
│  ├─ components/
│  │  ├─ ui/                    shadcn primitives (button, sheet, dialog, command, toast…)
│  │  ├─ shell/                 AppShell, BottomTabs, Sidebar, CommandPalette, ResponsiveSheet
│  │  ├─ patterns/              ChipGroup, SegmentedSide, StatTile, EmptyState, Skeletons, UndoToast, CardList/DataTable
│  │  ├─ clinical/              BodyDiagram, RegionPicker, RomInput, SpecialTestChips, NeuroVascular,
│  │  │                         FracturePicker, IcdSearch, RxEditor, DrugSetPicker
│  │  ├─ imaging/               Uploader, ImageViewer (pinch/scroll zoom, pan), CompareView
│  │  └─ surgery/               Board, CaseCard, Checklist, ImplantForm, FollowUpTimeline
│  ├─ features/                 per-module server code: actions.ts, queries.ts, schema.ts (zod)
│  │  └─ patients/ appointments/ encounters/ imaging/ surgery/ settings/ display/
│  ├─ clinical/                 templates/{knee,hip,shoulder,spine,hand-wrist,foot-ankle,trauma}.ts,
│  │                            special-tests.ts, fracture-classifications.ts, icd10-ortho.json,
│  │                            procedures.ts, op-note-templates/, consent-texts/{en,hi}/, drugs.json
│  ├─ adapters/
│  │  ├─ storage/  whatsapp/  otp/  pdf/
│  │  └─ abdm/     abha/ (M1) · fhir/ (R4 builders) · hip/ (M2)
│  ├─ lib/                      db.ts (scoped client), auth/, audit.ts, rbac.ts, env.ts, dates.ts (IST)
│  ├─ pdf-templates/            prescription, consent, op-note (HTML + letterhead partial)
│  └─ styles/tokens.css
├─ tests/                       unit/ · e2e/
├─ docs/
└─ README.md
```

---

## 3. Prisma schema

12 plan entities + 3 supporting tables, each called out:
- **AuditLog** (required by the brief)
- **FollowUp** (auto schedule needs querying "due this week" and reminder de-dupe)
- **DrugSet** (doctor favourite drug sets, editable in Settings)

Investigations live on Prescription (they print on the Rx). The pre-op checklist is JSON on SurgeryCase (status per item).

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

// ───────────── Enums ─────────────
enum Role              { DOCTOR ASSISTANT FRONT_DESK }
enum Sex               { MALE FEMALE OTHER }
enum Side              { LEFT RIGHT BILATERAL NOT_APPLICABLE }
enum Region            { KNEE HIP SHOULDER SPINE HAND_WRIST FOOT_ANKLE TRAUMA }
enum AppointmentKind   { WALK_IN SCHEDULED FOLLOW_UP }
enum AppointmentStatus { BOOKED WAITING IN_CONSULT DONE NO_SHOW CANCELLED }
enum EncounterStatus   { DRAFT SIGNED }
enum Modality          { XRAY MRI CT USG REPORT PHOTO OTHER }
enum ImagingPhase      { PRE_OP POST_OP WEEK_6 MONTH_3 MONTH_6 YEAR_1 OTHER }
enum SurgeryStatus     { ADVISED PRE_OP SCHEDULED DONE FOLLOW_UP CLOSED CANCELLED }
enum FollowUpKind      { SUTURE_REMOVAL WEEK_6 MONTH_3 MONTH_6 YEAR_1 }
enum FollowUpStatus    { DUE REMINDED DONE MISSED }
enum AuditAction       { CREATE UPDATE VIEW SOFT_DELETE PRINT SHARE EXPORT LOGIN }

// ───────────── Tenancy & people ─────────────
model Clinic {
  id         String   @id @default(cuid())
  name       String
  address    String
  phone      String?
  email      String?
  hfrId      String?  @map("hfr_id")
  letterhead Json     // { logoKey, headerLines[], footer, accentHex, showSignature }
  settings   Json     @default("{}") // { tokenPrefix, opdHours, defaultFollowUpDays, templateOverrides }
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  users        User[]
  patients     Patient[]
  appointments Appointment[]
  encounters   Encounter[]
  diagnoses    Diagnosis[]
  prescriptions Prescription[]
  imaging      ImagingStudy[]
  surgeryCases SurgeryCase[]
  opNotes      OpNote[]
  implants     Implant[]
  outcomes     OutcomeScore[]
  followUps    FollowUp[]
  drugSets     DrugSet[]
  auditLogs    AuditLog[]
  @@map("clinics")
}

model User {
  id             String    @id @default(cuid())
  clinicId       String    @map("clinic_id")
  name           String
  mobile         String    @unique            // OTP login key
  email          String?
  role           Role
  hprId          String?   @map("hpr_id")      // doctors
  registrationNo String?   @map("registration_no") // State Medical Council no., printed on Rx
  qualifications String?
  signatureKey   String?   @map("signature_key")
  preferences    Json      @default("{}")      // favourite chips, diagnoses, investigations, default region
  active         Boolean   @default(true)
  createdAt      DateTime  @default(now()) @map("created_at")
  createdById    String?   @map("created_by")
  updatedAt      DateTime  @updatedAt @map("updated_at")
  deletedAt      DateTime? @map("deleted_at")

  clinic Clinic @relation(fields: [clinicId], references: [id])
  @@index([clinicId])
  @@map("users")
}

model Patient {
  id                  String    @id @default(cuid())
  clinicId            String    @map("clinic_id")
  uhid                String                        // clinic-scoped, e.g. RFO-000123
  name                String
  dob                 DateTime? @db.Date
  dobIsEstimated      Boolean   @default(false) @map("dob_is_estimated") // "age 54" entry
  sex                 Sex
  mobile              String                        // key for lookup; NOT unique (families share numbers)
  altMobile           String?   @map("alt_mobile")
  address             String?
  city                String?
  pincode             String?
  preferredLanguage   String    @default("en") @map("preferred_language") // en | hi
  abhaNumber          String?   @map("abha_number")
  abhaAddress         String?   @map("abha_address")
  abhaLinkedAt        DateTime? @map("abha_linked_at")
  // DPDP consent capture
  consentNoticeVersion String?  @map("consent_notice_version")
  consentTreatment    Boolean   @default(false) @map("consent_treatment")
  consentDataProcessing Boolean @default(false) @map("consent_data_processing")
  consentWhatsApp     Boolean   @default(false) @map("consent_whatsapp")
  consentAbdmSharing  Boolean   @default(false) @map("consent_abdm_sharing")
  consentCapturedAt   DateTime? @map("consent_captured_at")
  consentCapturedById String?   @map("consent_captured_by")
  createdAt           DateTime  @default(now()) @map("created_at")
  createdById         String    @map("created_by")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  deletedAt           DateTime? @map("deleted_at")

  clinic       Clinic         @relation(fields: [clinicId], references: [id])
  appointments Appointment[]
  encounters   Encounter[]
  imaging      ImagingStudy[]
  surgeryCases SurgeryCase[]
  outcomes     OutcomeScore[]
  followUps    FollowUp[]

  @@unique([clinicId, uhid])
  @@unique([clinicId, abhaNumber])
  @@index([clinicId, mobile])
  @@index([clinicId, name])
  @@map("patients")
}

// ───────────── Front desk ─────────────
model Appointment {
  id          String            @id @default(cuid())
  clinicId    String            @map("clinic_id")
  patientId   String            @map("patient_id")
  doctorId    String            @map("doctor_id")
  date        DateTime          @db.Date          // IST calendar day
  slotAt      DateTime?         @map("slot_at")
  tokenNo     Int               @map("token_no")
  kind        AppointmentKind
  status      AppointmentStatus @default(BOOKED)
  reason      String?
  checkedInAt DateTime?         @map("checked_in_at")
  calledAt    DateTime?         @map("called_at")
  completedAt DateTime?         @map("completed_at")
  createdAt   DateTime          @default(now()) @map("created_at")
  createdById String            @map("created_by")
  updatedAt   DateTime          @updatedAt @map("updated_at")
  deletedAt   DateTime?         @map("deleted_at")

  clinic    Clinic     @relation(fields: [clinicId], references: [id])
  patient   Patient    @relation(fields: [patientId], references: [id])
  encounter Encounter?
  followUp  FollowUp?

  @@unique([clinicId, doctorId, date, tokenNo])
  @@index([clinicId, date, status])
  @@map("appointments")
}

// ───────────── Consult ─────────────
model Encounter {
  id              String          @id @default(cuid())
  clinicId        String          @map("clinic_id")
  patientId       String          @map("patient_id")
  doctorId        String          @map("doctor_id")
  appointmentId   String?         @unique @map("appointment_id")
  date            DateTime        @default(now())
  chiefComplaint  String?         @map("chief_complaint")
  region          Region?
  side            Side?
  templateId      String          @map("template_id")      // e.g. "knee"
  templateVersion Int             @map("template_version")
  answers         Json            @default("{}")           // ROM, special tests, NV status… (zod-validated per template)
  bodyMarks       Json            @default("[]") @map("body_marks") // [{ view, x, y, side, label }]
  vitals          Json?
  notes           String?
  status          EncounterStatus @default(DRAFT)
  signedAt        DateTime?       @map("signed_at")
  createdAt       DateTime        @default(now()) @map("created_at")
  createdById     String          @map("created_by")
  updatedAt       DateTime        @updatedAt @map("updated_at")
  deletedAt       DateTime?       @map("deleted_at")

  clinic       Clinic         @relation(fields: [clinicId], references: [id])
  patient      Patient        @relation(fields: [patientId], references: [id])
  appointment  Appointment?   @relation(fields: [appointmentId], references: [id])
  diagnoses    Diagnosis[]
  prescription Prescription?
  imaging      ImagingStudy[]
  advisedCases SurgeryCase[]

  @@index([clinicId, patientId, date])
  @@map("encounters")
}

model Diagnosis {
  id                   String    @id @default(cuid())
  clinicId             String    @map("clinic_id")
  encounterId          String    @map("encounter_id")
  icd10Code            String    @map("icd10_code")
  icd10Label           String    @map("icd10_label")
  side                 Side?
  classificationSystem String?   @map("classification_system") // AO_OTA | SCHATZKER | GARDEN | NEER | WEBER
  classificationCode   String?   @map("classification_code")   // e.g. "II", "31-B2"
  isPrimary            Boolean   @default(false) @map("is_primary")
  createdAt            DateTime  @default(now()) @map("created_at")
  createdById          String    @map("created_by")
  deletedAt            DateTime? @map("deleted_at")

  clinic    Clinic    @relation(fields: [clinicId], references: [id])
  encounter Encounter @relation(fields: [encounterId], references: [id])
  @@index([clinicId, encounterId])
  @@map("diagnoses")
}

model Prescription {
  id             String    @id @default(cuid())
  clinicId       String    @map("clinic_id")
  encounterId    String    @unique @map("encounter_id")
  items          Json      @default("[]") // [{ drug, form, strength, dose, frequency, timing, durationDays, instructions }]
  investigations Json      @default("[]") // [{ name, note }]
  advice         String?
  followUpOn     DateTime? @db.Date @map("follow_up_on")
  drugSetIds     String[]  @map("drug_set_ids")
  printedAt      DateTime? @map("printed_at")
  sharedAt       DateTime? @map("shared_at")  // WhatsApp
  createdAt      DateTime  @default(now()) @map("created_at")
  createdById    String    @map("created_by")
  updatedAt      DateTime  @updatedAt @map("updated_at")
  deletedAt      DateTime? @map("deleted_at")

  clinic    Clinic    @relation(fields: [clinicId], references: [id])
  encounter Encounter @relation(fields: [encounterId], references: [id])
  @@map("prescriptions")
}

model DrugSet {   // supporting: doctor favourites
  id             String    @id @default(cuid())
  clinicId       String    @map("clinic_id")
  ownerId        String?   @map("owner_id") // null = shared across clinic
  name           String                      // "Post-TKR pain", "Acute LBP"
  region         Region?
  items          Json                        // same shape as Prescription.items
  investigations Json      @default("[]")
  advice         String?
  usageCount     Int       @default(0) @map("usage_count")
  createdAt      DateTime  @default(now()) @map("created_at")
  createdById    String    @map("created_by")
  updatedAt      DateTime  @updatedAt @map("updated_at")
  deletedAt      DateTime? @map("deleted_at")

  clinic Clinic @relation(fields: [clinicId], references: [id])
  @@index([clinicId, ownerId])
  @@map("drug_sets")
}

// ───────────── Imaging ─────────────
model ImagingStudy {
  id            String       @id @default(cuid())
  clinicId      String       @map("clinic_id")
  patientId     String       @map("patient_id")
  encounterId   String?      @map("encounter_id")
  surgeryCaseId String?      @map("surgery_case_id")
  modality      Modality     @default(XRAY)
  region        Region
  side          Side
  takenOn       DateTime     @db.Date @map("taken_on")
  phase         ImagingPhase @default(OTHER)
  view          String?      // AP, Lateral, Skyline…
  files         Json         // [{ key, mime, bytes, width, height, pages }]
  annotations   Json         @default("[]")  // P1 UI; column ready
  note          String?
  createdAt     DateTime     @default(now()) @map("created_at")
  createdById   String       @map("created_by")
  deletedAt     DateTime?    @map("deleted_at")

  clinic      Clinic       @relation(fields: [clinicId], references: [id])
  patient     Patient      @relation(fields: [patientId], references: [id])
  encounter   Encounter?   @relation(fields: [encounterId], references: [id])
  surgeryCase SurgeryCase? @relation(fields: [surgeryCaseId], references: [id])
  @@index([clinicId, patientId, region, takenOn])
  @@map("imaging_studies")
}

// ───────────── Surgery tracker ─────────────
model SurgeryCase {
  id                 String        @id @default(cuid())
  clinicId           String        @map("clinic_id")
  patientId          String        @map("patient_id")
  surgeonId          String        @map("surgeon_id")
  advisedEncounterId String?       @map("advised_encounter_id")
  procedureCode      String        @map("procedure_code") // TKR | THR | ACL_RECON | ARTHROSCOPY | ORIF_PLATE | ORIF_NAIL | SPINE_FIXATION | OTHER
  procedureName      String        @map("procedure_name")
  side               Side
  indication         String?
  hospital           String
  plannedDate        DateTime?     @db.Date @map("planned_date")
  actualDate         DateTime?     @db.Date @map("actual_date")
  estimateInr        Int?          @map("estimate_inr")
  status             SurgeryStatus @default(ADVISED)
  statusChangedAt    DateTime      @default(now()) @map("status_changed_at")
  boardOrder         Float         @default(0) @map("board_order")
  checklist          Json          // [{ key, group: investigations|fitness|consent|insurance, label, status: PENDING|DONE|NA, note, fileKey, updatedAt, updatedBy }]
  consentLanguage    String?       @map("consent_language") // en | hi
  consentSignedAt    DateTime?     @map("consent_signed_at")
  consentFileKey     String?       @map("consent_file_key") // scanned signed copy
  notes              String?
  createdAt          DateTime      @default(now()) @map("created_at")
  createdById        String        @map("created_by")
  updatedAt          DateTime      @updatedAt @map("updated_at")
  deletedAt          DateTime?     @map("deleted_at")

  clinic          Clinic         @relation(fields: [clinicId], references: [id])
  patient         Patient        @relation(fields: [patientId], references: [id])
  advisedEncounter Encounter?    @relation(fields: [advisedEncounterId], references: [id])
  opNote          OpNote?
  implants        Implant[]
  imaging         ImagingStudy[]
  followUps       FollowUp[]
  outcomes        OutcomeScore[]

  @@index([clinicId, status])
  @@index([clinicId, plannedDate])
  @@map("surgery_cases")
}

model OpNote {
  id              String    @id @default(cuid())
  clinicId        String    @map("clinic_id")
  surgeryCaseId   String    @unique @map("surgery_case_id")
  templateId      String    @map("template_id")      // tkr | thr | acl | arthroscopy | orif_plate | orif_nail | spine_fixation
  templateVersion Int       @map("template_version")
  answers         Json      @default("{}")           // approach, tourniquet time, findings…
  findings        String?
  steps           String?
  complications   String?
  postOpPlan      String?   @map("post_op_plan")
  signedAt        DateTime? @map("signed_at")
  createdAt       DateTime  @default(now()) @map("created_at")
  createdById     String    @map("created_by")
  updatedAt       DateTime  @updatedAt @map("updated_at")
  deletedAt       DateTime? @map("deleted_at")

  clinic      Clinic      @relation(fields: [clinicId], references: [id])
  surgeryCase SurgeryCase @relation(fields: [surgeryCaseId], references: [id])
  @@map("op_notes")
}

model Implant {
  id              String    @id @default(cuid())
  clinicId        String    @map("clinic_id")
  surgeryCaseId   String    @map("surgery_case_id")
  component       String?   // femoral, tibial tray, insert, plate, screw…
  brand           String
  model           String
  size            String
  lotNumber       String    @map("lot_number")
  serialNumber    String?   @map("serial_number")
  stickerPhotoKey String?   @map("sticker_photo_key")
  createdAt       DateTime  @default(now()) @map("created_at")
  createdById     String    @map("created_by")
  deletedAt       DateTime? @map("deleted_at")

  clinic      Clinic      @relation(fields: [clinicId], references: [id])
  surgeryCase SurgeryCase @relation(fields: [surgeryCaseId], references: [id])
  @@index([clinicId, brand, model])   // future: outcome per implant
  @@index([clinicId, lotNumber])      // recall lookup
  @@map("implants")
}

model FollowUp {  // supporting: auto schedule
  id             String         @id @default(cuid())
  clinicId       String         @map("clinic_id")
  surgeryCaseId  String         @map("surgery_case_id")
  patientId      String         @map("patient_id")
  kind           FollowUpKind
  dueOn          DateTime       @db.Date @map("due_on")
  status         FollowUpStatus @default(DUE)
  reminderSentAt DateTime?      @map("reminder_sent_at")
  appointmentId  String?        @unique @map("appointment_id")
  createdAt      DateTime       @default(now()) @map("created_at")
  createdById    String         @map("created_by")
  updatedAt      DateTime       @updatedAt @map("updated_at")

  clinic      Clinic       @relation(fields: [clinicId], references: [id])
  surgeryCase SurgeryCase  @relation(fields: [surgeryCaseId], references: [id])
  patient     Patient      @relation(fields: [patientId], references: [id])
  appointment Appointment? @relation(fields: [appointmentId], references: [id])

  @@unique([surgeryCaseId, kind])
  @@index([clinicId, dueOn, status])
  @@map("follow_ups")
}

model OutcomeScore { // table per plan; UI is P1
  id            String    @id @default(cuid())
  clinicId      String    @map("clinic_id")
  patientId     String    @map("patient_id")
  surgeryCaseId String?   @map("surgery_case_id")
  instrument    String    // VAS | OKS | OHS | KOOS | DASH
  score         Float
  answers       Json
  recordedOn    DateTime  @db.Date @map("recorded_on")
  createdAt     DateTime  @default(now()) @map("created_at")
  createdById   String    @map("created_by")
  deletedAt     DateTime? @map("deleted_at")

  clinic      Clinic       @relation(fields: [clinicId], references: [id])
  patient     Patient      @relation(fields: [patientId], references: [id])
  surgeryCase SurgeryCase? @relation(fields: [surgeryCaseId], references: [id])
  @@index([clinicId, patientId])
  @@map("outcome_scores")
}

// ───────────── Audit ─────────────
model AuditLog {  // append-only; UPDATE/DELETE blocked by trigger
  id        BigInt      @id @default(autoincrement())
  clinicId  String      @map("clinic_id")
  actorId   String?     @map("actor_id")
  action    AuditAction
  entity    String                      // "Patient", "Encounter"…
  entityId  String      @map("entity_id")
  patientId String?     @map("patient_id") // answers "who accessed this patient?"
  diff      Json?                         // { field: [before, after] } for UPDATE
  ip        String?
  userAgent String?     @map("user_agent")
  createdAt DateTime    @default(now()) @map("created_at")

  clinic Clinic @relation(fields: [clinicId], references: [id])
  @@index([clinicId, patientId, createdAt])
  @@index([clinicId, entity, entityId])
  @@map("audit_log")
}
```

---

## 4. Design tokens

**Direction:** calm and clinical, like Linear's restraint plus Apple Health's warmth. One accent colour (**deep teal**). Red, amber and green appear only for clinical status. Borders separate surfaces; shadows are used only on floating layers.

### Colour (all text pairs meet WCAG AA)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#FAFAF8` | `#0B0F14` | App background (warm off-white / ink) |
| `--surface` | `#FFFFFF` | `#11161D` | Cards, sheets |
| `--surface-2` | `#F3F4F1` | `#18202A` | Inset areas, chip idle, table stripes |
| `--border` | `#E4E6E1` | `#243040` | Hairlines, card borders |
| `--border-strong` | `#CBD0CA` | `#33415A` | Inputs, dividers that matter |
| `--text` | `#0F172A` | `#E7ECF2` | Primary text (slate-900) |
| `--text-muted` | `#475569` | `#A3AEBD` | Secondary |
| `--text-subtle` | `#64748B` | `#7C899B` | Metadata (≥4.5:1 on bg) |
| `--accent` | `#0F766E` | `#2DD4BF` | Primary actions, selected chips, focus |
| `--accent-hover` | `#115E59` | `#5EEAD4` | |
| `--accent-subtle` | `#E6F2F0` | `#0F2E2B` | Selected chip bg, active nav |
| `--accent-fg` | `#FFFFFF` | `#042F2E` | Text on accent |
| `--focus-ring` | `#0F766E` @ 2px + 2px offset | `#5EEAD4` | Always visible on keyboard focus |
| `--danger` / `-subtle` | `#B42318` / `#FDECEA` | `#F97066` / `#3A1513` | Red flags, NV deficit, overdue |
| `--warning` / `-subtle` | `#B54708` / `#FEF3E2` | `#FDB022` / `#35240A` | Pending checklist, due today |
| `--success` / `-subtle` | `#067647` / `#E7F6EC` | `#47CD89` / `#0C2B1C` | Done, cleared fitness, intact NV |
| `--info` | uses `--text-muted` | | No 4th hue (keeps the palette disciplined) |

Clinic Display (TV) uses its own high-contrast set: `#05080C` background, `#FFFFFF` text, `#2DD4BF` accent, status colours at full saturation, with a minimum contrast of 7:1.

### Typography
- **Inter** (variable, self-hosted via `next/font`) with `cv11` and `ss01`. **Noto Sans Devanagari** for Hindi. **JetBrains Mono** only for codes (ICD-10, lot numbers).
- `font-variant-numeric: tabular-nums` on vitals, ROM, scores, tokens, dates and tables (`.num` utility).

| Token | Size (fluid) | Line height | Weight | Use |
|---|---|---|---|---|
| `text-caption` | 13px | 18 | 500 | Overlines and badges only. Never body text |
| `text-sm` | 14px (≥768px) / 15px (mobile) | 20 | 400 | Metadata |
| `text-base` | `clamp(16px, 15.4px + 0.15vw, 17px)` | 1.5 | 400 | Body. Never below 16px on mobile |
| `text-lg` | `clamp(17px, 16px + 0.3vw, 19px)` | 1.45 | 500 | Card titles |
| `text-xl` | `clamp(19px, 17px + 0.5vw, 22px)` | 1.35 | 600 | Section headings |
| `text-2xl` | `clamp(22px, 19px + 0.8vw, 28px)` | 1.25 | 600 | Page titles, patient name |
| `text-3xl` | `clamp(28px, 22px + 1.4vw, 36px)` | 1.15 | 650 | Dashboard stat numbers |
| `text-display` | `clamp(48px, 2px + 3.2vw, 128px)` | 1.05 | 700 | Clinic Display tokens (readable at 3–5 m) |

Letter-spacing is −0.01em at xl and above, and 0.04em uppercase for captions.

### Spacing, shape, motion
- **Spacing (8-pt):** `1`=4 (hairline only) · `2`=8 · `3`=12 · `4`=16 · `6`=24 · `8`=32 · `12`=48 · `16`=64. Page gutter is `clamp(16px, 3vw, 40px)`. Card padding is 16 on mobile and 24 from 768px up.
- **Radius:** card 12 · input/button 10 · small 8 · chip/pill full.
- **Elevation:** level 0 = border only (default); level 1 (popover/sheet) = `0 8px 24px -8px rgb(15 23 42 / .12)` + border; dark mode uses a lighter surface instead of a shadow.
- **Controls:** minimum height 44px on `(pointer: coarse)` and 36px on fine pointers. Chips are 40/36 with 8px gaps.
- **Motion:** `--dur-fast: 150ms`, `--dur: 200ms`, `--ease: cubic-bezier(.2,.8,.2,1)`. Animations cover transform and opacity only. `prefers-reduced-motion` sets every duration to 0ms.
- **Reading width:** forms max 720px; the consult centre pane max 760px; the whole app shell max 1920px, centred.
- **Hover:** only inside `@media (hover:hover) and (pointer:fine)`.
- **Safe areas:** `env(safe-area-inset-*)` on the bottom tab bar, sticky action bar and sheets; `interactive-widget=resizes-content` so the on-screen keyboard doesn't cover inputs.

### Breakpoints
| Name | Min width | Shell |
|---|---|---|
| (base) | 0 | Bottom tabs (Today · Patients · Surgeries · More), full-screen sheets, sticky action button |
| `md` | 768 | Collapsible icon rail; consult in 2 panes |
| `lg` | 1280 | Full sidebar; ⌘K prominent |
| `xl` | 1600 | Consult in 3 panes (timeline / exam / Rx preview) |
| `tv` | 2560 | `/display` kiosk mode only. The app itself stays capped at 1920 and centred |

---

## 5. Phase plan (each ends with run → fix → summary)

0. Scaffold, tokens, shell (bottom tabs / rail / sidebar), auth + roles, scoped Prisma + audit, seed
1. Today dashboard
2. Registration + ABHA (mock) + DPDP consent notice
3. Patient profile timeline
4. Consult screen (templates, body diagram, chips, fracture picker, ICD-10, Rx + drug sets, PDF, WhatsApp mock, Advise surgery)
5. Imaging upload + compare
6. Surgery tracker (board, checklist, consent PDF EN/HI, op notes, implants, follow-ups)
7. Settings
8. Clinic Display
9. End-to-end Playwright pass at all 6 widths × light/dark, then README
