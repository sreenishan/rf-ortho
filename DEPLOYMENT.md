# Deploying RF Health Ortho

> **Using Vercel + Supabase?** Follow [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md) first; this page still holds the go-live
> checklist, monitoring and breach runbook.

This is the runbook for a production or staging deployment. Everything patient-related stays in an Indian region.
The examples use AWS Mumbai (`ap-south-1`); Azure Central India or GCP `asia-south1` map one-to-one.

## 1. What runs where

| Piece | Recommended (AWS Mumbai) | Notes |
|---|---|---|
| App | ECS Fargate or App Runner, 2+ tasks, image from `Dockerfile` | Stateless; the image includes the PDF browser |
| Database | RDS PostgreSQL 17, Multi-AZ, encrypted (KMS) | Automated backups + point-in-time recovery (7–35 days) |
| Files | S3 bucket, Block Public Access on, versioning on, SSE-KMS | X-rays, consents, stickers, PDFs; served only through `/api/files` |
| Secrets | Secrets Manager / SSM Parameter Store | Never in the image or the repo |
| Scheduler | EventBridge Scheduler (2 schedules) | Reminders at 09:00 IST, backup at night |
| Logs | CloudWatch Logs (stdout/stderr of the tasks) | Errors are JSON lines with patient data scrubbed |
| Uptime | Any monitor (UptimeRobot, Better Stack, Route 53 health check) | `GET /api/health` |
| TLS / domain | ALB or App Runner custom domain + ACM certificate | HTTPS only; HSTS is sent automatically |

## 2. Build the images

```bash
docker build -t rf-ortho .
```

```bash
docker build -t rf-ortho-tools --target tools .
```

- **`rf-ortho`:** the app. It runs as non-root, includes the standalone Next.js server and headless Chromium, and has
  a `HEALTHCHECK`.
- **`rf-ortho-tools`:** the same code plus the dev tooling, for migrations, backups and jobs. Its default command is
  `prisma migrate deploy`.

CI (`.github/workflows/ci.yml`) runs types, lint, unit tests, the build and all browser suites on every push.

## 3. Configuration

Set these as secrets or environment variables on the service. A **real deployment refuses to start** while a
dangerous value is present (see `src/lib/env.ts`). The startup log lists every `[config]` problem.

| Variable | Required | Value |
|---|---|---|
| `APP_URL` | yes | `https://ortho.yourclinic.in` (must be https) |
| `DATABASE_URL` | yes | RDS connection string with `sslmode=require` |
| `SESSION_SECRET` | yes | 32+ random bytes, e.g. `openssl rand -base64 48`. Rotating it signs everyone out |
| `OTP_PROVIDER` | yes | `msg91`. `mock` is refused unless `ALLOW_MOCK_OTP=yes` (staging demos only: anyone could sign in with 123456) |
| `MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID` | with msg91 | From the MSG91 dashboard (see §4a). The key is sent only as a header and never logged |
| `STORAGE_DRIVER` | yes | `s3` |
| `S3_BUCKET`, `S3_REGION` | yes | Bucket name; `ap-south-1` |
| `S3_KMS_KEY_ID` | recommended | KMS key ARN, which turns on SSE-KMS |
| `CRON_SECRET` | yes | 32+ random characters; protects `/api/cron/reminders` |
| `ERROR_WEBHOOK_URL` | recommended | Slack/Teams/incident webhook for server and browser errors (no patient data) |
| `APP_RELEASE` | optional | Git SHA or version, shown in `/api/health` and error reports |
| `WHATSAPP_PROVIDER`, `ABDM_PROVIDER` | later | `mock` until the provider and sandbox are connected (warnings only) |
| `BACKUP_KEY` | for backups | 32 random bytes, base64. Keep it **outside** AWS too, or encrypted backups can't be restored |

AWS credentials come from the task role (S3 access to the bucket and its KMS key only), never from variables.

## 4. First deployment

1. Create the RDS instance, the S3 bucket (versioning, Block Public Access, default SSE-KMS) and the secrets.
2. Run migrations with the tools image (one-off task):
   ```bash
   docker run --rm --env-file prod.env rf-ortho-tools
   ```
3. Create the clinic and its doctors. The demo seed refuses non-local databases; create real users through a one-off
   script or SQL, then manage them under **Settings → Users & roles**.
4. Start the app service behind HTTPS and check `https://…/api/health` returns `{"ok":true,…}`.
5. Sign in, open **Settings → Clinic**, and set the letterhead, fees and dictation policy.

Every later release: build, run the tools image (migrations are forward-only), then roll the app service.

## 4a. SMS OTP with MSG91

Indian SMS needs **DLT registration** (TRAI) before any OTP is delivered.

1. **DLT:** register the business as a Principal Entity on a DLT portal (Jio, Vodafone Idea, Airtel, BSNL…). Register
   a 6-letter **sender ID** (e.g. `RFORTH`) and a **service-implicit OTP template**. For example:
   `##OTP## is your RF Health Ortho sign-in code. It expires in 10 minutes. Do not share it.`
   (MSG91 replaces `##OTP##`; on DLT it is the variable `{#var#}`.)
