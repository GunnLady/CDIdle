/* global URL, console, document, Image */
/**
 * Films a local page and lays its frames out on one sheet, so that an agent can judge a motion.
 *
 *   node scripts/capture-scene.mjs <url> <out.png> [--click "Échec"] [--from 0] [--to 8000] [--every 400]
 *     [--clip "<css selector>"] [--columns 3] [--width 1800] [--height 700]
 *
 * Times are milliseconds after the load, or after the last click. Frames come from the compositor in real time:
 * each one is labelled with its true time, which can differ slightly from the requested one.
 * Local pages only; the browser is headless, starts without any session and is closed at the end.
 */
import { chromium } from "@playwright/test";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    click: { type: "string", multiple: true, default: [] }, clip: { type: "string" },
    from: { type: "string", default: "0" }, to: { type: "string", default: "8000" }, every: { type: "string", default: "400" },
    columns: { type: "string", default: "3" }, width: { type: "string", default: "1800" }, height: { type: "string", default: "700" },
  },
});
const [url, out] = positionals;
if (!url || !out) throw new Error("Usage: node scripts/capture-scene.mjs <url> <out.png> [options]");
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("Local pages only.");
const [from, to, every, columns, width, height] = ["from", "to", "every", "columns", "width", "height"].map((name) => {
  const value = Number(values[name]);
  if (!Number.isFinite(value) || value < 0) throw new Error(`--${name} must be a positive number`);
  return value;
});
if (every < 20 || (to - from) / every > 80) throw new Error("Too many frames: raise --every or shorten the range.");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  await page.goto(url, { waitUntil: "networkidle" });

  const session = await page.context().newCDPSession(page);
  const frames = [];
  session.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    frames.push({ data, time: metadata.timestamp * 1000 });
    void session.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
  });
  await session.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: width, maxHeight: height });
  for (const name of values.click) await page.getByRole("button", { name, exact: true }).first().click();
  const start = Date.now();
  await page.waitForTimeout(to + 150);
  await session.send("Page.stopScreencast");

  const box = values.clip ? await page.locator(values.clip).first().boundingBox() : { x: 0, y: 0, width, height };
  if (!box) throw new Error(`Nothing visible for ${values.clip}`);
  // The compositor sends a frame only when the picture changes: the last one still holds.
  const shots = [];
  for (let time = from; time <= to; time += every) {
    const frame = frames.filter((item) => item.time - start <= time).at(-1) ?? frames[0];
    if (frame) shots.push({ data: frame.data, label: `${Math.round(time)} ms (image ${Math.round(frame.time - start)})` });
  }
  if (shots.length === 0) throw new Error("No frame received.");

  const sheet = await browser.newPage({ viewport: { width: 1800, height: 600 } });
  await sheet.setContent("<body style='margin:0;background:#222'><canvas></canvas></body>");
  await sheet.evaluate(async ({ shots, box, columns, view }) => {
    const cell = Math.floor(1800 / columns), row = Math.round((cell * box.height) / box.width) + 20;
    const canvas = document.querySelector("canvas");
    canvas.width = cell * columns; canvas.height = row * Math.ceil(shots.length / columns);
    const context = canvas.getContext("2d");
    context.font = "13px sans-serif"; context.fillStyle = "#fff";
    for (const [index, shot] of shots.entries()) {
      const image = new Image();
      image.src = `data:image/jpeg;base64,${shot.data}`;
      await image.decode();
      const ratio = image.width / view, x = (index % columns) * cell, y = Math.floor(index / columns) * row;
      context.drawImage(image, box.x * ratio, box.y * ratio, box.width * ratio, box.height * ratio, x, y + 20, cell - 4, row - 22);
      context.fillText(shot.label, x + 4, y + 14);
    }
  }, { shots, box, columns, view: width });
  await sheet.locator("canvas").screenshot({ path: out });
  console.log(`${shots.length} frames (${frames.length} received) -> ${out}`);
  if (problems.length > 0) console.log(`Page errors:\n${[...new Set(problems)].join("\n")}`);
} finally {
  await browser.close();
}
