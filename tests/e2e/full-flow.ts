/**
 * End-to-end "Done when" flow against a running dev server (npm run dev):
 * register → knee consult → X-ray upload & compare → print / WhatsApp Rx → advise surgery →
 * pre-op checklist → consent & op note → implant log → auto follow-ups.
 *
 *   npx tsx tests/e2e/full-flow.ts            (tablet portrait, touch)
 *   E2E_VIEWPORT=375x812 npx tsx tests/e2e/full-flow.ts
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { readdirSync } from "node:fs";
import { BASE, OUT, assert, launch, login, watchErrors } from "./helpers";

const [vw, vh] = (process.env.E2E_VIEWPORT ?? "768x1024").split("x").map(Number);
const results: { step: string; ms: number; ok: boolean; note?: string }[] = [];

function sampleXray() {
  const dir = readdirSync("storage", { withFileTypes: true }).find((d) => d.isDirectory())!.name;
  const files = readdirSync(path.join("storage", dir, "imaging")).filter((f) => f.endsWith(".jpg") && !f.includes(".thumb"));
  return path.resolve("storage", dir, "imaging", files[0]);
}

(async () => {
  await mkdir(OUT, { recursive: true });
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: vw < 1280, deviceScaleFactor: 1 });
  await login(context);
  // Headless Chromium has no speech engine: a fake on-device recogniser that "hears" one dictated phrase.
  await context.addInitScript({
    content: `
      class FakeRec {
        static available() { return Promise.resolve("available"); }
        static install() { return Promise.resolve(true); }
        start() {
          const said = "swelling reduced full stop continue exercises full stop";
          setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "swelling" } }] }), 50);
          setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: said } }] }), 150);
          setTimeout(() => this.onend && this.onend(), 250);
        }
        stop() { this.onend && this.onend(); }
        abort() {}
      }
      window.SpeechRecognition = FakeRec;
    `,
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  page.setDefaultTimeout(20_000);

  const step = async (name: string, fn: () => Promise<string | void>) => {
    const t = Date.now();
    try {
      const note = await fn();
      results.push({ step: name, ms: Date.now() - t, ok: true, note: note ?? undefined });
    } catch (e) {
      results.push({ step: name, ms: Date.now() - t, ok: false, note: (e as Error).message.split("\n")[0].slice(0, 200) });
      await page.screenshot({ path: path.join(OUT, `FAIL-${name.replace(/\W+/g, "_")}.png`), fullPage: true });
      throw e;
    }
  };

  let patientUrl = "";
  let consultUrl = "";
  let caseUrl = "";
  const mobile = `98${String(Date.now()).slice(-8)}`;

  try {
    await step("1 Register patient + token", async () => {
      await page.goto(`${BASE}/patients/new`);
      await page.getByLabel("Mobile number").fill(mobile);
      await page.getByLabel("Full name").fill("Neha Kapoor");
      await page.getByRole("button", { name: "Female", exact: true }).click();
      await page.locator("#age").fill("61");
      await page.getByRole("button", { name: "Patient agrees to required consents" }).click();
      await page.getByRole("button", { name: "Knee pain" }).click();
      await page.getByRole("button", { name: "Register & give token" }).click();
      await page.getByText("Neha Kapoor is registered").waitFor();
      const token = await page.locator(".text-display").first().textContent();
      await page.getByRole("link", { name: "Open profile" }).click();
      await page.waitForURL(/\/patients\/c/);
      patientUrl = page.url();
      return `token ${token}`;
    });

    const consultStart = Date.now();
    await step("2 Knee consult", async () => {
      await page.getByRole("button", { name: "Start consult" }).first().click();
      await page.waitForURL(/\/consult\//);
      consultUrl = page.url();
      await page.getByRole("radio", { name: "Knee", exact: true }).click();
      await page.getByRole("button", { name: "Right", exact: true }).click();
      await page.getByRole("button", { name: "Knee pain", exact: true }).click();
      await page.getByRole("radio", { name: "7", exact: true }).click();
      await page.getByRole("radio", { name: "McMurray Right: positive" }).click();
      await page.getByRole("button", { name: "All intact" }).click();
      await page.getByRole("button", { name: /Other primary gonarthrosis \(unilateral\)/ }).first().click();
      await page.getByRole("button", { name: "OA knee flare" }).click();
      await page.getByRole("button", { name: "2 weeks" }).click();
      // P1: the knee-arthritis exercise handout is suggested from the diagnosis; drop one exercise.
      await page.getByRole("button", { name: /Knee arthritis$/ }).click();
      const handout = page.getByRole("region", { name: "Knee arthritis handout" });
      await handout.getByRole("checkbox", { name: /Heel raises/ }).click();
      await handout.getByText("6 of 7 exercises").waitFor();
      await page.waitForTimeout(800); // let autosave pick up the last change
      await page.getByText("Saved", { exact: true }).first().waitFor({ timeout: 10_000 });
      // P1 dictation (fake on-device engine): spoken punctuation lands in the advice field.
      await page.getByRole("button", { name: "Dictate advice" }).click();
      await page.waitForFunction(() => (document.getElementById("rx-advice") as HTMLTextAreaElement | null)?.value.includes("Swelling reduced. Continue exercises."));
      await page.getByText("Saved", { exact: true }).first().waitFor({ timeout: 10_000 });
      // Phones: the live preview is in the Summary sheet (which also holds Print / WhatsApp / Advise).
      if (vw < 768) await page.getByRole("button", { name: "Summary" }).click();
      const meds = await page.getByRole("article", { name: "Prescription preview" }).first().locator("ol li").count();
      assert(meds >= 4, `expected ≥4 medicines in preview, got ${meds}`);
      return `${meds} medicines + exercise handout`;
    });

    await step("3 WhatsApp prescription", async () => {
      await page.getByRole("button", { name: "WhatsApp" }).first().click();
      await page.getByText(/Prescription sent on WhatsApp/).waitFor({ timeout: 45_000 });
    });

    await step("4 Print prescription PDF", async () => {
      const id = consultUrl.split("/").pop();
      const res = await page.request.get(`${BASE}/api/pdf/prescription/${id}`);
      assert(res.status() === 200, `status ${res.status()}`);
      assert(res.headers()["content-type"] === "application/pdf", "not a PDF");
      const body = await res.body();
      // Rx page + handout page(s).
      const pages = (body.toString("latin1").match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
      assert(pages >= 2, `expected the handout after the prescription, got ${pages} page(s)`);
      const ex = await page.request.get(`${BASE}/api/pdf/prescription/${id}?part=exercises`);
      assert(ex.status() === 200, `exercises-only PDF ${ex.status()}`);
      return `${Math.round(body.length / 1024)} KB, ${pages} pages`;
    });

    await step("5 Advise surgery", async () => {
      await page.getByRole("button", { name: "Advise surgery" }).first().click();
      const dialog = page.getByRole("dialog");
      // Smart default: knee consult → TKR preselected (tapping it again would deselect).
      const tkr = dialog.getByRole("button", { name: "Total knee replacement", exact: true });
      assert((await tkr.getAttribute("aria-pressed")) === "true", "TKR should be preselected for a knee consult");
      await dialog.getByRole("button", { name: "Create case" }).click();
      await page.getByText(/advised — case created/).waitFor();
    });

    await step("6 Sign consult", async () => {
      await page.getByRole("button", { name: /^Sign/ }).first().click();
      await page.getByText("Visit signed").waitFor();
      return `consult time ${Math.round((Date.now() - consultStart) / 1000)} s (scripted)`;
    });

    await step("7 Upload X-rays (pre-op + post-op)", async () => {
      for (const stage of ["Pre-op", "Post-op"]) {
        await page.goto(`${patientUrl}/imaging?upload=1`);
        const dialog = page.getByRole("dialog");
        await dialog.waitFor();
        await page.locator("input[type=file][multiple]").setInputFiles(sampleXray());
        await dialog.getByRole("button", { name: "Knee", exact: true }).click();
        await dialog.getByRole("button", { name: "Right", exact: true }).click();
        await dialog.getByRole("button", { name: stage, exact: true }).click();
        await dialog.getByRole("button", { name: /^Save 1 file/ }).click();
        await page.getByText("1 file added").waitFor({ timeout: 30_000 });
      }
    });

    await step("8 Compare side by side", async () => {
      await page.goto(`${patientUrl}/imaging`);
      await page.locator("figure").first().waitFor();
      const n = await page.locator("figure").count();
      assert(n === 2, `expected 2 images in compare, got ${n}`);
      const box = await page.locator("figure [role=img]").first().boundingBox();
      await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
      // The wheel listener attaches on hydration, which can trail first paint on a cold dev server: retry until zoomed.
      const zoomed = page.getByText(/^\d{3}%$/).first();
      for (let i = 0; i < 20 && !(await zoomed.isVisible()); i++) {
        await page.mouse.wheel(0, -600); // zoom in
        await page.waitForTimeout(500);
      }
      await zoomed.waitFor();
      const layout = await page.locator("figure").evaluateAll((f) => f.map((x) => Math.round(x.getBoundingClientRect().top)));
      return `${n} images, ${layout[0] === layout[1] ? "side by side" : "stacked"}, zoom ok`;
    });

    await step("8b Measure an angle on the X-ray", async () => {
      // P1 annotation: 3 taps with the angle tool, saved with the study (survives a reload).
      await page.goto(`${patientUrl}/imaging`);
      await page.locator("figure").first().waitFor();
      await page.getByRole("button", { name: "Measure: Angle" }).click();
      const pane = page.locator("figure [role=img]").first();
      await pane.scrollIntoViewIfNeeded();
      const box = (await pane.boundingBox())!;
      // Stay inside the part of the pane that is on screen (it can be taller than the window).
      // …and not under the floating top bar or the phone tab bar, which sit above the page.
      const vh = page.viewportSize()!.height;
      const header = await page.locator("header").first().boundingBox();
      const tabbar = vw < 768 ? await page.locator('nav[aria-label="Main navigation"]').last().boundingBox() : null;
      const top = Math.max(box.y, header ? header.y + header.height : 0);
      const h = Math.min(box.y + box.height, tabbar ? tabbar.y : vh) - top;
      const at = (fx: number, fy: number) => page.mouse.click(box.x + box.width * fx, top + h * fy);
      await at(0.5, 0.2);
      await at(0.5, 0.55);
      await at(0.68, 0.85);
      await page.getByText(/^Angle: \d+(\.\d)?°$/).waitFor();
      await page.getByRole("button", { name: "Done" }).click();
      await page.waitForTimeout(800); // save
      await page.reload();
      const chip = page.getByRole("list", { name: "Measurements" }).first().getByRole("button", { name: /Angle/ });
      await chip.waitFor();
      return (await chip.innerText()).replace(/\s+/g, " ");
    });

    await step("9 Open surgery case", async () => {
      await page.goto(patientUrl);
      await page.getByRole("link", { name: /Total knee replacement/ }).first().click();
      await page.waitForURL(/\/surgeries\/c/);
      caseUrl = page.url();
    });

    await step("10 Pre-op checklist complete", async () => {
      for (let i = 0; i < 6; i++) {
        const btn = page.getByRole("button", { name: "Mark all done" }).first();
        if (!(await btn.count())) break;
        await btn.click();
        await page.waitForTimeout(1500);
      }
      // Remaining single items
      for (const radio of await page.getByRole("radio", { name: "Done" }).all()) {
        if ((await radio.getAttribute("aria-checked")) !== "true") await radio.click();
      }
      await page.waitForTimeout(1500);
      await page.reload();
      const txt = await page.getByText(/\d+\/\d+ done/).first().textContent();
      return txt ?? "";
    });

    await step("11 Consent PDF (Hindi) + mark signed", async () => {
      const id = caseUrl.split("/").pop();
      const res = await page.request.get(`${BASE}/api/pdf/consent/${id}?lang=hi`);
      assert(res.status() === 200, `consent PDF status ${res.status()}`);
      const signed = page.getByText(/Signed \d{1,2} \w{3} \d{4}/);
      if (!(await signed.count())) {
        await page.getByRole("button", { name: "Mark signed" }).click();
        await signed.first().waitFor();
      }
    });

    await step("12 Board drag to Scheduled", async () => {
      if (vw < 768) return "skipped (phone board uses tabs + move menu)";
      await page.goto(`${BASE}/surgeries`);
      await page.getByRole("button", { name: "All surgeons" }).click();
      const card = page.locator(`li[draggable=true]:has(a[href="${new URL(caseUrl).pathname}"])`);
      // Drop on the column header: tall columns put their centre below the fold.
      await card.dragTo(page.getByRole("region", { name: /^Scheduled/ }), { targetPosition: { x: 60, y: 24 } });
      const dialog = page.getByRole("dialog");
      if (await dialog.isVisible().catch(() => false)) await dialog.getByRole("button", { name: "Schedule" }).click();
      await page.getByText(/Neha Kapoor → Scheduled/).waitFor();
    });

    await step("13 Mark surgery done → follow-ups", async () => {
      await page.goto(caseUrl);
      await page.locator("ol[aria-label='Case stage'] button", { hasText: "Done" }).click();
      const dialog = page.getByRole("dialog");
      if (await dialog.isVisible().catch(() => false)) await dialog.getByRole("button", { name: "Mark done" }).click();
      await page.getByText("Follow-up schedule created").waitFor();
      await page.reload();
      for (const label of ["Suture removal", "6 weeks", "3 months", "6 months", "1 year"]) {
        await page.getByText(label, { exact: true }).first().waitFor();
      }
      return "5 follow-ups";
    });

    await step("14 Op note + implant + sign", async () => {
      await page.getByRole("button", { name: "Spinal + epidural" }).click();
      await page.getByRole("button", { name: "Medial parapatellar" }).click();
      await page.getByRole("button", { name: "Posterior stabilised (PS)" }).click();
      await page.getByRole("button", { name: "Add implant" }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.locator("input[type=file]").setInputFiles(sampleXray());
      await dialog.getByLabel("Brand").fill("Orthova");
      await dialog.getByLabel("Model").fill("Genu PS Femoral");
      await dialog.getByLabel("Size").fill("D");
      await dialog.getByLabel("Lot / batch").fill("OR778812");
      await page.waitForTimeout(2500); // sticker upload
      await dialog.getByRole("button", { name: "Save", exact: true }).click();
      await page.getByText(/Orthova Genu PS Femoral logged/).waitFor();
      await page.getByRole("button", { name: "Sign op note" }).click();
      await page.getByText("Op note signed").waitFor();
      const id = caseUrl.split("/").pop();
      const res = await page.request.get(`${BASE}/api/pdf/op-note/${id}`);
      assert(res.status() === 200, `op note PDF ${res.status()}`);
    });

    await step("14b Outcome questionnaire (clinic tablet + WhatsApp)", async () => {
      // P1: the patient answers on the public page; the score lands on the case; the link can't be reused.
      await page.goto(caseUrl);
      const card = page.getByRole("region", { name: "Outcome scores" }).or(page.locator("section", { hasText: "Outcome scores" })).first();
      await card.waitFor();
      const [form] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Fill in at clinic" }).click()]);
      await form.waitForLoadState();
      await form.getByRole("heading", { name: /Hello Neha/ }).waitFor();
      const groups = form.getByRole("radiogroup");
      assert((await groups.count()) === 4, "expected 4 questions");
      await groups.nth(0).getByRole("radio", { name: "2", exact: true }).click();
      await groups.nth(1).getByRole("radio", { name: "3", exact: true }).click();
      await groups.nth(2).getByRole("radio", { name: "Better", exact: true }).click();
      await groups.nth(3).getByRole("radio", { name: "Satisfied", exact: true }).click();
      await form.getByRole("button", { name: /Send answers/ }).click();
      await form.getByText(/Thank you! Your answers have been sent/).waitFor();
      await form.reload();
      await form.getByText("Thank you, we have your answers.").waitFor(); // single use
      await form.close();
      await page.reload();
      await page.getByRole("list", { name: /Quick check.*results/ }).getByText("2", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Send on WhatsApp" }).click();
      await page.getByText(/Questionnaire sent to/).waitFor();
      return "score 2 recorded, link single-use, WhatsApp sent";
    });

    await step("14c Record a complication → dashboard", async () => {
      // P1: a structured complication on the case is counted on the surgeon dashboard.
      await page.goto(caseUrl);
      await page.getByRole("button", { name: "Record" }).first().click(); // phones repeat the card action at the bottom
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Superficial wound infection" }).click();
      await dialog.getByLabel("Note").fill("oral antibiotics, settled");
      await dialog.getByRole("button", { name: "Save" }).click();
      await page.getByText("Recorded: Superficial wound infection").waitFor();
      await page.getByRole("list", { name: "Recorded complications" }).getByText("Superficial wound infection").waitFor();
      await page.goto(`${BASE}/dashboard`);
      await page.getByRole("heading", { name: "Surgeon dashboard" }).waitFor();
      await page.getByText("Superficial wound infection").first().waitFor();
      const rate = await page.getByText("Complication rate").locator("..").locator("..").innerText();
      return rate.replace(/\s+/g, " ").slice(0, 60);
    });

    await step("15 Outbox shows the WhatsApp message", async () => {
      await page.goto(`${BASE}/outbox`);
      await page.getByRole("link", { name: "Neha Kapoor" }).first().waitFor();
    });

    await step("16 Book follow-up appointment", async () => {
      await page.goto(patientUrl);
      await page.getByRole("button", { name: "More patient actions" }).click();
      await page.getByRole("menuitem", { name: "Book appointment" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "1 week" }).click();
      await dialog.getByRole("button", { name: /^Book / }).click();
      await page.getByText(/Booked .* token \d+/).waitFor();
      await page.getByRole("region", { name: "Upcoming appointments" }).getByRole("button", { name: "Cancel this appointment" }).waitFor();
      return "1 week ahead";
    });

    await step("17 Fee receipt from Today + PDF", async () => {
      await page.goto(`${BASE}/today`);
      // Earlier runs today may have left other "Neha Kapoor" tokens: take the unpaid one and pin it by token number.
      const unpaid = page.getByRole("listitem")
        .filter({ has: page.getByRole("link", { name: "Neha Kapoor" }) })
        .filter({ has: page.getByRole("button", { name: "Receipt" }) })
        .last();
      const tokenLabel = await unpaid.getByLabel(/^Token \d+$/).getAttribute("aria-label");
      const row = page.getByRole("listitem").filter({ has: page.getByLabel(tokenLabel!, { exact: true }) }).filter({ has: page.getByRole("link", { name: "Neha Kapoor" }) });
      await row.getByRole("button", { name: "Receipt" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "UPI", exact: true }).click();
      await dialog.getByRole("button", { name: /^Save receipt/ }).click();
      await page.getByText("Receipt saved").waitFor();
      const href = await page.getByRole("link", { name: "Print receipt" }).getAttribute("href");
      const res = await page.request.get(`${BASE}${href}`);
      assert(res.status() === 200 && res.headers()["content-type"] === "application/pdf", `receipt PDF ${res.status()}`);
      await page.getByRole("button", { name: "Done" }).click();
      await row.getByText("Paid").waitFor();
      return `${Math.round((await res.body()).length / 1024)} KB`;
    });
  } catch {
    /* recorded in results */
  }

  console.log(`\nFull flow @ ${vw}×${vh}${vw < 1280 ? " (touch)" : ""}`);
  for (const r of results) console.log(`${r.ok ? "✔" : "✘"} ${r.step.padEnd(38)} ${String(r.ms).padStart(6)} ms  ${r.note ?? ""}`);
  console.log(`console errors: ${errors.length}`);
  errors.slice(0, 10).forEach((e) => console.log("  ·", e));
  await browser.close();
  process.exit(results.every((r) => r.ok) && results.length >= 20 && errors.length === 0 ? 0 : 1);
})();
