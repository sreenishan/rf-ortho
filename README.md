# RF Health Ortho

A premium orthopaedic EMR and surgery case tracker for 1–3 doctor clinics in India.
Scope and priorities live in `RF-Health-Ortho-Clinic-MVP-Plan.md` (P0 only); the approved schema, tokens and
structure are in [`docs/phase-0-proposal.md`](docs/phase-0-proposal.md).

## Quick start (Windows, macOS, Linux)

Requirements: **Node.js 22+** and npm. No Postgres or Docker install is needed for development.

```bash
npm install
```

```bash
npx playwright install chromium-headless-shell   # one-time, ~120 MB: renders PDFs (Hindi needs a real text shaper)
```

```bash
npm run db                  # terminal 1: embedded Postgres on localhost:5439 (data in ./.pgdata)
```

```bash
npx prisma migrate deploy && npm run db:seed   # terminal 2, first run only
npm run dev:next                               # http://localhost:3000
```

Or run both together with `npm run dev`, which starts embedded Postgres and then Next.js.

### Signing in

The login screen lists demo accounts in development. OTP delivery is mocked: the code is always **123456**.

| User | Mobile | Role |
|---|---|---|
| Dr. Arjun Mehta | 9800000001 | Doctor (knee / arthroplasty) |
| Dr. Kavya Iyer | 9800000002 | Doctor (spine) |
| Pooja Shinde | 9800000003 | Assistant |
| Rahul Patil | 9800000004 | Front desk |

### Demo data

`npm run db:seed` wipes and recreates: 1 clinic, 2 doctors, 1 assistant, 1 front-desk user, 40 patients,
80 visits across all regions, today’s token queue (12 tokens), 10 surgery cases spanning every stage, implants with
sticker photos, auto follow-ups, 8 favourite drug sets and ~50 X-ray placeholder images. Dates are relative to the
day you seed, so the dashboard always looks live. All X-rays are synthetic drawings watermarked “DEMO IMAGE”.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Embedded Postgres + Next.js dev server |
| `npm run db` | Embedded Postgres only |
| `npm run dev:next` | Next.js only (use with your own `DATABASE_URL`) |
| `npm run db:migrate` | Create/apply a migration after editing `prisma/schema.prisma` |
| `npm run db:seed` | Reset demo data |
| `npm run db:seed:history` | Reset demo data plus a year of closed cases for the dashboard |
| `npm run typecheck` / `npm run lint` | Type and lint checks |
| `npm test` | Unit tests (Vitest): FHIR, schemas, storage, clinic scoping, audit |
| `npm run test:e2e` / `npm run test:sweep` / `npm run test:a11y` | Browser tests against a running server (see Testing) |
| `npm run test:otp` | MSG91 login end to end against a fake MSG91 API (starts its own server on :3105; needs a build) |
| `npm run test:uploads` | Direct browser → storage uploads end to end against a fake S3 (starts its own server on :3106; needs a build) |
| `npm run test:auth` | Doctor username sign-in, registration, email verification, admin approval / rejection / suspension, forgot + reset password end to end (22 checks) against a fake Resend (own server on :3107; needs a build) |
| `npm run otp:test -- 98XXXXXXXX` | Go-live check: send a real MSG91 code to a staff phone and verify it |
| `npm run clinic:create -- …` | Create the real clinic and its first doctor on a fresh database (see DEPLOY-VERCEL.md) |
| `npm run db:check` | Test the database connection (TLS, migrations, row-level security) before deploying |
| `npm run backup:setup` | One-time: clinic-owned encrypted production backup on this PC (key goes to your password manager, never printed); nightly via `scripts\backup-prod.cmd` in Task Scheduler |
| `npm run backup:files` | Encrypted copy of the patient files (X-rays, logos, implant stickers) in `<BACKUP_DIR>/files`. Only new files are downloaded. Runs nightly after the database backup |
| `npm run restore:files -- --to-dir <dir>` | Decrypt the file backup into a folder (checks every SHA-256). `--to-bucket --yes-overwrite-bucket` uploads it to `S3_BUCKET` instead (skips files already there unless `--force`) |
| `npm run admin:create -- prod` | Create a platform admin (approves doctor registrations at /admin). The only way to make one; password asked hidden |
| `npm run seed:staging` | Wipe STAGING and load the demo clinic (images to the staging bucket); refuses the production project |
| `npm run db:connect -- staging "<pooler string>" <ca.crt>` | Build both Supabase connection strings (password asked hidden), save to a git-ignored `.env.supabase-*` file and test them |
| `npm run backup` / `npm run restore` | Database + file backup, and restore into an empty DB (see Backups) |
| `npm run job:reminders` | Run today's follow-up reminders on a running server |

