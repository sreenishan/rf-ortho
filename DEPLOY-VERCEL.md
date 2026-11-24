# Deploying on Vercel + Supabase (Mumbai)

This is the step-by-step setup for this stack:

- **Vercel** runs the app, with functions in Mumbai (`bom1`).
- **Supabase** (South Asia, Mumbai `ap-south-1`) holds the database, and file storage through its S3 interface.
- **MSG91** sends the login SMS codes.

The general runbook (go-live checklist, monitoring, breach response) is in [DEPLOYMENT.md](DEPLOYMENT.md). This page
covers what is specific to Vercel and Supabase.

> **Data residency.** The database, files and functions are all in Mumbai, but requests pass through Vercel's global
> edge network, and Vercel keeps its own logs. Before real patients:
> - sign Vercel's and Supabase's data processing agreements;
> - confirm where each stores logs;
> - have your lawyer confirm this meets your DPDP obligations.
>
> The app keeps patient data out of URLs and scrubs it from its own error logs.

## 1. Supabase (production)

Create **two** Supabase projects: `rf-ortho-prod` and `rf-ortho-staging`. Preview deployments must never touch
production data. In **each** project:

1. **Region:** South Asia (Mumbai). Use the **Pro** plan for daily backups, and add **Point-in-time recovery** for
   production.
2. **Database password:** long and random, kept in a password manager.
3. **Connection strings** (*Connect* button):
   - **Transaction pooler** (port **6543**): use it as **`DATABASE_URL`**, with `?sslmode=require` appended. This is
     what the app uses at runtime.
   - **Session pooler** (port **5432**): use it as **`DIRECT_URL`**, with `?sslmode=require`. Migrations and admin
     scripts use this one.
   - If you ever see errors about prepared statements, use the session pooler for `DATABASE_URL` as well.
   - **SSL certificate:** in *Database → Settings → SSL configuration*, download the CA certificate. Supabase signs
     its database certificates with this CA, not a public one, so without it the app refuses the connection. Set its
     full text (`-----BEGIN CERTIFICATE-----` … `-----END CERTIFICATE-----`) as **`DATABASE_CA_CERT`**. The app then
     verifies the database server against it.
   - Easiest: `npm run db:connect -- staging "<Transaction pooler string, placeholder kept>" <path to the .crt>`. It
     asks for the password hidden, builds both strings, saves them to the git-ignored `.env.supabase-staging` and runs
     `npm run db:check`. Never type the password into the string itself: it would land in your shell history.
   - Staging's tables (preview builds never migrate):
     `node --env-file=.env.supabase-staging node_modules/prisma/build/index.js migrate deploy`.
4. **Data API:** the app never uses Supabase's REST API.
   - The migrations already enable row-level security on every table with no access rules, and revoke the `anon`
     and `authenticated` roles.
   - As a second layer, go to *Project Settings → Data API* and turn the Data API off (or remove `public` from the
     exposed schemas).
5. **Storage:**
   - Create two **private** buckets (never public): `patient-files` and `backups`. Set the file size limit to at
     least 20 MB.
   - In *Storage → S3 Connection*, enable the S3 connection and create an **access key**. Note the endpoint
     (`https://<project-ref>.storage.supabase.co/storage/v1/s3`, copied from the page) and the region (`ap-south-1`).
6. **Do not** use Supabase Auth: the app has its own OTP login.

## 2. Vercel project

1. Import the Git repository as a new project. The framework is detected as Next.js; `vercel.json` sets:
   - the build command (`node scripts/vercel-build.mjs`);
   - the Mumbai region;
   - the daily reminder cron (09:00 IST).
2. Use the **Pro** plan. Hobby is for non-commercial use, and cron jobs and longer PDF renders need Pro.
3. *Settings → Functions*: keep the region **Mumbai (bom1)** and the default (2 GB) memory. PDFs use a serverless
   Chrome.
4. Turn off anything that copies request data elsewhere: no third-party log drains outside India, and no session
   replay tools.

## 3. Environment variables

Set these separately for **Production** and **Preview**; Preview points at the staging Supabase project.

| Variable | Value |
|---|---|
| `APP_URL` | `https://ortho.yourclinic.in` (Production). Leave unset on Preview, where the Vercel URL is used |
| `DATABASE_URL` | Supabase transaction pooler URL (6543) + `?sslmode=require` |
| `DATABASE_CA_CERT` | The Supabase CA certificate's text (same for every project). Paste it as a multi-line value |
| `DIRECT_URL` | Supabase session pooler URL (5432) + `?sslmode=require`. Production builds run migrations with it |
| `SESSION_SECRET` | `openssl rand -base64 48`, different per environment |
| `CRON_SECRET` | `openssl rand -base64 32`. Vercel sends it to the cron route automatically |
| `STORAGE_DRIVER` | `s3` |
| `S3_ENDPOINT` | The **Endpoint** from Storage → S3, e.g. `https://<project-ref>.storage.supabase.co/storage/v1/s3` |
| `S3_REGION` | `ap-south-1` |
| `S3_BUCKET` | `patient-files` |
| `S3_SSE` | `none` (Supabase encrypts stored files itself) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | The Supabase S3 access key (the S3 client reads these standard names) |
| `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_FROM` | `resend`, your Resend API key (secret), and a sender on a domain you verified in Resend, e.g. `RF Health Ortho <no-reply@yourclinic.in>`. Enables email + password sign-in, sign-up, email verification and password reset |
| `OTP_PROVIDER`, `MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID` | `msg91` + your MSG91 values (see [DEPLOYMENT.md §4a](DEPLOYMENT.md)) |
| `ERROR_WEBHOOK_URL` | Optional: Slack/Teams webhook for error alerts |
| `ALLOW_MOCK_OTP` | Preview only, and only if you want the demo code `123456` on staging: `yes` |

