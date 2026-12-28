/* global console, process, document, Image, Buffer */
/**
 * Removes the flat magenta background of a generated image and writes a transparent PNG of the same size.
 *
 *   node .claude/skills/cdidle-image-generator/scripts/cutout.mjs <image.png> <out.png>
 *
 * The colour of the background is measured on the border. Holes inside the object are opened too, and the pink
 * left on the edges is taken out. An object that is itself pink or purple would be damaged.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [source, target] = process.argv.slice(2);
if (!source || !target) throw new Error("Usage: cutout.mjs <image.png> <out.png>");
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const result = await page.evaluate(async (url) => {
    const image = new Image();
    await new Promise((done, fail) => { image.onload = done; image.onerror = fail; image.src = url; });
    const canvas = document.createElement("canvas");
    const w = canvas.width = image.width, h = canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const picture = context.getImageData(0, 0, w, h), p = picture.data;
    const border = [];
    for (let i = 0; i < w * h; i++) if (i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1) border.push(i * 4);
    const key = [0, 1, 2].map((c) => border.map((k) => p[k + c]).sort((a, b) => a - b)[border.length >> 1]);
    const pink = (k) => Math.min(p[k], p[k + 2]) - p[k + 1];
    const full = Math.min(key[0], key[2]) - key[1];
    if (full < 100) return { error: `The border is not magenta: ${key}` };
    const alpha = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = Math.max(0, Math.min(1, 1 - (pink(i * 4) - 30) / (full * 0.75 - 30)));
    for (let i = 0; i < w * h; i++) {
      const k = i * 4, a = alpha[i], x = i % w;
      if (a > 0 && a < 1) for (let c = 0; c < 3; c++) p[k + c] = Math.max(0, Math.min(255, (p[k + c] - key[c] * (1 - a)) / a));
      let edge = a < 1;
      for (let dy = -2; dy <= 2 && !edge; dy++) for (let dx = -2; dx <= 2; dx++) {
        const j = i + dy * w + dx;
        if (x + dx >= 0 && x + dx < w && j >= 0 && j < w * h && alpha[j] < 0.5) { edge = true; break; }
      }
      const spill = pink(k);
      if (edge && spill > 0) { p[k] -= spill; p[k + 2] -= spill; }
      // A nearly clear pixel keeps too little of its own colour: it would draw a green dotted line.
      if (a < 1) p[k + 1] = Math.min(p[k + 1], Math.max(p[k], p[k + 2]));
      p[k + 3] = a < 0.3 ? 0 : Math.round(a * 255);
    }
    context.putImageData(picture, 0, 0);
    let clear = 0;
    for (const a of alpha) if (a === 0) clear++;
    return { key, clear: Math.round((clear / alpha.length) * 100), url: canvas.toDataURL("image/png") };
  }, `data:image/png;base64,${readFileSync(source).toString("base64")}`);
  if (result.error) throw new Error(result.error);
  writeFileSync(target, Buffer.from(result.url.split(",")[1], "base64"));
  console.log(`${target} (background rgb ${result.key}, ${result.clear} % transparent)`);
} finally { await browser.close(); }