## Using a managed database instead

Set `DATABASE_URL` in `.env` to a Mumbai-region Postgres (Neon / Supabase `ap-south-1`, AWS RDS `ap-south-1`)
and run `npx prisma migrate deploy`. `npm run dev` skips the embedded DB automatically when the URL doesn’t point at
`localhost:5439`. The demo seed wipes every table, so it refuses any non-local database; for a throwaway staging
database run it with `SEED_ALLOW_WIPE=yes`.

## Architecture

- **Next.js 16 (App Router) + TypeScript + Tailwind v4 + shadcn/ui (Radix).** Cache Components are off; every
  screen is per-user and dynamic.
- **Prisma 7 + Postgres.** `src/lib/scoped-db.ts` wraps every query: it injects `clinic_id`, hides soft-deleted
  rows, blocks hard deletes and writes CREATE/UPDATE rows (with a field-level diff) to `audit_log`. Patient
  views are logged explicitly with `audit.view()`. A database trigger makes `audit_log` append-only.
- **Auth.** Signed httpOnly session cookie (`jose`) plus a pluggable `OtpProvider` (`src/adapters/otp`, mock now).
  Roles: doctor, assistant, front desk (`src/lib/rbac.ts`), enforced in every server action.
- **Clinical content as code** (`src/clinical/`): region templates, special tests, ICD-10 ortho subset, drugs and
  favourite sets, fracture classifications, procedures, checklists and the follow-up schedule. Encounters store
  `templateId + templateVersion + answers` JSON, so templates evolve without migrations.
- **Adapters** (`src/adapters/`): storage (local disk or S3), OTP (mock), WhatsApp (mock + Outbox), PDF (headless
  Chromium) and ABDM: ABHA M1 (mock) and M2 HIP (mock) with real FHIR R4 bundle builders.
- **Responsive shell:** bottom tabs on phones, icon rail on tablets, full sidebar on laptops, 3-pane layouts on
  ≥1600px, and a separate kiosk route (`/display`) for TVs. ⌘/Ctrl+K opens the command palette.

### Keyboard shortcuts

`Ctrl/⌘ K` or `/` search · `N` new patient · `G T` today · `G P` patients · `G S` surgeries · `G O` outbox ·
`[` collapse sidebar. In a consult: `D` diagnosis search · `M` add medicine · `Ctrl/⌘ P` print · `Ctrl/⌘ Enter` sign.

## Clinic Display (TV / kiosk)

Open `/display` on the TV or a stick PC browser, sign in once (a front-desk account is enough), pick a mode and tap **Full screen**.

- **Waiting-room queue** (`/display/queue`): now serving + next tokens per doctor, English and Hindi, refreshes every 4 s. Shows first name + surname initial only. **Sound on** enables a soft chime when a token is called (browsers need one tap first).
- **Staff surgery board** (`/display/ot`): today’s operations with checklist, consent and implants, the next 7 days, pre-op alerts and follow-up counts. For staff areas only.
- Keeps the screen awake (Wake Lock), hides controls after 4 s, shows *Reconnecting…* if the network drops and keeps the last data on screen.

## Appointments and fees (P1)

- **Book:** on a patient profile, use **⋯ → Book appointment** or the *Appointments & fees* card. Dates are quick picks,
  including the follow-up advised on the last prescription; the time is optional. The token for that day is reserved
  at booking. On the day, the patient appears on Today as *Booked* and the front desk checks them in.
- **Cancel:** from the card, with an undo toast.
- **Receipts:** finished tokens on Today get a **Receipt** button; patients can also get one from the profile card.
  - Fee chips come from **Settings → Clinic → Fees**, amounts are editable, and payment is Cash, UPI, Card or Other.
  - Numbers run per clinic and financial year (`2026-27/00042`). The amount is printed in words (lakh/crore).
  - The PDF is on the letterhead and marked as not a tax invoice, since consultations are GST-exempt. It can be sent
    on WhatsApp.
  - A wrong receipt is **voided with a reason**, never deleted, so the numbering has no gaps. Whoever issued it can
    void it the same day; a doctor can void it any time.
- **Today** shows *Collected today*, split by payment mode.

## Exercise handouts (P1)

