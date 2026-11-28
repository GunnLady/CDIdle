// Offline canvas encoding only: no application navigation or network requests.
// Encode the normalized hero portraits and combat poses that the client still loaded as PNG.
// Masters stay in <set>/normalized-alpha-v1/{male,female}/*.png; runtime files are written to
// <set>/runtime-webp-v1/{male,female}/*.webp with the quality already validated for the
// CDI-152..157 combat sprites. Alpha is preserved losslessly by the browser WebP encoder.
// Usage: node scripts/assets/encode-hero-runtime-webp.mjs
import { chromium } from "playwright";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const HERO_RUNTIME_WEBP_SETS = [
  "cdi-136", "cdi-137", "cdi-138", "cdi-139", "cdi-140", "cdi-141", "cdi-142",
  "cdi-143", "cdi-144", "cdi-145", "cdi-148", "cdi-149", "cdi-150", "cdi-151",
];
const QUALITY = 0.94;
const root = "assets/design/hero-sprites";

const browser = await chromium.launch({ headless: true });
let before = 0;
let after = 0;
try {
  const page = await browser.newPage();
  for (const set of HERO_RUNTIME_WEBP_SETS) {
    for (const gender of ["female", "male"]) {
      const sourceDir = join(root, set, "normalized-alpha-v1", gender);
      const targetDir = join(root, set, "runtime-webp-v1", gender);
      await mkdir(targetDir, { recursive: true });
      for (const file of (await readdir(sourceDir)).filter((name) => name.endsWith(".png")).sort()) {
        const png = await readFile(join(sourceDir, file));
        const uri = await page.evaluate(async ({ data, quality }) => {
          const image = new Image();
          image.src = data;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          canvas.getContext("2d").drawImage(image, 0, 0);
          return canvas.toDataURL("image/webp", quality);
        }, { data: `data:image/png;base64,${png.toString("base64")}`, quality: QUALITY });
        if (!uri.startsWith("data:image/webp;base64,")) throw new Error("WebP encoder unavailable");
        const webp = Buffer.from(uri.split(",")[1], "base64");
        await writeFile(join(targetDir, file.replace(/\.png$/, ".webp")), webp);
        before += png.length;
        after += webp.length;
      }
    }
    console.log(`${set}: done`);
  }
} finally {
  await browser.close();
}
console.log(`PNG ${(before / 1048576).toFixed(1)} MB -> WebP ${(after / 1048576).toFixed(1)} MB`);
