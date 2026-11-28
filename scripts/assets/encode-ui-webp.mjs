// Offline canvas encoding only: no application navigation or network requests.
// Encode the cdi-069 UI textures shown on first paint to WebP.
// Lossless masters live in assets/design/cdi-069/runtime-masters/ (never bundled);
// the WebP runtime files live in src/assets/images/. The manifest records both.
// Usage: node scripts/assets/encode-ui-webp.mjs
import { createHash } from "node:crypto";
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { posix } from "node:path";

const manifestDir = "assets/design/cdi-069";
const manifestPath = `${manifestDir}/manifest.json`;
// Opaque tiles and photos tolerate a lower quality than alpha frames and buttons.
const QUALITY = { opaque: 0.82, alpha: 0.95 };
const TEXTURES = [
  ["panel-frame-9slice-v1", "ui/panels", "png", "alpha"],
  ["panel-background-tile-v2", "ui/panels", "png", "opaque"],
  ["panel-background-slate-tile-v1", "ui/panels", "png", "opaque"],
  ["panel-title-separator-v1", "ui/panels", "png", "alpha"],
  ["button-primary-oak-v1", "ui/buttons", "png", "alpha"],
  ["button-secondary-oak-v1", "ui/buttons", "png", "alpha"],
  ["button-danger-oak-v1", "ui/buttons", "png", "alpha"],
  ["button-ghost-oak-v1", "ui/buttons", "png", "alpha"],
  ["building-card-frame-v1", "ui/buildings", "png", "alpha"],
  ["building-cost-vellum-v1", "ui/buildings", "png", "alpha"],
  ["app-shell-background-v3-main-safe", "backgrounds", "jpg", "opaque"],
];

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
let manifestText = await readFile(manifestPath, "utf8");

// Edit the entry in place so the manifest keeps its hand-written compact layout.
function updateEntry(id, fields) {
  const start = manifestText.indexOf(`"id": "${id}"`);
  if (start < 0) throw new Error(`manifest entry not found: ${id}`);
  const end = manifestText.indexOf("\n    }", start);
  let block = manifestText.slice(start, end);
  const indent = block.match(/\n(\s+)"runtimePath"/)?.[1];
  if (!indent) throw new Error(`runtimePath missing in ${id}`);
  for (const key of Object.keys(fields)) {
    block = block.replace(new RegExp(`\\n\\s+"${key}": [^\\n]*?,?(?=\\n)`), "");
  }
  const lines = Object.entries(fields).map(([k, v]) => `\n${indent}"${k}": ${JSON.stringify(v)},`).join("");
  block = block.replace(/(\n\s+"status": [^\n]*,)/, `$1${lines}`);
  manifestText = manifestText.slice(0, start) + block + manifestText.slice(end);
}

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  for (const [id, folder, ext, kind] of TEXTURES) {
    const master = `${manifestDir}/runtime-masters/${id}.${ext}`;
    const runtime = `src/assets/images/${folder}/${id}.webp`;
    const source = await readFile(master);
    const mime = ext === "jpg" ? "image/jpeg" : "image/png";
    const uri = await page.evaluate(async ({ data, quality }) => {
      const image = new Image();
      image.src = data;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d").drawImage(image, 0, 0);
      return canvas.toDataURL("image/webp", quality);
    }, { data: `data:${mime};base64,${source.toString("base64")}`, quality: QUALITY[kind] });
    if (!uri.startsWith("data:image/webp;base64,")) throw new Error("WebP encoder unavailable");
    const bytes = Buffer.from(uri.split(",")[1], "base64");
    await writeFile(runtime, bytes);
    updateEntry(id, {
      runtimePath: posix.relative(manifestDir, runtime),
      runtimeSha256: hash(bytes),
      runtimeBytes: bytes.length,
      runtimeEncoding: `webp q${QUALITY[kind]}`,
      masterPath: posix.relative(manifestDir, master),
      masterSha256: hash(source),
    });
    console.log(`${id}: ${source.length} -> ${bytes.length} bytes`);
  }
} finally {
  await browser.close();
}
JSON.parse(manifestText.replace(/^﻿/, ""));
await writeFile(manifestPath, manifestText);
