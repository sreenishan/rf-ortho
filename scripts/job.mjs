// Trigger a scheduled job on a running server: `npm run job:reminders`.
// Point Windows Task Scheduler / cron at this daily (≈ 09:00 IST), or call the URL from Vercel Cron / GitHub Actions.
try {
  process.loadEnvFile(".env");
} catch {
  // Env may come from the host instead.
}

const job = process.argv[2];
if (job !== "reminders") {
  console.error("Usage: node scripts/job.mjs reminders");
  process.exit(2);
}
const base = process.env.APP_URL ?? "http://localhost:3000";
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET is not set");
  process.exit(2);
}

const res = await fetch(`${base}/api/cron/${job}`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
const body = await res.text();
console.log(`[job:${job}] ${res.status} ${body}`);
process.exit(res.ok ? 0 : 1);