- **Library:** 11 protocols with 39 exercises in English and Hindi, kept as code in `src/clinical/exercises.ts`. The
  protocols cover knee arthritis, ACL early rehab, after knee replacement, after hip replacement, frozen shoulder,
  rotator cuff, low back, neck, plantar fasciitis, ankle sprain and tennis elbow.
- **Pictures:** each exercise is drawn as SVG by a small pose renderer (`exercise-art.ts`): side-view figures,
  numbered start → finish panels and arrows. There are no image files to host or license.
- **In the consult:** the *Exercise handout* card suggests protocols from the diagnosis (ICD-10) and from operations
  already done (post-op rehab). The doctor can add any protocol and untick individual exercises.
  - The pages print after the prescription in the patient's language. Hindi comes first with the English name
    underneath, for family members.
  - They go out with the prescription on WhatsApp. *Print exercises only* reprints the handout on its own.
- **Versioning:** each choice is saved with the protocol version, so later content changes don't alter what an
  earlier patient was given.
- **Review:** see **Settings → Exercise handouts** (English/Hindi toggle). **Before pilots, the clinic's
  physiotherapist should sign off the wording and doses.**

## X-ray measurements (P1)

In the imaging viewer, doctors and assistants have four measuring tools:

- **Line.**
- **Angle:** 3 points, with the vertex in the middle.
- **Two-line angle:** Cobb-style, reported as the acute angle; for spine curves or alignment axes.
- **Calibrate:** draw over an object of known size (a 25 mm marker ball or a ruler) and enter its length. Lines on
  that image then show mm; until calibrated they show pixels and say so.

How they behave:

- **Drawing:** tap the points (pinch still zooms). Tap a measurement, or its chip under the image, to select it, then
  drag its handles. Delete has undo.
- **Display:** measurements follow zoom, pan and side-by-side compare. Brightness, contrast and invert don't affect
  them, and *Hide measurements* shows the clean film.
- **Storage:** saved on `ImagingStudy.annotations` in the image's own pixel coordinates, so values don't depend on
  screen or zoom. Changes are audited. If two people edit the same film at once, the last save wins.
- **Limits:** measurements are planning aids on photographed or exported films, not a certified PACS tool.
  Magnification and film photography both affect accuracy, which is why mm needs a calibration on each image.

## Outcome scores by link (P1)

- **When:** at the 6-week, 3-month, 6-month and 1-year follow-ups, the daily reminder job also sends the patient a
  questionnaire link on WhatsApp, once per follow-up and only with consent. On the surgery case, **Outcome scores**
  can also *Send on WhatsApp* at any time. *Fill in at clinic* opens the same form on the clinic tablet to hand to
  the patient.
- **The link:** a random, single-use token, valid for 14 days (1 day for in-clinic). Only its SHA-256 is stored, the
  Outbox shows it as “[private link]”, and the page shows just the first name and the clinic. It is answered once;
  reopening it shows “thank you”.
- **The form:** large buttons, an English/हिन्दी switch, and no login.
- **Results:** answers land as `OutcomeScore` rows on the case, shown as a trend (better always plotted upwards).
  Submissions are audited as made by the patient link.
