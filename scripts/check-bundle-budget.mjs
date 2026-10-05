import { gzipSync } from "node:zlib";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const assetDir = fileURLToPath(new URL("../dist/assets/", import.meta.url));
const files = (await readdir(assetDir)).filter((name) => name.endsWith(".js"));
const assets = await Promise.all(files.map(async (name) => [name, await readFile(join(assetDir, name))]));
const sizes = assets.map(([name, source]) => [name, gzipSync(source).byteLength]);
const total = sizes.reduce((sum, [, size]) => sum + size, 0);
const largest = Math.max(0, ...sizes.map(([, size]) => size));
// User decision, 2026-10-02: 10 decimal MB across all built JS files, gzipped.
// This is a release guardrail, not a measured initial-load or runtime budget.
// No separate per-chunk ceiling: every chunk is already bounded by the total.
const maxTotal = 10_000_000;
const privateCatalogMarker = "CDIDLE_PRIVATE_UI_CATALOG";
if (assets.some(([, source]) => source.includes(privateCatalogMarker))) {
  console.error("Private UI catalog leaked into the public bundle");
  process.exit(1);
}
if (total > maxTotal) {
  console.error(`Bundle budget exceeded: total=${total}B (max ${maxTotal}B), largest=${largest}B`);
  process.exit(1);
}
console.log(`Bundle budget OK: ${total}B gzip JS (max ${maxTotal}B), largest chunk ${largest}B`);
