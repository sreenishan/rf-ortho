// Create a platform admin (the people who approve doctor registrations). The only way to make one: there is no
// admin sign-up page.
//
//   npm run admin:create              → local database (.env)
//   npm run admin:create -- staging   → .env.supabase-staging
//   npm run admin:create -- prod      → .env.supabase-prod
//
// Asks for username, name and email, then the password twice (hidden). The password is hashed here; only the hash
// is stored.
import { readFileSync } from "node:fs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { pgConfig } from "../src/lib/pg-config.mjs";
import { hashPassword } from "../src/lib/auth/password";
import { passwordProblems } from "../src/lib/auth/password-rules";
import { username as usernameRule } from "../src/features/auth/password-schema";

const target = process.argv[2];
if (target) {
  const file = `.env.supabase-${target}`;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) process.env[m[1]] = JSON.parse(m[2]);
  }
} else {
  try {
    process.loadEnvFile(".env");
  } catch {
    // variables may come from the shell
  }
}
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("No database settings found");

const username = usernameRule.parse((await ask("Admin username: ")).trim());
const name = (await ask("Full name: ")).trim();
const email = (await ask("Email (receives 'doctor waiting for approval' notices): ")).trim().toLowerCase();
if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a name and a valid email");
const password = await ask("Password (hidden): ", true);
const problems = passwordProblems(password, [name, username, email]);
if (problems.length) throw new Error(problems.join("; "));
if ((await ask("Password again (hidden): ", true)) !== password) throw new Error("The passwords don't match");

const prisma = new PrismaClient({ adapter: new PrismaPg(pgConfig(url)) });
try {
  const admin = await prisma.platformAdmin.create({ data: { username, name, email, passwordHash: await hashPassword(password) } });
  await prisma.platformAudit.create({ data: { adminId: admin.id, action: "ADMIN_CREATE", detail: { via: "admin:create" } } });
  console.log(`✔ Admin "${username}" created${target ? ` on ${target}` : ""}. Sign in at /admin/login.`);
} catch (e) {
  if ((e as { code?: string }).code === "P2002") console.error("✘ That admin username already exists.");
  else throw e;
} finally {
  await prisma.$disconnect();
}

function ask(prompt: string, hidden = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error("Run this in an interactive terminal"));
    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write(hidden ? ` (${value.length} characters)\n` : "\n");
          return resolve(value);
        }
        if (ch === "\u0003") process.exit(130);
        if (ch === "\u007f" || ch === "\b") {
          if (value) {
            value = value.slice(0, -1);
            if (!hidden) process.stdout.write("\b \b");
          }
        } else {
          value += ch;
          if (!hidden) process.stdout.write(ch);
        }
      }
    };
    stdin.on("data", onData);
  });
}
