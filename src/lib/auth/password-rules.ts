// Password rules shared by the browser (strength meter) and the server (the server is the one that enforces them).

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

// The most common choices people make for clinic and app logins. Matched case-insensitively, ignoring digits/symbols
// at the end ("Password@123" counts as "password").
const COMMON = new Set([
  "password", "passw0rd", "welcome", "letmein", "qwerty", "qwertyuiop", "asdfgh", "zxcvbn", "abc", "abcdef", "admin",
  "administrator", "iloveyou", "india", "bharat", "hospital", "clinic", "doctor", "health", "ortho", "rfhealth",
  "rfortho", "sunshine", "monkey", "dragon", "football", "cricket", "princess", "secret", "changeme", "default",
  "user", "login", "master", "superman", "batman", "krishna", "ganesh", "sairam", "omsairam", "jaihind",
]);

/** What's wrong with a password, in plain words (empty = acceptable). `context` = name/email/mobile to avoid. */
export function passwordProblems(password: string, context: string[] = []): string[] {
  const problems: string[] = [];
  if (password.length < PASSWORD_MIN) problems.push(`Use at least ${PASSWORD_MIN} characters`);
  if (password.length > PASSWORD_MAX) problems.push(`Use at most ${PASSWORD_MAX} characters`);
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (kinds < 3) problems.push("Mix at least three of: lower-case, upper-case, numbers, symbols");
  const core = password.toLowerCase().replace(/[^a-z]+$/, "").replace(/^[^a-z]+/, "");
  if (COMMON.has(core) || /^(.)\1+$/.test(password) || /^(0123456789|1234567890|9876543210)/.test(password))
    problems.push("This password is too common");
  const lower = password.toLowerCase();
  // Each part of the name, the email's local part, and the mobile number (parts of 4+ characters).
  const parts = context.flatMap((c) => c.toLowerCase().split("@")[0].split(/[^a-z0-9]+/)).filter((p) => p.length >= 4 && p !== "clinic");
  if (parts.some((p) => lower.includes(p))) problems.push("Don’t use your name, email or mobile number in the password");
  return problems;
}

/** 0–4 for the strength meter. Only a guide: acceptance is decided by passwordProblems(). */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  let score = 0;
  if (password.length >= PASSWORD_MIN) score++;
  if (password.length >= 14) score++;
  if (kinds >= 3) score++;
  if (kinds === 4 || password.length >= 18) score++;
  if (passwordProblems(password).some((p) => p.includes("common"))) score = Math.min(score, 1);
  return Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
}
