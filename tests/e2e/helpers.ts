import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";

export const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
export const OUT = process.env.E2E_OUT ?? "./tests/e2e/.out";

export async function launch(): Promise<Browser> {
  return chromium.launch({ headless: true });
}

/** Sign in through the real login form with the mock OTP (dev only). */
export async function login(context: BrowserContext, mobile = "9800000001") {
  const page = await context.newPage();
  await page.goto(`${BASE}/login?mode=mobile`);
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.waitForURL(/\/today/, { timeout: 60_000 });
  await page.close();
}

/** Collect console errors and uncaught exceptions, ignoring dev-server noise. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  const ignore = /_next\/hmr|WebSocket|Download the React DevTools|favicon/i;
  page.on("console", (m) => {
    if (m.type() === "error" && !ignore.test(m.text())) errors.push(m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
  return errors;
}

/** Elements sticking out past the right edge, outside of intentional horizontal scrollers. */
export async function overflow(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const scrollW = document.documentElement.scrollWidth;
    const scrollerAncestor = (el: Element | null): boolean => {
      for (let e = el?.parentElement; e; e = e.parentElement) {
        const ox = getComputedStyle(e).overflowX;
        if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return true;
      }
      return false;
    };
    const offenders: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 1 && !scrollerAncestor(el)) {
        offenders.push(`${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).slice(0, 60)} → ${Math.round(r.right)}px`);
        if (offenders.length >= 5) break;
      }
    }
    return { pageOverflow: scrollW > vw + 1, scrollW, vw, offenders };
  });
}

/** Visible tap targets smaller than 40×40 css px (WCAG 2.5.8 floor is 24; we aim for 44 on touch). */
export async function smallTargets(page: Page) {
  return page.evaluate(() => {
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("button, a[href], [role=button], [role=radio], [role=switch], input, select, textarea"))) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.opacity === "0") continue;
      if (el.closest("[aria-hidden=true]")) continue;
      // Inline text links inside paragraphs are exempt (WCAG 2.5.8 inline exception).
      if (el.tagName === "A" && el.closest("p")) continue;
      // The real target is bigger: a tall <label> row, a whole tappable table row, or an SVG hotspot with a hit circle.
      const label = el.closest("label");
      if (label && label.getBoundingClientRect().height >= 40) continue;
      if (el.closest("tr") && el.closest("table")) continue;
      if (el.tagName.toLowerCase() === "circle") continue;
      if (r.height < 40 || r.width < 40) small.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return small;
  });
}

export function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}
