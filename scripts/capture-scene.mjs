/* global URL, Buffer, console, document, performance, Image, getComputedStyle */
/**
 * Films local pages and lays their frames out on one sheet, so that an agent can judge a motion.
 *
 *   node scripts/capture-scene.mjs <url> [<url>...] <out.png> [--click "Rejouer"] [--from 0] [--to 8000] [--every 400]
 *     [--at 0,350,900] [--clip "<css>"] [--zoom "x,y,width,height"] [--inside "<css>"] [--columns 3]
 *     [--width 1280,1024] [--height 900] [--sharp 2] [--live]
 *
 * Time is frozen, then moved by hand: timers through the Playwright clock, CSS animations and transitions one by one.
 * Every image is therefore taken at the exact time asked for, from the very first one, whatever the machine is doing.
 * `--live` films in real time instead, to look for a stutter or an image that loads late.
 *
 * Several pages, or several widths, are filmed together and set side by side at the same times.
 * --clip frames an element; --zoom keeps a part of it, in percent. --inside lists what leaves that element.
 * Times are milliseconds after the load, or after the last click. Local pages only; the browser is headless,
 * starts without any session and is closed at the end.
 */
import { chromium } from "@playwright/test";
import { parseArgs } from "node:util";

/** Time between two moves of the page: one image of a 60 Hz screen. */
const STEP = 1000 / 60;
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    click: { type: "string", multiple: true, default: [] }, clip: { type: "string" }, zoom: { type: "string", default: "0,0,100,100" },
    from: { type: "string", default: "0" }, to: { type: "string", default: "8000" }, every: { type: "string", default: "400" },
    at: { type: "string" }, inside: { type: "string" }, columns: { type: "string", default: "3" },
    width: { type: "string", default: "1280" }, height: { type: "string", default: "900" }, sharp: { type: "string", default: "1" },
    live: { type: "boolean", default: false },
  },
});
const urls = positionals.slice(0, -1), out = positionals.at(-1);
if (urls.length === 0) throw new Error("Usage: node scripts/capture-scene.mjs <url> [<url>...] <out.png> [options]");
if (urls.some((url) => !["127.0.0.1", "localhost"].includes(new URL(url).hostname))) throw new Error("Local pages only.");
const numbers = (name) => values[name].split(",").map((text) => {
  const value = Number(text);
  if (text.trim() === "" || !Number.isFinite(value) || value < 0) throw new Error(`--${name} must be a positive number`);
  return value;
});
const [from, to, every, columns, height, sharp] = ["from", "to", "every", "columns", "height", "sharp"].map((name) => numbers(name)[0]);
const zoom = numbers("zoom");
if (zoom.length !== 4 || !zoom[2] || !zoom[3]) throw new Error("--zoom must be x,y,width,height in percent");
if (!values.at && every < 1) throw new Error("--every must be at least 1");
const times = values.at ? numbers("at").sort((a, b) => a - b) : Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, index) => from + index * every);
const films = urls.flatMap((url, page) => numbers("width").map((width) => ({ url, width, name: [urls.length > 1 && `page ${page + 1}`, values.width.includes(",") && `${width} px`].filter(Boolean).join(" · ") })));
if (times.length === 0 || times.length * films.length > 80) throw new Error("Between 1 and 80 images: change the times, or film fewer pages.");
if (films.length > 6) throw new Error("Six films at most, to spare the machine.");

/** Moves every CSS animation and transition by hand; a new one starts at the step that sees it. */
function moveAnimations(milliseconds) {
  for (const animation of document.getAnimations()) {
    if (animation.playState === "finished" || animation.playState === "idle") continue;
    if (!animation.filmed) {
      // Paused by the page itself: it is not ours to move.
      if (animation.playState === "paused") continue;
      animation.pause();
      animation.currentTime = 0;
      animation.filmed = true;
      continue;
    }
    const next = Number(animation.currentTime) + milliseconds * animation.playbackRate;
    if (next >= Number(animation.effect?.getComputedTiming().endTime ?? Infinity)) animation.finish();
    else animation.currentTime = next;
  }
}

/** The framed element, and what goes out of it. */
function measure({ clip, inside }) {
  const box = (clip ? document.querySelector(clip) : document.documentElement)?.getBoundingClientRect();
  if (!box) return null;
  const outside = !inside ? [] : [...document.querySelectorAll(inside)].flatMap((element) => {
    const style = getComputedStyle(element), rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height || style.visibility === "hidden" || Number(style.opacity) < 0.05) return [];
    const gap = Math.round(Math.max(box.left - rect.left, box.top - rect.top, rect.right - box.right, rect.bottom - box.bottom));
    return gap > 0 ? [`« ${(element.getAttribute("aria-label") ?? element.textContent ?? "").trim().slice(0, 40)} » +${gap} px`] : [];
  });
  return { x: box.x, y: box.y, width: box.width, height: box.height, outside };
}