- **Instruments:**
  - **Quick check** is built in, in English and Hindi: pain 0–10 (the headline score), difficulty 0–10, change since
    surgery and satisfaction. It is the clinic's own check-in, *not* a validated score.
  - **Oxford Knee/Hip Score and QuickDASH** are copyrighted, validated questionnaires. Their scoring is implemented and
    tested (including Oxford's two-missing-items rule), but their wording is not shipped. After licensing, add the
    official text and any official translation in `content/instruments/` (git-ignored; see the README there). They
    then become the defaults for TKR and THR.

## Complications and the surgeon dashboard (P1)

- **Complications** are recorded on each surgery case (*Complications → Record*). Each entry has:
  - a type from a short orthopaedic list: wound infection, deep infection, DVT/PE, stiffness, dislocation, nerve
    injury, fracture, implant failure, non-union, revision, readmission, medical, other;
  - major/minor (major = return to theatre, readmission, or changed the outcome);
  - the date and a short note.

  Removing an entry hides it with undo; it is never deleted, and every change is audited.
- **Dashboard** (`/dashboard`, doctors only; ⌘K or `G D`):
  - Filters: all surgeons or only mine; last 12 months or all time.
  - Headline numbers: operations (with the median wait from advice to surgery), complication rate (and major
    cases), follow-up attendance, and the share of WhatsApp questionnaires answered.
  - Bars for operations by procedure, 12-month volume, and complications by type, plus the latest complications
    linking to their cases.
  - **Outcomes by implant:** mean score per follow-up window (pre-op, 6 wk, 3 mo, 6 mo, 1 yr) for each case's main
    component (femoral component, cup, stem, plate, nail, fixation; not inserts, liners, heads or screws).
  - It shows no patient names. Numbers are computed in `src/features/dashboard/stats.ts`, which is unit-tested.
- **Demo data:** `npm run db:seed` keeps the specified 10 active cases. `npm run db:seed:history` adds 37 closed
  historical cases from the past year (implants, follow-ups, outcome scores, some complications), so the dashboard
  has something to show.

## Voice dictation (P1)

- **Where:** microphone buttons on the consult's private notes, prescription advice, and the op note's findings,
  steps and complications. **EN/हि** switches the dictation language, remembered on the device.
- **Spoken punctuation:** “full stop”, “comma”, “colon”, “new line”, “new paragraph”, and in Hindi “पूर्ण विराम”,
  “नई लाइन”. Text is appended to the field and saved by the normal autosave.
- **Privacy (Settings → Clinic → Voice dictation):**
  - **On-device only** is the default: the browser's on-device speech recognition (`processLocally`), so audio never
    leaves the computer. It needs a recent Chrome or Edge; the button offers the one-time language download. Where it
    isn't available, tapping the mic explains why.
  - The browser is asked what it can do only when a mic is first tapped, never on page load, because probing the
    speech service crashed the tab in a browser build without a speech engine (headless Chromium).
  - **Also allow browser cloud speech** is opt-in, with a warning: classic Web Speech sends audio to the browser
    vendor's servers, outside India.
  - **Off** hides the buttons.
- **Code:** `src/lib/dictation/engine.ts` wraps the browser API and supports both the current and the earlier
  on-device API names. A server-side, India-hosted speech provider (for example Bhashini) can be added behind the same
  button later. Spoken-punctuation rules are in `punctuate.ts` and unit-tested.
- **Testing:** the full-flow test uses a fake on-device recogniser, since headless Chromium has no speech engine.
  Real microphones and accents need a manual check on clinic devices.

## ABDM (ABHA + health records)

- **M1:** create or verify ABHA at registration or later from the profile (mock sandbox, OTP `123456`).
- **M2:** every *signed* visit, prescription and op note is a care context. `src/adapters/abdm/fhir` maps them to
  FHIR R4 document bundles: OPConsultRecord, PrescriptionRecord, and an operative report with implants as `Device`s.
  These follow the NRCeS ABDM profiles, with ICD-10 diagnoses and stable UUIDs. Each bundle is structurally validated
  before it leaves (`validateBundle`).
- On the profile, **⋯ → Link records to ABHA** (needs a linked ABHA and ABDM-sharing consent) links the care contexts
  through the HIP adapter. **Download FHIR R4** saves the exact bundles an HIU would receive. Both are audited.
- Drafts are never shared. Contact details are left out of the Patient resource.
- Before sandbox certification, run the bundles through the official HL7 FHIR validator with the NRCeS IG. Then swap
  `MockHip` for the gateway client: session token, consent-request callbacks, Fidelius encryption.

## Scheduled jobs

| Job | When | How |
|---|---|---|
| Follow-up + appointment reminders | Daily, ~09:00 IST | `POST /api/cron/reminders` with `Authorization: Bearer $CRON_SECRET`, or `npm run job:reminders` |
| Backup | Daily, night | `npm run backup` |

Reminders go to WhatsApp once each, and only to patients who consented:

- post-op follow-ups due today or in the next 2 days;
- appointments booked for tomorrow, giving the time or token number.
Patients without consent stay on Today → *Follow-ups due* for a call. Each follow-up is claimed before sending, so
overlapping runs never double-send. If `CRON_SECRET` is unset, the endpoint returns 404. On Windows, schedule with Task
Scheduler (`npm run job:reminders` in the project folder); on Linux, use cron. On Vercel, add the route to `vercel.json`
crons; Vercel sends `Authorization: Bearer $CRON_SECRET` itself.

## Backups

`npm run backup` writes `backups/rfo-YYYYMMDD-HHMM/`:

- the database, taken as one consistent snapshot. With `pg_dump` on the PATH you get `db.dump`. Otherwise every
  table is exported as Postgres-native JSON (`db.json.gz`).
- a copy of uploaded files (local storage only).
- `manifest.json` with row counts and a checksum.

Set `BACKUP_KEY` (32 random bytes, base64) to encrypt the database file with AES-256-GCM, and keep the key somewhere
other than the backup disk. Old backups are pruned after `BACKUP_KEEP_DAYS` (14).

Restore into an **empty** database (it refuses one that already has patients):

```bash
node scripts/restore.mjs backups/rfo-20261117-0230 --target "postgresql://…/rf_ortho_restored" --storage-dir ./storage
```

Restore was tested on 17 Nov 2026 by backing up the demo DB, restoring into a scratch database and comparing every table
(identical row hashes). Restoring with a wrong key fails. Re-test the restore every quarter.

In production, managed Postgres (Neon, Supabase, RDS in Mumbai) adds daily snapshots and point-in-time recovery. For S3,
turn on bucket versioning and replication. This script is the copy the clinic owns, independent of the provider.

## File storage

`STORAGE_DRIVER=local` (default) keeps files in `./storage`. `STORAGE_DRIVER=s3` uses any S3 API:

- `S3_BUCKET` and `S3_REGION` (default `ap-south-1`); optional `S3_ENDPOINT` for MinIO/R2 and `S3_PREFIX`.
- Encryption at rest is SSE-S3 by default; set `S3_KMS_KEY_ID` for SSE-KMS.
- Credentials come from the standard AWS chain (instance role, env vars), never from `.env.example`.

Either way, the bucket stays private and files are served only through `/api/files`. That route checks the signed URL,
the session and the clinic.

## Deploying

**Vercel + Supabase (Mumbai):** follow **[DEPLOY-VERCEL.md](DEPLOY-VERCEL.md)**.
See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the full runbook:

- the Mumbai-region setup, the Docker images and every environment variable;
- scheduled jobs, backups and monitoring;
- the go-live checklist and the breach-response runbook.

In short:

- **Images:** `docker build -t rf-ortho .` builds the app; adding `--target tools` builds the image for migrations,
  backups and jobs.
- **Health:** `GET /api/health` for uptime monitors.
- **Errors:** server and browser errors go to the logs as JSON with patient data scrubbed, plus `ERROR_WEBHOOK_URL`
  if set.
- **Fail-fast config:** a real deployment (an `APP_URL` that isn't localhost) refuses to start with the mock OTP, a
  development secret, plain HTTP or incomplete S3 settings.

## Data protection notes

- Patient data never goes in URLs or logs; routes use opaque IDs and search queries are sent in POST bodies.
- **Access log:** on a patient profile, doctors can open **⋯ → Access log** to see who viewed, changed, printed,
  shared or exported the record, and when. It shows names and kinds of record, never field values. Opening it is
  itself logged. This answers DPDP access requests and breach questions.
- **Security headers:**
  - A strict CSP: scripts only from our origin with a per-request nonce; no third-party origins at all;
    `frame-ancestors 'none'`.
  - nosniff, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, a restrictive `Permissions-Policy`, and HSTS
    over HTTPS.
- **PDFs render offline:** the fonts (Inter, Noto Sans Devanagari, OFL) are bundled in `public/pdf-fonts`. Every
  network request from the PDF page is blocked, so a document can never fetch a URL.
- Soft delete only. Clinical records are never hard-deleted.
- Files are stored under opaque keys and served only via short-lived HMAC-signed URLs to signed-in users of the
  owning clinic.
- Production: host Postgres and object storage in Indian regions, with encryption at rest and daily backups.

## Build status

| Phase | Screen | Status |
|---|---|---|
| 0 | Scaffold, tokens, shell, auth, scoped DB + audit, seed | ✅ |
| 1 | Today dashboard | ✅ |
| 2 | Patient registration + ABHA (mock) + DPDP consent | ✅ |
| 3 | Patient profile timeline | ✅ |
| 4 | Ortho consult | ✅ |
| 5 | Imaging upload + compare | ✅ |
| 6 | Surgery case tracker | ✅ |
| 7 | Settings | ✅ |
| 8 | Clinic Display | ✅ |
| 9 | End-to-end pass at all widths, light/dark | ✅ |
| 10 | Close P0 gaps: ABDM M2 FHIR + HIP mock, S3 storage, unit tests, auto reminders, backups | ✅ |
| 11 | Hardening: WCAG AA audit (0 violations), security headers + CSP, patient access log, offline PDF fonts | ✅ |
| 12 | P1 · Future appointments + WhatsApp reminders, fee receipts | ✅ |
| 13 | P1 · Physio exercise handouts by condition | ✅ |
| 14 | P1 · Simple X-ray annotation (lines, angles) | ✅ |
| 15 | P1 · Outcome scores sent as a WhatsApp link | ✅ |
| 16 | P1 · Surgeon dashboard (cases by procedure, complications, outcome trend per implant) | ✅ |
| 17 | P1 · Voice dictation for notes (on-device by default) | ✅ |
| 18 | Production readiness: health check, scrubbed error reporting, fail-fast config, shared rate limits, Docker + CI, DEPLOYMENT.md | ✅ |
| 19 | Real SMS OTP via MSG91 (registered users only, IP limit, go-live `otp:test`) | ✅ |
| 20 | Vercel + Supabase: direct-to-storage uploads, serverless PDFs, RLS lockdown, `vercel.json`, `clinic:create`; simulated WhatsApp/ABDM switched off on live servers | ✅ |

## Testing

**Unit tests** (`npm test`, Vitest, ~6 s) cover:

- FHIR builders and the validator, including every signed record in the seed data.
- Zod schemas, including Devanagari names.
- The S3 adapter (with a fake client) and signed URLs.
- Clinic scoping: no cross-clinic reads or updates, no hard deletes, and `audit_log` append-only even for raw SQL.

The DB-backed tests are read-only and skip themselves when no database is running.

**Accessibility** (`npm run test:a11y`): axe-core WCAG 2.2 A/AA rules, including colour contrast, on every screen at
phone and laptop width in light and dark mode (72 page checks). It fails on any violation. Last run: 0 violations.

**Browser tests:** both suites drive a real browser (Playwright, headless Chromium) against a running server. Run them against a
production build (`npm run start:prod`): the dev server can serve stale bundles while files change.

```bash
npm run test:e2e
```

```bash
E2E_VIEWPORT=375x812 npm run test:e2e
```

```bash
npm run test:sweep
```

- **`test:e2e`** is the brief’s “Done when” journey: register → knee consult → WhatsApp + print Rx → advise surgery →
  sign → upload pre-/post-op X-rays → side-by-side compare with zoom → pre-op checklist → Hindi consent PDF + signed →
  drag to Scheduled → mark done → 5 auto follow-ups → op note + implant with sticker photo + sign → outbox. Since P1 it
  goes on to book a follow-up appointment and issue a fee receipt from Today. It also measures an angle on the X-ray and collects an outcome questionnaire through the public link, then records a complication and finds it on the dashboard (20 steps). The consult step also adds
  the suggested exercise handout, and the print step checks the handout pages are in the PDF.
  Fails on any console error.
- **`test:sweep`** opens 16 signed-in screens at 7 viewports × light/dark (224 checks), plus the login page. It fails on horizontal overflow
  or console errors and reports tap targets under 40 px on touch viewports. Screenshots go to `tests/e2e/.out/sweep/`.

The OTP endpoint is rate-limited (5 codes per number per 10 minutes, in-memory), so the sweep signs in once and reuses
the session. If you run the suites back-to-back many times, restart the server or wait.

### Last results (17 Nov 2026, production build)

| Viewport | Full flow (15 steps) | Sweep (16 screens + login × light/dark) |
|---|---|---|
| 375×812 phone | ✅ (compare stacks; board via tabs) | ✅ |
| 812×375 phone landscape | — | ✅ |
| 768×1024 tablet portrait | ✅ (incl. drag-and-drop) | ✅ |
| 1024×768 tablet landscape | ✅ | ✅ |
| 1440×900 laptop | ✅ | ✅ |
| 1920×1080 desktop | ✅ | ✅ |
| 3840×2160 4K TV | — (Display mode) | ✅ |

0 console errors, 0 overflow, no touch targets under 40 px.

### Not covered by automation

- Two-finger pinch zoom and Apple Pencil on a real device (pointer logic shared with mouse/touch, which are tested).
- Phone camera capture (`capture="environment"`); file upload itself is tested.
- Real OTP, WhatsApp and ABDM providers (mocks behind adapters: `src/adapters/*`).
- Screen-reader walkthrough. Axe passes and names and roles are in place, but a manual NVDA/VoiceOver pass is
  still due.
- Axe audits each screen in its default state; open dialogs and menus are covered only by the flow test.
