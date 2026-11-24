/**
 * Responsive sweep: every screen × viewport × light/dark. Checks horizontal overflow, console errors
 * and (on touch viewports) undersized tap targets; saves a screenshot of each.
 *
 *   npx tsx tests/e2e/responsive-sweep.ts
 */
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { BASE, OUT, launch, login, overflow, smallTargets, watchErrors } from "./helpers";

const VIEWPORTS = [
  { name: "phone", w: 375, h: 812, touch: true },
  { name: "phone-landscape", w: 812, h: 375, touch: true },
  { name: "tablet", w: 768, h: 1024, touch: true },
  { name: "tablet-landscape", w: 1024, h: 768, touch: true },
  { name: "laptop", w: 1440, h: 900, touch: false },
  { name: "desktop", w: 1920, h: 1080, touch: false },
  { name: "tv-4k", w: 3840, h: 2160, touch: false },
];

async function ids() {
  const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  const sc = await p.surgeryCase.findFirstOrThrow({ where: { status: "FOLLOW_UP", procedureCode: "THR" }, select: { id: true, patientId: true } });
  const enc = await p.encounter.findFirstOrThrow({ where: { patientId: sc.patientId }, orderBy: { date: "desc" }, select: { id: true } });
  await p.$disconnect();
  return { patient: sc.patientId, caseId: sc.id, encounter: enc.id };
}

(async () => {
  const id = await ids();
  const routes = [
    "/today", "/patients", "/patients/new", `/patients/${id.patient}`, `/patients/${id.patient}/imaging`,
    `/consult/${id.encounter}`, "/surgeries", `/surgeries/${id.caseId}`, "/dashboard", "/outbox", "/help", "/appointments",
    "/settings/clinic", "/settings/favourites", "/settings/templates", "/settings/exercises", "/settings/users", "/settings/account",
    "/display", "/display/queue", "/display/ot",
  ];
  const browser = await launch();
  // Sign in once and reuse the session (the OTP endpoint is rate-limited, as it should be).
  const authCtx = await browser.newContext();
  await login(authCtx, "9800000002");
  const session = await authCtx.storageState();
  await authCtx.close();
  const rows: string[] = [];
  const problems: string[] = [];
  const small = new Map<string, Set<string>>();

  for (const theme of ["light", "dark"] as const) {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: vp.touch, colorScheme: theme });
      // tsx (esbuild keepNames) wraps functions sent to page.evaluate with __name(); provide it in the page.
      await context.addInitScript({ content: "globalThis.__name = (f) => f;" });
      // Logged-out sign-in screens first (no sideways scrolling, no errors), then sign in for the rest.
      for (const route of ["/login", "/login?mode=mobile", "/signup", "/forgot-password", "/reset-password?token=invalid", "/verify-email?token=invalid", "/terms", "/privacy", "/admin/login"]) {
        const loginPage = await context.newPage();
        const loginErrors = watchErrors(loginPage);
        await loginPage.goto(`${BASE}${route}`);
        const lo = await overflow(loginPage);
        if (lo.pageOverflow || loginErrors.length) problems.push(`[${theme}/${vp.name}] ${route} overflow=${lo.pageOverflow} errors=${loginErrors.length}`);
        await loginPage.close();
      }
      await context.addCookies(session.cookies);

      for (const route of routes) {
        const page = await context.newPage();
        const errors = watchErrors(page);
        await page.goto(`${BASE}${route}`, { waitUntil: "load" });
        await page.waitForTimeout(700);
        const o = await overflow(page);
        const shotDir = path.join(OUT, "sweep", theme, vp.name);
        await mkdir(shotDir, { recursive: true });
        // caret "initial": the default ("hide") writes style="caret-color: transparent" onto every input/textarea, and
        // on a busy dev server React may still be hydrating — it then reports that injected style as a hydration mismatch.
        await page.screenshot({ path: path.join(shotDir, `${route.replace(/\//g, "_").replace(/_c\w{20,}/g, "_id") || "_root"}.png`), caret: "initial" });
        if (vp.touch) {
          const key = route.replace(/c[a-z0-9]{20,}/g, ":id");
          const set = small.get(key) ?? new Set<string>();
          for (const s of await smallTargets(page)) set.add(s.replace(/ \d+×\d+$/, ""));
          small.set(key, set);
        }
        const ok = !o.pageOverflow && errors.length === 0;
        rows.push(`${ok ? "✔" : "✘"} ${theme.padEnd(5)} ${vp.name.padEnd(17)} ${route.replace(/c[a-z0-9]{20,}/g, ":id")}`);
        if (!ok) problems.push(`[${theme}/${vp.name}] ${route} overflow=${o.pageOverflow}(${o.scrollW}/${o.vw}) ${o.offenders.join(" | ")} errors=${errors.join(" | ")}`);
        await page.close();
      }
      await context.close();
    }
  }
  await browser.close();

  const total = rows.length;
  const failed = rows.filter((r) => r.startsWith("✘")).length;
  const smallReport = [...small.entries()].filter(([, s]) => s.size).map(([r, s]) => `${r}: ${[...s].slice(0, 8).join("; ")}${s.size > 8 ? ` (+${s.size - 8})` : ""}`);
  const report = [
    `Responsive sweep: ${total - failed}/${total} screen×viewport×theme checks passed`,
    ...problems.map((p) => `  ✘ ${p}`),
    "",
    "Touch targets under 40 px on touch viewports (by route):",
    ...(smallReport.length ? smallReport.map((s) => `  · ${s}`) : ["  none"]),
  ].join("\n");
  await writeFile(path.join(OUT, "sweep-report.txt"), `${report}\n\n${rows.join("\n")}\n`);
  console.log(report);
  process.exit(failed ? 1 : 0);
})();
