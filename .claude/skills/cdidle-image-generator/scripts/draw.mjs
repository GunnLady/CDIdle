/* global console, fetch, process, setTimeout, FormData, Blob, Buffer, URL, URLSearchParams */
/**
 * Draws one image with FLUX.2 klein 4B (Apache 2.0) on this computer, then frees the graphics card.
 *
 *   node .claude/skills/cdidle-image-generator/scripts/draw.mjs --prompt-file prompt.md --out image.png [--ref reference.png]... [--seed 1]
 *     [--width 1344] [--height 768] [--steps 4] [--transparent]
 *
 * With --transparent, the magenta background asked for in the prompt is removed (see cutout.mjs).
 *
 * ComfyUI runs hidden, reachable from this computer only, without its paid online nodes.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: {
  "prompt-file": { type: "string" }, out: { type: "string" }, ref: { type: "string", multiple: true, default: [] },
  seed: { type: "string", default: "1" }, width: { type: "string", default: "1344" }, height: { type: "string", default: "768" }, steps: { type: "string", default: "4" },
  transparent: { type: "boolean", default: false },
} });
if (!values["prompt-file"] || !values.out) throw new Error("--prompt-file and --out are required");
const [seed, width, height, steps] = [values.seed, values.width, values.height, values.steps].map(Number);
const home = "C:/ComfyUI";
const root = join(home, "ComfyUI_windows_portable");
if (!existsSync(root)) throw new Error(`ComfyUI is not installed in ${home}`);
const port = 8199, api = `http://127.0.0.1:${port}`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const graph = {
  unet: { class_type: "UNETLoader", inputs: { unet_name: "flux-2-klein-4b.safetensors", weight_dtype: "default" } },
  clip: { class_type: "CLIPLoader", inputs: { clip_name: "qwen_3_4b.safetensors", type: "flux2", device: "default" } },
  vae: { class_type: "VAELoader", inputs: { vae_name: "flux2-vae.safetensors" } },
  text: { class_type: "CLIPTextEncode", inputs: { clip: ["clip", 0], text: readFileSync(values["prompt-file"], "utf8").trim() } },
  none: { class_type: "ConditioningZeroOut", inputs: { conditioning: ["text", 0] } },
  latent: { class_type: "EmptyFlux2LatentImage", inputs: { width, height, batch_size: 1 } },
  noise: { class_type: "RandomNoise", inputs: { noise_seed: seed } },
  sampler: { class_type: "KSamplerSelect", inputs: { sampler_name: "euler" } },
  sigmas: { class_type: "Flux2Scheduler", inputs: { steps, width, height } },
};
let positive = ["text", 0], negative = ["none", 0];
const started = Date.now();
const log = openSync(join(home, "last-run.log"), "w");
const server = spawn(join(root, "python_embeded", "python.exe"),
  ["-s", join(root, "ComfyUI", "main.py"), "--listen", "127.0.0.1", "--port", String(port), "--disable-auto-launch", "--disable-api-nodes"],
  { cwd: root, windowsHide: true, stdio: ["ignore", log, log] });
let stopped = false;
server.on("exit", () => { stopped = true; });
server.on("error", (error) => { stopped = true; console.error(error.message); });
try {
  for (;;) {
    if (stopped) throw new Error("ComfyUI stopped: see C:/ComfyUI/last-run.log");
    if (Date.now() - started > 240_000) throw new Error("ComfyUI did not start in time: see C:/ComfyUI/last-run.log");
    if (await fetch(`${api}/system_stats`).then((response) => response.ok, () => false)) break;
    await wait(500);
  }
  const ready = Date.now();
  for (const [index, file] of values.ref.entries()) {
    const form = new FormData();
    form.append("image", new Blob([readFileSync(file)]), `ref-${index}-${basename(file)}`);
    form.append("overwrite", "true");
    const { name } = await fetch(`${api}/upload/image`, { method: "POST", body: form }).then((response) => response.json());
    graph[`load${index}`] = { class_type: "LoadImage", inputs: { image: name } };
    graph[`size${index}`] = { class_type: "ImageScaleToTotalPixels", inputs: { image: [`load${index}`, 0], upscale_method: "lanczos", megapixels: 1, resolution_steps: 16 } };
    graph[`code${index}`] = { class_type: "VAEEncode", inputs: { pixels: [`size${index}`, 0], vae: ["vae", 0] } };
    graph[`with${index}`] = { class_type: "ReferenceLatent", inputs: { conditioning: positive, latent: [`code${index}`, 0] } };
    graph[`less${index}`] = { class_type: "ReferenceLatent", inputs: { conditioning: negative, latent: [`code${index}`, 0] } };
    positive = [`with${index}`, 0]; negative = [`less${index}`, 0];
  }
  graph.guide = { class_type: "CFGGuider", inputs: { model: ["unet", 0], positive, negative, cfg: 1 } };
  graph.draw = { class_type: "SamplerCustomAdvanced", inputs: { noise: ["noise", 0], guider: ["guide", 0], sampler: ["sampler", 0], sigmas: ["sigmas", 0], latent_image: ["latent", 0] } };
  graph.image = { class_type: "VAEDecode", inputs: { samples: ["draw", 0], vae: ["vae", 0] } };
  graph.save = { class_type: "SaveImage", inputs: { images: ["image", 0], filename_prefix: "draw" } };

  const queued = await fetch(`${api}/prompt`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: graph }) }).then((response) => response.json());
  if (!queued.prompt_id) throw new Error(JSON.stringify(queued, null, 1));
  for (;;) {
    if (stopped) throw new Error("ComfyUI stopped while drawing: see C:/ComfyUI/last-run.log");
    if (Date.now() - ready > 480_000) throw new Error("Drawing took more than 8 minutes");
    const entry = (await fetch(`${api}/history/${queued.prompt_id}`).then((response) => response.json()))[queued.prompt_id];
    if (entry?.status?.status_str === "error") throw new Error(JSON.stringify(entry.status.messages.at(-1), null, 1).slice(0, 2000));
    const image = entry?.outputs?.save?.images?.[0];
    if (image) {
      const bytes = await fetch(`${api}/api/view?${new URLSearchParams(image)}`).then((response) => response.arrayBuffer());
      writeFileSync(values.out, Buffer.from(bytes));
      console.log(`${values.out} (start ${Math.round((ready - started) / 1000)} s, drawing ${Math.round((Date.now() - ready) / 1000)} s)`);
      break;
    }
    await wait(700);
  }
} finally {
  if (!stopped) server.kill();
}
if (values.transparent) {
  const cut = spawnSync(process.execPath, [fileURLToPath(new URL("cutout.mjs", import.meta.url)), values.out, values.out], { stdio: "inherit" });
  process.exitCode = cut.status ?? 1;
}
process.exit(process.exitCode ?? 0);