const browser = await chromium.launch();
async function shoot({ url, width, name }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: sharp });
  const problems = [], shots = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  if (!values.live) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
  await page.goto(url, { waitUntil: "networkidle" });
  const look = async () => {
    const box = await page.evaluate(measure, { clip: values.clip, inside: values.inside });
    if (!box) throw new Error(`Nothing matches ${values.clip}`);
    if (!values.clip) Object.assign(box, { x: 0, y: 0, width, height: page.viewportSize().height });
    return box;
  };
  // The whole element must be on screen, or its bottom would be missing from every image.
  const first = await look();
  if (first.y + first.height > height) await page.setViewportSize({ width, height: Math.ceil(first.y + first.height) });
  const frame = (box) => ({ x: box.x + box.width * zoom[0] / 100, y: box.y + box.height * zoom[1] / 100, width: box.width * zoom[2] / 100, height: box.height * zoom[3] / 100 });
  const click = async () => { for (const label of values.click) await page.getByRole("button", { name: label, exact: true }).first().click(); };

  if (values.live) {
    const frames = [];
    await page.screencast.start({ quality: 90, size: page.viewportSize(), onFrame: ({ data, timestamp }) => { frames.push({ data, time: timestamp }); } });
    await click();
    const start = Date.now();
    await page.waitForTimeout(times.at(-1) + 150);
    await page.screencast.stop();
    const box = await look();
    for (const time of times) {
      // The browser sends an image only when something changes: the last one still holds.
      const image = frames.filter((item) => item.time - start <= time).at(-1) ?? frames[0];
      if (image) shots.push({ data: image.data.toString("base64"), type: "jpeg", crop: frame(box), view: width, label: `${name} ${time} ms (image ${Math.round(image.time - start)})`.trim() });
    }
  } else {
    await click();
    await page.evaluate(moveAnimations, 0);
    let now = 0;
    for (const time of times) {
      while (now < time) {
        const step = Math.min(STEP, time - now);
        now += step;
        // The clock counts whole milliseconds: give it what is due, so that it never drifts.
        const due = Math.round(now) - Math.round(now - step);
        if (due > 0) await page.clock.runFor(due);
        await page.evaluate(moveAnimations, step);
      }
      // Loading is not part of the film: wait for the images this moment shows.
      await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode().catch(() => undefined))));
      const box = await look();
      for (const text of box.outside) problems.push(`${name} ${time} ms: ${text} outside`.trim());
      const data = await page.screenshot({ clip: frame(box), type: "png" });
      shots.push({ data: data.toString("base64"), type: "png", label: `${name} ${Math.round(time)} ms`.trim() });
    }
  }
  await page.close();
  return { shots, problems };
}

try {
  const started = performance.now();
  const results = [];
  // Three pages at a time are enough for this machine; a live film stays alone, so that nothing slows it down.
  const queue = [...films.entries()];
  await Promise.all(Array.from({ length: values.live ? 1 : 3 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) results[next[0]] = await shoot(next[1]);
  }));
  // Compared films share a line; a single film fills the lines one after the other.
  const across = films.length > 1 ? films.length : columns;
  const shots = films.length > 1 ? times.flatMap((_, index) => results.map((result) => result.shots[index])) : results[0].shots;
  if (shots.length === 0 || shots.some((shot) => !shot)) throw new Error("No image received.");
  const sheet = await browser.newPage();
  const picture = await sheet.evaluate(async ({ shots, across }) => {
    const images = await Promise.all(shots.map(async ({ data, type }) => {
      const image = new Image();
      image.src = `data:image/${type};base64,${data}`;
      await image.decode();
      return image;
    }));
    const cell = Math.floor(1800 / across);
    const parts = shots.map(({ crop, view }, index) => {
      const image = images[index], ratio = crop ? image.width / view : 1;
      const part = crop ? [crop.x * ratio, crop.y * ratio, crop.width * ratio, crop.height * ratio] : [0, 0, image.width, image.height];
      return { part, height: Math.round((cell - 4) * part[3] / part[2]) };
    });
    const row = Math.max(...parts.map((part) => part.height)) + 22;
    const canvas = document.createElement("canvas");
    canvas.width = cell * across; canvas.height = row * Math.ceil(shots.length / across);
    const context = canvas.getContext("2d");
    context.fillStyle = "#222"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.font = "13px sans-serif"; context.fillStyle = "#fff"; context.imageSmoothingQuality = "high";
    for (const [index, { part, height }] of parts.entries()) {
      const x = (index % across) * cell, y = Math.floor(index / across) * row;
      context.drawImage(images[index], ...part, x, y + 20, cell - 4, height);
      context.fillText(shots[index].label, x + 4, y + 14);
    }
    return canvas.toDataURL("image/png").split(",")[1];
  }, { shots, across });
  const { writeFile } = await import("node:fs/promises");
  await writeFile(out, Buffer.from(picture, "base64"));
  console.log(`${shots.length} images in ${((performance.now() - started) / 1000).toFixed(1)} s -> ${out}`);
  const problems = [...new Set(results.flatMap((result) => result.problems))];
  if (problems.length > 0) console.log(`To check:\n${problems.join("\n")}`);
} finally {
  await browser.close();
}
