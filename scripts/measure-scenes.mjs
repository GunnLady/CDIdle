/* global URL, Buffer, console, document, performance, requestAnimationFrame, window, process */
/**
 * Measures the dungeon scenes in a real browser, on a production build of the review page.
 *
 *   node scripts/measure-scenes.mjs <folder of the build> <weight|smooth|endure> <out.json> [--scenes "query;query"]
 *     [--width 1024,1280,1440] [--seconds 6] [--slow 1] [--times 100]
 *
 * weight: images downloaded with an empty cache by each scene, and their size once decoded in memory.
 * smooth: time between two images, blocking tasks and work of the main thread while the scene plays, one page at a time.
 * endure: replays scenes in one page; counts nodes, listeners and memory after a clean-up, then the work done at rest.
 *
 * Real time, never a simulated clock. The browser is headless: it draws with the graphics card named in the result,
 * at the rate of the screen. --slow divides the speed of the processor, not of the graphics card.
 */
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { extname, resolve, sep } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals: [folder, mode, out] } = parseArgs({ allowPositionals: true, options: {
  scenes: { type: "string", default: "" }, width: { type: "string", default: "1440" }, seconds: { type: "string", default: "6" },
  slow: { type: "string", default: "1" }, times: { type: "string", default: "100" },
} });
if (!folder || !["weight", "smooth", "endure"].includes(mode) || !out) throw new Error("Usage: node scripts/measure-scenes.mjs <build> <weight|smooth|endure> <out.json> [options]");
const root = resolve(folder), scenes = values.scenes.split(";").filter(Boolean), widths = values.width.split(",").map(Number);
const seconds = Number(values.seconds), slow = Number(values.slow), times = Number(values.times);
if (scenes.length === 0 || [...widths, seconds, slow, times].some((value) => !(value > 0))) throw new Error("Give at least one scene, and positive numbers.");

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = createServer(async (request, response) => {
  const file = resolve(root, `.${decodeURIComponent(new URL(request.url, "http://local").pathname)}`);
  try {
    if (!file.startsWith(root + sep)) throw new Error("outside");
    const body = await readFile(file);
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "max-age=600" }).end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise((done) => { server.listen(0, "127.0.0.1", done); });
const address = (query) => `http://127.0.0.1:${server.address().port}/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&${query}`;
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND, MAP fonts.gstatic.com ~NOTFOUND"] });

async function open(query, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage(), images = new Map(), errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", async (response) => {
    if (response.request().resourceType() !== "image" || !response.url().startsWith("http")) return;
    const body = await response.body().catch(() => Buffer.alloc(0));
    images.set(new URL(response.url()).pathname.split("/").at(-1), body.length);
  });
  await page.goto(address(query), { waitUntil: "load" });
  const session = await context.newCDPSession(page);
  await session.send("Performance.enable");
  const metrics = async () => Object.fromEntries((await session.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]));
  return { context, page, images, errors, session, metrics };
}
const replay = (page) => page.getByRole("button", { name: "Rejouer", exact: true }).first();
const round = (value, digits = 1) => Number(value.toFixed(digits));

async function weigh(query) {
  const { context, page, images, errors } = await open(query, 1440);
  const button = replay(page);
  if (await button.count()) await button.click();
  await page.waitForTimeout(seconds * 1000);
  await page.waitForLoadState("networkidle");
  // Decoded size: four bytes a pixel, for every image fetched, on screen or not any more.
  const decoded = await page.evaluate(async () => {
    const urls = performance.getEntriesByType("resource").map(({ name }) => name).filter((name) => /\.(png|webp|jpe?g)$/.test(name));
    const sizes = await Promise.all([...new Set(urls)].map(async (url) => { const image = new window.Image(); image.src = url; await image.decode(); return image.naturalWidth * image.naturalHeight * 4; }));
    return sizes.reduce((total, size) => total + size, 0);
  });
  await context.close();
  const files = [...images].map(([file, bytes]) => ({ file, bytes })).sort((a, b) => b.bytes - a.bytes);
  return { scene: query, bytes: files.reduce((total, { bytes }) => total + bytes, 0), decodedMiB: round(decoded / 1048576), files, errors };
}

