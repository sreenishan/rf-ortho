/**
 * Accessibility audit: axe-core (WCAG 2.2 A/AA rules, incl. colour contrast) on every screen,
 * phone + laptop, light + dark. Exits non-zero on any violation.
 *
 *   npm run test:a11y          (server must be running; prod build recommended)
 */
import "dotenv/config";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { BASE, OUT, launch, login } from "./helpers";

const VIEWPORTS = [
  { name: "phone", w: 375, h: 812, touch: true },
  { name: "laptop", w: 1440, h: 900, touch: false },
];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

type Violation = { id: string; impact: string | null; help: string; nodes: { target: string[]; failureSummary?: string }[] };

async function ids() {
  const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  const sc = await p.surgeryCase.findFirstOrThrow({ where: { status: "FOLLOW_UP", procedureCode: "THR" }, select: { id: true, patientId: true } });
  const enc = await p.encounter.findFirstOrThrow({ where: { patientId: sc.patientId }, orderBy: { date: "desc" }, select: { id: true } });
  const draft = await p.encounter.findFirstOrThrow({ where: { status: "DRAFT", deletedAt: null }, select: { id: true } });
  // A real questionnaire link, so the public patient page is audited too.
  const token = randomBytes(24).toString("base64url");
  const patient = await p.patient.findUniqueOrThrow({ where: { id: sc.patientId }, select: { clinicId: true } });
  await p.outcomeRequest.create({
    data: {
      clinicId: patient.clinicId, patientId: sc.patientId, surgeryCaseId: sc.id, instrument: "QUICK", channel: "IN_CLINIC",
      tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 3600_000), createdById: "a11y-test",
    },
  });
  await p.$disconnect();
  return { patient: sc.patientId, caseId: sc.id, encounter: enc.id, draft: draft.id, outcome: `/s/${token}` };
}

(async () => {
  const id = await ids();
  const routes = [
    "/today", "/patients", "/patients/new", `/patients/${id.patient}`, `/patients/${id.patient}/imaging`,
    `/consult/${id.encounter}`, `/consult/${id.draft}`, "/surgeries", `/surgeries/${id.caseId}`, "/dashboard", "/outbox",
    "/settings/clinic", "/settings/favourites", "/settings/templates", "/settings/exercises", "/settings/users",
    "/display", "/display/queue", "/display/ot", id.outcome,
  ];
  const axeSource = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
  const browser = await launch();
  const authCtx = await browser.newContext();
  await login(authCtx, "9800000002");
  const session = await authCtx.storageState();
  await authCtx.close();

  const byRule = new Map<string, { help: string; impact: string | null; where: Set<string>; samples: Set<string> }>();
  let pages = 0;
  for (const theme of ["light", "dark"] as const) {
    for (const vp of VIEWPORTS) {
      // bypassCSP: axe is injected as an inline script, which our CSP (correctly) blocks.
      const context = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: vp.touch, colorScheme: theme, reducedMotion: "reduce", bypassCSP: true });
      await context.addInitScript({ content: "globalThis.__name = (f) => f;" });
      // Public sign-in screens first (no session), then the app.
      const PUBLIC = ["/login", "/login?mode=mobile", "/signup", "/forgot-password", "/reset-password?token=invalid", "/verify-email?token=invalid", "/terms", "/privacy"];
      for (const route of [...PUBLIC, ...routes]) {
        if (!PUBLIC.includes(route) && !(await context.cookies()).length) await context.addCookies(session.cookies);
        const page = await context.newPage();
        await page.goto(`${BASE}${route}`, { waitUntil: "load" });
        await page.waitForTimeout(600);
        await page.addScriptTag({ content: axeSource });
        const violations = (await page.evaluate(
          (tags) => (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: unknown[] }> } }).axe
            .run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] })
            .then((r) => r.violations),
          TAGS,
        )) as Violation[];
        pages++;
        const where = `${theme}/${vp.name} ${route.replace(/c[a-z0-9]{20,}/g, ":id").replace(/^\/s\/.+/, "/s/:token")}`;
        for (const v of violations) {
          const entry = byRule.get(v.id) ?? { help: v.help, impact: v.impact, where: new Set(), samples: new Set() };
          entry.where.add(where);
          for (const n of v.nodes.slice(0, 12)) entry.samples.add(`${n.target.join(" ")} — ${(n.failureSummary ?? "").split("\n").slice(1, 2).join("").trim().slice(0, 140)}`);
          byRule.set(v.id, entry);
        }
        await page.close();
      }
      await context.close();
    }
  }
  await browser.close();

  const full: string[] = [];
  for (const [rule, e] of byRule) full.push("", rule, ...[...e.where].map((w) => `  at ${w}`), ...[...e.samples].map((x) => `  · ${x}`));
  const lines = [`Accessibility audit (axe ${TAGS.join(", ")}): ${pages} page checks, ${byRule.size} failing rules`];
  for (const [rule, e] of byRule) {
    lines.push(`\n✘ ${rule} [${e.impact}] ${e.help} — ${e.where.size} page(s)`);
    lines.push(...[...e.where].slice(0, 6).map((w) => `    at ${w}`));
    lines.push(...[...e.samples].slice(0, 8).map((s) => `    · ${s}`));
  }
  if (!byRule.size) lines.push("No violations.");
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, "a11y-report.txt"), [...lines, "", "Full detail:", ...full].join("\n") + "\n");
  console.log(lines.join("\n"));
  process.exit(byRule.size ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
