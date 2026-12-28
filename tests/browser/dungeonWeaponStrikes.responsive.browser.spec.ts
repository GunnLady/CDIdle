import { expect, test } from "@playwright/test";

const page_ = "/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=weapons&pack=";
const start = new Date("2026-10-01T12:00:00Z");
const pausedAt = new Date("2026-10-01T12:00:20Z");

for (const [speed, pack, strikes] of [
  [1, "melee", ["slash", "stab", "smash"]], [2, "melee", ["slash", "stab", "smash"]],
  [1, "ranged", ["arcane", "bullet", "sound"]], [2, "ranged", ["arcane", "bullet", "sound"]],
] as const) {
  test(`draws ${pack} weapons on the body of their target, in time with the damage, at ×${speed}`, async ({ page }) => {
    await page.clock.install({ time: start });
    const seen = new Map<string, { away: number; delays: number[] }>();
    await page.goto(page_ + pack);
    await page.clock.pauseAt(pausedAt);
    await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
    await page.getByRole("button", { name: "Rejouer", exact: true }).click();
    // Lets a hit left by the previous playback go away.
    await page.clock.runFor(100);
    for (const strike of strikes) {
      const mark = page.locator(pack === "melee" ? `[data-strike="${strike}"]` : `[data-spell-layer="${strike}"]`).first();
      for (let step = 0; step < 200 && await mark.locator("g g").count() === 0; step += 1) await page.clock.runFor(50);
      seen.set(strike, await mark.evaluate(async (node, melee) => {
        const { measureVisibleBody } = await import(/* @vite-ignore */ `${"/src/components/dungeon/visibleBody.ts"}`);
        const stage = node.closest("[data-testid='dungeon-combat-stage']")!;
        const target = melee ? node.closest("[data-actor-id]")! : stage.querySelector("[data-spell-cast]")!;
        for (const animation of stage.getAnimations({ subtree: true })) { animation.pause(); animation.currentTime = 0; }
        const image = target.querySelector("img")!;
        const shell = image.parentElement!.getBoundingClientRect();
        const body = measureVisibleBody(image);
        const y = shell.top + ((body.top + body.height * 0.45) / 100) * shell.height;
        const x = shell.left + (body.centre! / 100) * shell.width;
        const hit = melee ? node : node.querySelector(":scope > g:last-of-type")!;
        const matrix = (hit as SVGGraphicsElement).getScreenCTM()!;
        return {
          away: Math.hypot(matrix.e - x, matrix.f - y),
          delays: node.getAnimations({ subtree: true }).map((animation) => Number(animation.effect!.getTiming().delay)),
        };
      }, pack === "melee"));
    }
    for (const [strike, { away, delays }] of seen) {
      expect(away, strike).toBeLessThan(3);
      const hit = (["slash", "stab", "smash"].includes(strike) ? 160 : 430) * (2 / speed);
      expect(delays.some((delay) => Math.abs(delay - hit) < 25 * (2 / speed)), strike).toBe(true);
      expect(Math.min(...delays), strike).toBeGreaterThanOrEqual(0);
    }
  });
}

for (const team of ["enemies", "heroes"] as const) {
test(`hits every one of the ${team} on its visible body`, async ({ page }) => {
  await page.clock.install({ time: start });
  await page.goto(`${page_}melee`);
  await page.locator(`[data-team="${team}"] img`).first().waitFor();
  // The fight stands still while its pictures are swapped.
  await page.clock.pauseAt(pausedAt);
  const missed = await page.evaluate(async (side) => {
    const path = (file: string) => `/src/${file}`;
    const { measureVisibleBody } = await import(/* @vite-ignore */ path("components/dungeon/visibleBody.ts"));
    const { loadEncounterVisualAsset } = await import(/* @vite-ignore */ path("assets/encounterVisuals.ts"));
    const { UNDERCITY_ZONES } = await import(/* @vite-ignore */ "/shared/domain/undercity.ts" as string);
    const keys: string[] = UNDERCITY_ZONES.flatMap((zone: { encounters: { id: string; members: { key: string }[] }[]; elite: never; boss: never }) => [...zone.encounters, zone.elite, zone.boss])
      .flatMap((blueprint: { id: string; members: { key: string }[] }) => blueprint.members.map((member) => `undercity:${blueprint.id}:${member.key}`));
    const { CANONICAL_HERO_CLASSES } = await import(/* @vite-ignore */ "/shared/domain/hero-classes.ts" as string);
    const { HERO_PORTRAIT_VARIANT_COUNT } = await import(/* @vite-ignore */ "/shared/domain/hero-portrait-identity.ts" as string);
    const portraits = (CANONICAL_HERO_CLASSES as string[]).flatMap((classType) => ["Male", "Female"].flatMap((gender) =>
      Array.from({ length: HERO_PORTRAIT_VARIANT_COUNT }, (_, variant) => `${classType}_${gender}_${variant}@combat_idle`)));
    const pictures = side === "enemies" ? keys : portraits;
    const image = document.querySelector<HTMLImageElement>(`[data-team="${side}"] img`)!.cloneNode() as HTMLImageElement;
    document.querySelector(`[data-team="${side}"] img`)!.parentElement!.append(image);
    const failures: string[] = [];
    for (const key of pictures) {
      const { url, descriptor } = await loadEncounterVisualAsset(key);
      image.dataset.visualFit = descriptor.fit ?? "contain";
      image.style.setProperty("--visual-scale", String(descriptor.scale));
      image.src = url;
      await image.decode();
      const body = measureVisibleBody(image);
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      // The drawing is wider than this: painted body must lie at its centre or right beside it.
      const x = ((body.centre! - body.sprite.left) / body.sprite.width) * canvas.width;
      const y = ((body.top + body.height * 0.45 - body.sprite.top) / body.sprite.height) * canvas.height;
      const reach = Math.max(3, Math.round(canvas.width * 0.03));
      const { data } = context.getImageData(Math.round(x) - reach, Math.round(y) - reach, reach * 2, reach * 2);
      if (!data.some((value, index) => index % 4 === 3 && value > 200)) failures.push(key);
    }
    return { count: pictures.length, failures };
  }, team);
  if (team === "enemies") expect(missed.count).toBe(63);
  else expect(missed.count).toBeGreaterThanOrEqual(100);
  expect(missed.failures).toEqual([]);
});
}

for (const reduced of [false, true]) {
  test(`draws nothing when animations are ${reduced ? "reduced" : "off"}`, async ({ page }) => {
    await page.clock.install({ time: start });
    if (reduced) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${page_}melee${reduced ? "" : "&animations=0"}`);
    for (const team of ["heroes", "enemies"]) await page.locator(`[data-team="${team}"] img`).first().waitFor();
    await page.clock.pauseAt(pausedAt);
    await page.getByRole("button", { name: "Rejouer", exact: true }).click();
    // Lets a hit left by the previous playback go away.
    await page.clock.runFor(100);
    // Read together, since a hit can leave the page between two calls.
    const shown = () => page.evaluate(() => [...document.querySelectorAll("[data-strike]")].map((mark) => getComputedStyle(mark).display));
    let seen = await shown();
    for (let step = 0; step < 200 && seen.length === 0; step += 1) { await page.clock.runFor(50); seen = await shown(); }
    expect(new Set(seen)).toEqual(new Set(["none"]));
  });
}