async function smooth(query, width) {
  const { context, page, errors, session, metrics } = await open(query, width);
  await page.waitForLoadState("networkidle");
  if (slow > 1) await session.send("Emulation.setCPUThrottlingRate", { rate: slow });
  const button = replay(page);
  if (await button.count()) await button.click();
  const before = await metrics();
  const { gaps, tasks } = await page.evaluate((duration) => new Promise((done) => {
    const stamps = [], blocking = [];
    const observer = new window.PerformanceObserver((list) => blocking.push(...list.getEntries().map((entry) => entry.duration)));
    observer.observe({ type: "longtask" });
    const start = performance.now();
    requestAnimationFrame(function tick(now) {
      stamps.push(now);
      if (now - start < duration) requestAnimationFrame(tick);
      else { observer.disconnect(); done({ gaps: stamps.slice(1).map((stamp, index) => stamp - stamps[index]), tasks: blocking }); }
    });
  }), seconds * 1000);
  const after = await metrics(), sorted = [...gaps].sort((a, b) => a - b), elapsed = gaps.reduce((total, gap) => total + gap, 0);
  await context.close();
  return { scene: query, width, fps: round(gaps.length / elapsed * 1000), p95: round(sorted[Math.floor(sorted.length * 0.95)]), worst: round(sorted.at(-1)),
    late: gaps.flatMap((gap, index) => gap > 25 ? [`${Math.round(gaps.slice(0, index).reduce((total, value) => total + value, 0))} ms: ${Math.round(gap)}`] : []), images: gaps.length, blocking: tasks.map((task) => round(task)), busyPercent: round((after.TaskDuration - before.TaskDuration) / (elapsed / 1000) * 100),
    stylePercent: round((after.RecalcStyleDuration + after.LayoutDuration - before.RecalcStyleDuration - before.LayoutDuration) / (elapsed / 1000) * 100), errors };
}

async function endure(query) {
  const { context, page, errors, session, metrics } = await open(query, 1440);
  await page.waitForLoadState("networkidle");
  const count = async () => {
    for (let pass = 0; pass < 2; pass += 1) await session.send("HeapProfiler.collectGarbage");
    const { Nodes, JSEventListeners, JSHeapUsedSize } = await metrics();
    return { nodes: Nodes, listeners: JSEventListeners, heapMiB: round(JSHeapUsedSize / 1048576, 2), animations: await page.evaluate(() => document.getAnimations().length) };
  };
  const readings = [];
  for (let index = 0; index <= times; index += 1) {
    await replay(page).click();
    // Long enough for the first steps to start their effects, then cut short: the harshest case for the clean-up.
    await page.waitForTimeout(seconds * 1000 / times);
    if (index % Math.max(1, Math.round(times / 5)) === 0) readings.push({ after: index, ...await count() });
  }
  await context.close();
  return { scene: query, readings, errors };
}

const results = [];
const work = { weight: weigh, smooth, endure }[mode];
const jobs = scenes.flatMap((scene) => (mode === "smooth" ? widths : [0]).map((width) => () => work(scene, width)));
// Smoothness is only true for a page that has the machine for itself.
const lanes = mode === "smooth" ? 1 : 4;
await Promise.all(Array.from({ length: lanes }, async () => { while (jobs.length) results.push(await jobs.shift()()); }));
const probe = await browser.newPage();
const graphics = await probe.evaluate(() => { const gl = document.createElement("canvas").getContext("webgl"); const info = gl?.getExtension("WEBGL_debug_renderer_info"); return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown"; });
const machine = { processor: cpus()[0].model.trim(), graphics, browser: `Chromium ${browser.version()}`, system: `${process.platform} ${process.arch}`, slow, seconds };
await browser.close();
server.close();
await writeFile(out, `${JSON.stringify({ mode, machine, results }, null, 2)}\n`);
console.log(JSON.stringify(machine));
for (const { files, readings, ...line } of results) {
  console.log(JSON.stringify(line));
  readings?.forEach((reading) => console.log(`   ${JSON.stringify(reading)}`));
  if (files) console.log(`   ${files.slice(0, 4).map(({ file, bytes }) => `${file} ${Math.round(bytes / 1024)}K`).join(", ")} … ${files.length} images`);
}