Simulated WhatsApp and ABDM are **switched off automatically** on Vercel: their buttons are hidden and nothing
pretends to send. They come back when real providers are configured, or on staging with `ALLOW_MOCK_WHATSAPP=yes` /
`ALLOW_MOCK_ABDM=yes`.

**Sign-in emails through Gmail (no domain needed):** on the Gmail account turn on 2-Step Verification, create an
app password at myaccount.google.com/apppasswords, then run `npm run vercel:env -- staging email` (or `-- prod email`):
it asks for the address and the app password (hidden). Gmail allows roughly 500 emails a day and free addresses are
more likely to land in spam; move to a sending domain (Resend) when the clinic grows.

**Doctor accounts:** doctors register at `/signup` (username, professional details), confirm their email, and wait for
a platform admin to approve them at `/admin`. Create the first admin from your computer (password asked hidden):
`npm run admin:create -- prod`. Set `ADMIN_NOTIFY_EMAIL` if approval alerts should go to one shared inbox.

**Sign-in methods:** email + password (needs Resend) and/or a mobile code (needs MSG91). You can go live with
email only: set `OTP_PROVIDER=off` and the mobile-code option disappears. The server refuses to start if no real
sign-in method is configured.

The server **refuses to start** with an unsafe setup: the demo login code, a development secret, local file storage
on Vercel, or missing MSG91 settings. The Vercel function log lists every `[config]` problem.

## 4. First deploy

1. Push to the production branch. The build applies migrations to the production database (`DIRECT_URL`), then builds.
   Preview builds never run migrations.
2. Create your clinic and first doctor once, from your computer:
   ```bash
   DIRECT_URL="<production session pooler URL>" npm run clinic:create -- --clinic "Your Clinic" --address "Full address" --doctor "Dr. Your Name" --mobile 98XXXXXXXX --reg "Council reg. no."
   ```
3. Check `https://<your-domain>/api/health` returns `{"ok":true,"db":true,"files":true,…}`.
4. Prove SMS delivery: `npm run otp:test -- 98XXXXXXXX`, with the MSG91 variables set in your shell.
5. Sign in, then set the letterhead, fees and dictation policy in **Settings → Clinic**, and add staff in
   **Settings → Users & roles**.
6. **Smoke-test on the real deployment** (these can't be tested locally):
   - Upload an X-ray **larger than 5 MB** from a phone. This checks the direct upload to Supabase Storage.
   - Print a prescription with a Hindi patient. This checks serverless Chrome and the fonts.
   - Open *Settings → Clinic display*.
   - If an upload says "Couldn't reach file storage", the browser was blocked by storage CORS. Files under 4 MB still
     work through the fallback; report it and I'll add the CORS setting.

## 5. Every later release

- **Migrations:** they run automatically on production deploys. Keep them **additive** (new tables or columns first,
  removals in a later release), because the new schema is live a minute before the new code.
- **Rollback:** use Vercel's *Instant Rollback* for the code. The database is not rolled back, which is why migrations
  stay additive.

## 6. Backups

- **Supabase:** daily backups (Pro), plus point-in-time recovery on production. This is the main protection.
- **Clinic-owned encrypted copy:** run nightly from a computer **in India**, for example the clinic's office PC via
  Task Scheduler. GitHub's runners are outside India, so they're not used for this.
  ```bash
  DATABASE_URL="<session pooler URL>" BACKUP_KEY="<32-byte base64>" BACKUP_S3_BUCKET=backups STORAGE_DRIVER=s3 S3_ENDPOINT=… S3_REGION=ap-south-1 AWS_ACCESS_KEY_ID=… AWS_SECRET_ACCESS_KEY=… npm run backup
  ```
  It writes an AES-256-GCM encrypted copy locally and to the private `backups` bucket. It refuses to upload an
  unencrypted backup. Keep `BACKUP_KEY` somewhere other than Supabase.
- **Patient files (X-rays):** Supabase Free has no backups of Storage files. The nightly job on the office PC
  (`scripts\backup-prod.cmd`) runs `npm run backup:files` after the database backup. It copies every new file in
  `patient-files` to `<BACKUP_DIR>\files`, encrypted with `BACKUP_KEY`. Files deleted from the bucket stay in the
  backup. To get them back: `npm run restore:files -- --to-dir <folder>`, or into a new project's bucket with
  `npm run restore:files -- --to-bucket --yes-overwrite-bucket`.

## 7. What changes on Vercel (for developers)

| Concern | How it's handled |
|---|---|
| 4.5 MB request limit | Uploads go **browser → storage** with a presigned link (type and exact size signed, 10 min expiry), then `/api/uploads/complete` processes the file and deletes the raw original. Local dev uses the form upload |
| No system Chrome | PDFs use `@sparticuz/chromium` on Vercel; locally and in Docker, Playwright's headless shell |
| No disk | `STORAGE_DRIVER=s3` is enforced on Vercel |
| Many short-lived instances | Small pools (`DB_POOL_MAX`, default 3 on Vercel) behind Supabase's transaction pooler; rate limits are in the database |
| Cron | `vercel.json` → `/api/cron/reminders` daily 03:30 UTC (09:00 IST), authorised with `CRON_SECRET` |
| CSP | The storage origin is added to `connect-src` automatically when `STORAGE_DRIVER=s3` |