2. **MSG91:**
   - Add the DLT entity ID, sender ID and the template's DLT template ID.
   - Create an **OTP template** linked to it, and copy its `template_id` into `MSG91_OTP_TEMPLATE_ID`.
   - Create an API **auth key** for `MSG91_AUTH_KEY`. Whitelist the app's egress IPs if your plan supports it.
3. **Configure** `OTP_PROVIDER=msg91` and the two values as secrets. On a real deployment the server refuses to start
   if either is missing.
4. **Prove delivery** before go-live. MSG91 can report success even when it won't deliver (a wrong key or an
   unapproved template), so send a real code to a staff phone and type it back:
   ```bash
   docker run --rm -it --env-file prod.env rf-ortho-tools npm run otp:test -- 98XXXXXXXX
   ```

How the app uses it:
- **Codes:** 6 digits, valid for 10 minutes. MSG91 generates and checks them, so the app never stores codes.
- **Who gets an SMS:** only registered, active users. Anyone else gets the identical "code sent" screen without an
  SMS, so the screen doesn't reveal who has an account and strangers can't run up the SMS bill (SMS pumping).
- **Limits:** 5 sends and 5 tries per number per 10 minutes, and 20 code requests per IP per hour, shared across
  servers.
- **Errors:** an expired code says so; MSG91 outages show "try again in a minute". The auth key and numbers never
  appear in logs.
- **Testing:** `npm run test:otp` runs the whole login against a fake MSG91 API. CI runs it too.

## 5. Scheduled jobs

| Schedule (IST) | Call | Purpose |
|---|---|---|
| 09:00 daily | `POST https://…/api/cron/reminders` with `Authorization: Bearer $CRON_SECRET` | Follow-up and appointment reminders, outcome questionnaires, rate-limit cleanup |
| 02:30 daily | Tools image: `npm run backup` with `BACKUP_DIR` on mounted storage | Encrypted logical backup the clinic owns (in addition to RDS snapshots) |

The reminder job is idempotent: running it twice never sends twice. The response contains counts only.

## 6. Backups and restore

- **RDS:** automated daily snapshots plus point-in-time recovery. Turn on deletion protection.
- **S3:** versioning lets deleted or overwritten files be recovered. Add cross-region replication to Hyderabad
  (`ap-south-2`) to keep the data in India.
- **Clinic-owned copy:** `npm run backup` writes an AES-256-GCM encrypted export. Restore it into an **empty**
  database with `scripts/restore.mjs` (see README → Backups).
- **Restore drill:** restore into a scratch database every quarter and compare row counts. The README describes the
  drill used during development.

## 7. Monitoring

- **Uptime:** `GET /api/health` every minute. It returns 503 if the database or storage is unreachable, and contains
  no data.
- **Errors:** every server error and browser crash becomes a JSON log line (`"level":"error"`). Phones, ABHA numbers,
  emails and long numbers are scrubbed and URLs lose their query strings. Set `ERROR_WEBHOOK_URL` to be alerted.
- **Rate limits:** OTP send/verify (5 per number per 10 min) and browser error reports are limited in the database,
  shared by every app task.

## 8. Go-live checklist

**Integrations**
- [ ] MSG91 configured (`OTP_PROVIDER=msg91`), DLT template approved, and `npm run otp:test` delivered a real code.
- [ ] WhatsApp Business provider connected and message templates approved (prescription, consent, reminders,
      receipt, outcome questionnaire).
- [ ] ABDM: HFR/HPR IDs entered; M1/M2 tested in the sandbox; FHIR bundles checked with the HL7 validator and the
      NRCeS IG.

**Clinical content**
- [ ] Licensed Oxford/QuickDASH text installed in `content/instruments/` (mounted volume), if used.
- [ ] Exercise handouts reviewed and signed off by the clinic's physiotherapist.

**Security**
- [ ] VAPT by a CERT-In empanelled auditor. Fix findings before onboarding patients.
- [ ] `SESSION_SECRET`, `CRON_SECRET` and `BACKUP_KEY` stored only in the secret manager; `BACKUP_KEY` also in
      escrow.

**DPDP**
- [ ] Privacy notice published.
- [ ] Grievance officer named in the consent notice.
- [ ] Data-processing agreement signed with each clinic (the clinic is the data fiduciary, we are the processor).

**Operations**
- [ ] Uptime and error alerts reach a person on call.
- [ ] Restore drill done once on the production setup.

## 9. Personal-data breach runbook (DPDP Rules 2025)

1. **Contain** (minutes):
   - Revoke or rotate the affected credentials. Rotating `SESSION_SECRET` signs everyone out.
   - Block the source (security group or WAF).
   - Preserve logs and snapshots.
2. **Assess** (hours):
   - Find whose data was touched. `audit_log` records every view, change, print, share and export per patient
     (*Access log* on each profile).
   - Use the CloudWatch and S3 access logs to scope access from outside the app.
3. **Notify:**
   - Inform the affected clinics (the data fiduciaries) at once, so they can notify the Data Protection Board and the
     affected patients without delay.
   - Support the detailed report to the Board **within 72 hours**: what happened, the data involved, the measures
     taken, and the safeguards for the people affected.
   - Report to CERT-In within 6 hours of noticing, as its 2022 directions require.
4. **Recover and learn:** fix the root cause, restore from backups if needed, and write a post-incident review.
