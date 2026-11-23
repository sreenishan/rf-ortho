/**
 * Direct (browser → storage) uploads, end to end, with a local fake S3 (path-style, like Supabase Storage's S3 API)
 * and a second app server using STORAGE_DRIVER=s3. Needs a production build and the database running.
 *
 *   npm run test:uploads
 *
 * Checks: a >5 MB X-ray goes straight to storage at the signed size (never through the app server), the raw original
 * is deleted after processing, and the processed image is served back. With storage CORS blocked, a small file still
 * uploads through the fallback and a large one shows a clear error.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import "dotenv/config";
import { PrismaClient } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { launch, assert, OUT } from "./helpers";

const PORT = 3106;
const BASE = `http://127.0.0.1:${PORT}`;
const BUCKET = "patient-files";

type Req = { method: string; key: string; bytes: number; type?: string; origin?: string };
const log: Req[] = [];
const objects = new Map<string, { body: Buffer; type: string }>();
let cors = true;

const fakeS3 = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://fake");
  const key = decodeURIComponent(url.pathname.replace(`/${BUCKET}/`, ""));
  const allow = () => {
    if (!cors) return;
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,PUT,DELETE");
    res.setHeader("Access-Control-Allow-Headers", "content-type");
  };
  if (req.method === "OPTIONS") {
    allow();
    return res.writeHead(cors ? 204 : 403).end();
  }
  const chunks: Buffer[] = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const body = Buffer.concat(chunks);
    log.push({ method: req.method!, key, bytes: body.length, type: req.headers["content-type"], origin: req.headers.origin });
    allow();
    if (req.method === "PUT") {
      objects.set(key, { body, type: req.headers["content-type"] ?? "application/octet-stream" });
      return res.writeHead(200, { ETag: '"fake"' }).end();
    }
    if (req.method === "GET") {
      const o = objects.get(key);
      if (!o) return res.writeHead(404, { "content-type": "application/xml" }).end("<Error><Code>NoSuchKey</Code><Message>no</Message></Error>");
      return res.writeHead(200, { "content-type": o.type, "content-length": o.body.length }).end(o.body);
    }
    if (req.method === "DELETE") {
      objects.delete(key);
      return res.writeHead(204).end();
    }
    res.writeHead(405).end();
  });
});

async function waitFor(url: string, ms = 90_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

/** A noisy (hard to compress) "X-ray" of roughly the requested size. */
async function makeJpeg(file: string, side: number, quality: number) {
  const raw = Buffer.alloc(side * side * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (Math.random() * 255) | 0;
  await sharp(raw, { raw: { width: side, height: side, channels: 3 } }).jpeg({ quality }).toFile(file);
}

const results: { name: string; ok: boolean; note?: string }[] = [];
async function step(name: string, fn: () => Promise<string | void>) {
  try {
    results.push({ name, ok: true, note: (await fn()) || undefined });
  } catch (e) {
    results.push({ name, ok: false, note: (e as Error).message.split("\n")[0] });
  }
}

(async () => {
  await mkdir(OUT, { recursive: true });
  const big = path.resolve(OUT, "big-xray.jpg");
  const small = path.resolve(OUT, "small-xray.jpg");
  await makeJpeg(big, 2400, 92); // ≈ 5–6 MB: above Vercel's 4.5 MB body limit
  await makeJpeg(small, 600, 80); // well under 4 MB

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  const patient = await prisma.patient.findFirstOrThrow({ where: { deletedAt: null }, select: { id: true } });
  await prisma.$disconnect();

  await new Promise<void>((r) => fakeS3.listen(0, "127.0.0.1", r));
  const s3Url = `http://127.0.0.1:${(fakeS3.address() as AddressInfo).port}`;
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env: {
      ...process.env, APP_URL: `http://localhost:${PORT}`, STORAGE_DRIVER: "s3", S3_ENDPOINT: s3Url, S3_REGION: "ap-south-1",
      S3_BUCKET: BUCKET, S3_SSE: "none", AWS_ACCESS_KEY_ID: "test", AWS_SECRET_ACCESS_KEY: "test-secret",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverLog = "";
  app.stdout.on("data", (d) => (serverLog += d));
  app.stderr.on("data", (d) => (serverLog += d));
  const browser = await launch();
  try {
    await waitFor(`${BASE}/api/health`);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE}/login?mode=mobile`);
    await page.getByLabel("Mobile number").fill("9800000003");
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill("123456");
    await page.waitForURL(/\/today/);

    const upload = async (file: string) => {
      await page.goto(`${BASE}/patients/${patient.id}/imaging?upload=1`);
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      await page.locator("input[type=file][multiple]").setInputFiles(file);
      await dialog.getByRole("button", { name: "Knee", exact: true }).click();
      await dialog.getByRole("button", { name: "Right", exact: true }).click();
      await dialog.getByRole("button", { name: /^Save 1 file/ }).click();
      return dialog;
    };

    await step("Large X-ray (> 4.5 MB) goes browser → storage, raw original deleted", async () => {
      const { size } = await import("node:fs").then((fs) => fs.statSync(big));
      assert(size > 4.5 * 1024 * 1024, `test file too small (${size})`);
      await upload(big);
      await page.getByText("1 file added").waitFor({ timeout: 60_000 });
      const put = log.find((r) => r.method === "PUT" && r.key.includes("/incoming/"));
      assert(put, "no direct PUT to storage");
      assert(put.bytes === size, `stored ${put.bytes} bytes, expected ${size}`);
      assert(put.origin === BASE, "the PUT did not come from the browser");
      assert(!objects.has(put.key), "raw original still in storage");
      const processed = log.filter((r) => r.method === "PUT" && r.key.includes("/imaging/"));
      assert(processed.length >= 2, "processed image + thumbnail not stored");
      return `${(size / 1024 / 1024).toFixed(1)} MB direct; ${processed.length} processed files`;
    });

    await step("Processed image is served back through /api/files", async () => {
      await page.goto(`${BASE}/patients/${patient.id}/imaging`);
      const img = page.locator("img[src*='/api/files/']").first();
      await img.waitFor();
      const ok = await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
      assert(ok, "image did not load");
    });

    await step("Storage CORS blocked: small file falls back, large file explains", async () => {
      cors = false;
      const before = log.filter((r) => r.method === "PUT" && r.key.includes("/imaging/")).length;
      await upload(small);
      await page.getByText("1 file added").waitFor({ timeout: 60_000 });
      const after = log.filter((r) => r.method === "PUT" && r.key.includes("/imaging/")).length;
      assert(after > before, "small file was not stored via the fallback");
      const dialog = await upload(big);
      await dialog.getByText(/Couldn’t reach file storage/).waitFor({ timeout: 60_000 });
      cors = true;
    });

    await step("No server errors, no secrets in the log", async () => {
      assert(!serverLog.includes("test-secret"), "S3 secret appeared in the server log");
      assert(!/"level":"error"/.test(serverLog), `server errors logged: ${serverLog.split("\n").find((l) => l.includes('"level":"error"'))}`);
    });
    await ctx.close();
  } finally {
    await browser.close();
    app.kill();
    fakeS3.close();
  }

  console.log("\nDirect uploads (fake S3, real app)");
  for (const r of results) console.log(`${r.ok ? "✔" : "✘"} ${r.name}${r.note ? `  ${r.note}` : ""}`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
