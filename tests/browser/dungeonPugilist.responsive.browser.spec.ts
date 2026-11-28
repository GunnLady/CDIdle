import { expect, test } from "@playwright/test";

const pilot = "/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&pugilist-pilot=1";

for (const width of [640, 1024, 1280, 1440]) {
  test(`synchronizes the sweep and five-hit combo at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.clock.install({ time: new Date("2026-10-05T12:00:00Z") });
    await page.goto(pilot);
    await page.clock.pauseAt(new Date("2026-10-05T12:00:20Z"));
    await page.getByRole("button", { name: "Rejouer", exact: true }).click();
    const reader = page.getByTestId("contact-pilot-reader");
    const scene = page.getByTestId("dungeon-combat-scene");
    await page.clock.runFor(1600);
    await expect(reader).toHaveAttribute("data-playback-visible-count", "2");
    await expect(scene.locator('[data-contact-pace="sweep"]')).toHaveCount(1);
    await expect(scene.locator('[data-contact-reaction="single"]')).toHaveCount(3);
    await expect(scene.getByTestId("dungeon-contact-mark")).toHaveCount(3);
    await page.clock.runFor(1200);
    await expect(scene.locator('[data-contact-pace="earth"]')).toHaveCount(1);
    await expect(scene.getByTestId("dungeon-combat-action-effect")).toHaveCount(0);
    await page.clock.runFor(1200);
    await expect(scene.locator('[data-contact-pace="wind"]')).toHaveCount(1);
    await expect(scene.getByTestId("dungeon-combat-action-effect")).toHaveCount(0);
    await page.clock.runFor(1200);
    await expect(reader).toHaveAttribute("data-playback-visible-count", "5");
    const target = scene.locator('[data-testid="dungeon-combat-actor"][data-actor-id*="rat-b"]');
    const combo = scene.locator('[data-contact-pace="combo"]');
    await expect(combo).toHaveAttribute("data-contact-count", "5");
    await expect(combo).toHaveCSS("animation-iteration-count", "5");
    await expect(combo).toHaveCSS("animation-duration", "0.16s");
    const comboMarks = scene.locator('[data-testid="dungeon-contact-mark"][data-slash-pace="combo"]');
    await expect(comboMarks).toHaveCount(5);
    expect(await comboMarks.evaluateAll((marks) => marks.map((mark) => mark.getAttribute("data-combo-hit")))).toEqual(["0", "1", "2", "3", "4"]);
    for (const [duration, hp] of [[220, 22], [160, 16], [160, 12], [160, 5], [160, 0]]) {
      await page.clock.runFor(duration);
      await expect(target.getByLabel(new RegExp(`PV de Rat galeux : ${hp} sur 45`))).toBeVisible();
    }
    const labels = target.locator('[data-testid="dungeon-combat-effect"]:is([data-kind="damage"], [data-kind="critical"], [data-kind="defeat"])');
    await expect(labels).toHaveCount(5);
    await labels.evaluateAll((nodes) => nodes.forEach((node) => {
      const animation = node.getAnimations()[0];
      animation.pause();
      animation.currentTime = Number(animation.effect!.getTiming().delay) + 200;
    }));
    const boxes = await labels.evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { x: box.x, y: box.y, right: box.right, bottom: box.bottom };
    }));
    const stage = (await scene.getByTestId("dungeon-combat-stage").boundingBox())!;
    for (const [index, box] of boxes.entries()) {
      expect(box.x).toBeGreaterThanOrEqual(stage.x);
      expect(box.right).toBeLessThanOrEqual(stage.x + stage.width);
      expect(box.y).toBeGreaterThanOrEqual(stage.y);
      for (const other of boxes.slice(index + 1)) {
        expect(box.right <= other.x || other.right <= box.x || box.bottom <= other.y || other.bottom <= box.y).toBe(true);
      }
    }
    await page.clock.runFor(1140);
    await expect(reader).toHaveAttribute("data-playback-complete", "true");
    await expect(scene.getByTestId("dungeon-contact-mark")).toHaveCount(0);
    await expect(scene.getByTestId("dungeon-combat-effect")).toHaveCount(0);
  });
}

for (const speed of [1, 2]) {
test(`stops a lethal combo after its second contact at speed ${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-05T12:00:00Z") });
  await page.goto(`${pilot}&contact-lethal=1`);
  await page.clock.pauseAt(new Date("2026-10-05T12:00:20Z"));
  if (speed === 2) await page.getByRole("button", { name: "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(5200 / speed);
  await expect(page.locator('[data-contact-pace="combo"]')).toHaveAttribute("data-contact-count", "2");
  await expect(page.locator('[data-contact-pace="combo"]')).toHaveCSS("animation-iteration-count", "2");
  await expect(page.locator('[data-contact-pace="combo"]')).toHaveCSS("animation-duration", speed === 2 ? "0.08s" : "0.16s");
  await expect(page.locator('[data-testid="dungeon-contact-mark"][data-slash-pace="combo"]')).toHaveCount(2);
  await page.clock.runFor(380 / speed);
  await expect(page.getByLabel(/PV de Rat galeux : 0 sur 27/)).toBeVisible();
});
}

test("keeps all five results available without animation", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-05T12:00:00Z") });
  await page.goto(`${pilot}&animations=0`);
  await page.clock.pauseAt(new Date("2026-10-05T12:00:20Z"));
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(5200);
  const numbers = page.locator('[data-testid="dungeon-combat-effect"]:is([data-kind="damage"], [data-kind="critical"], [data-kind="defeat"])');
  await expect(numbers).toHaveCount(5);
  for (const number of await numbers.all()) {
    await expect(number).toHaveCSS("animation-name", "none");
    await expect(number).toBeVisible();
  }
  await expect(page.locator('[data-contact-pace="combo"]')).toHaveCSS("animation-name", "none");
  await expect(page.getByTestId("dungeon-contact-mark").first()).toBeHidden();
});
