// Load .env (DATABASE_URL, SESSION_SECRET) the way Next does, without overriding values set by CI.
try {
  process.loadEnvFile(".env");
} catch {
  // No .env: DB-backed suites skip themselves.
}
process.env.SESSION_SECRET ??= "unit-test-secret-at-least-32-bytes-long!!";
