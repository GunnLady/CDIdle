import { expect, test } from "@playwright/test";

for (const width of [640, 1024, 1440]) {
test(`keeps outlined results and mana costs readable at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(5200);
  expect(await page.evaluate(async () => (await document.fonts.load('800 24px "Grenze"')).length)).toBe(1);
  const critical = page.locator('[data-kind="critical"]');
  await expect(critical).toHaveAccessibleName(/Critique −12/);
  await expect(critical).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(critical).toHaveCSS("font-family", 'Grenze, serif');
  await critical.evaluate((node) => {
    const animation = node.getAnimations()[0];
    animation.pause(); animation.currentTime = Number(animation.effect!.getTiming().delay) + 200;
  });
  const cost = page.locator('[data-kind="mana-spent"]');
  await expect(cost).toHaveCount(1);
  await cost.evaluate((node) => {
    const animation = node.getAnimations()[0];
    animation.pause(); animation.currentTime = 150;
  });
  const sourceId = await cost.getAttribute("data-target-actor-id");
  const row = page.locator(`[data-actor-id="${sourceId}"] [data-testid="dungeon-combat-mana-row"]`);
  await expect(cost.locator('..')).toHaveAttribute("data-testid", "dungeon-combat-mana-effects");
  const gauges = row.locator('..');
  const bar = (await gauges.boundingBox())!;
  const number = (await cost.boundingBox())!;
  expect(number.y).toBeGreaterThan(bar.y + bar.height);
  expect(Math.abs(number.x + number.width / 2 - bar.x - bar.width / 2)).toBeLessThan(2);
  // Reproduce a foreground actor covering the exact cost position. Its child
  // must remain below the cost even with a high z-index inside that actor.
  expect(await cost.evaluate((node) => {
    const stage = node.closest<HTMLElement>('[data-testid="dungeon-combat-stage"]')!;
    const actors = Array.from(stage.querySelectorAll<HTMLElement>('[data-testid="dungeon-combat-actor"]'));
    const source = actors.find((actor) => actor.dataset.actorId === node.getAttribute("data-target-actor-id"))!;
    const front = actors.find((actor) => actor !== source)!;
    const previous = front.style.cssText;
    const oldPointer = (node as HTMLElement).style.pointerEvents;
    const box = node.getBoundingClientRect();
    const bounds = stage.getBoundingClientRect();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const blocker = document.createElement("div");
    blocker.style.cssText = "position:absolute;left:-8px;top:-8px;width:16px;height:16px;background:red;z-index:999;pointer-events:auto";
    try {
      front.style.left = `${x - bounds.x - stage.clientLeft}px`;
      front.style.top = `${y - bounds.y - stage.clientTop}px`;
      front.style.transform = "none";
      front.style.zIndex = String(Number(getComputedStyle(source).zIndex) + 1);
      front.append(blocker);
      (node as HTMLElement).style.pointerEvents = "auto";
      const stack = document.elementsFromPoint(x, y);
      return stack.includes(blocker) && node.contains(stack[0]);
    } finally {
      blocker.remove(); front.style.cssText = previous;
      (node as HTMLElement).style.pointerEvents = oldPointer;
    }
  })).toBe(true);
  // Reflow must move the overlay with the bar without restarting its animation.
  for (const nextWidth of [width === 640 ? 1440 : 640, width]) {
    await page.setViewportSize({ width: nextWidth, height: 1000 });
    await expect.poll(async () => {
      const barBox = (await gauges.boundingBox())!;
      const costBox = (await cost.boundingBox())!;
      return Math.max(Math.abs(costBox.y - barBox.y - barBox.height - 4.8),
        Math.abs(costBox.x + costBox.width / 2 - barBox.x - barBox.width / 2));
    }).toBeLessThan(2);
    expect(await cost.evaluate((node) => node.getAnimations()[0].currentTime)).toBe(150);
  }
  const stage = (await page.getByTestId("dungeon-combat-stage").boundingBox())!;
  for (const element of [critical, cost, page.locator('[data-kind="skill"]')]) {
    const box = (await element.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(stage.x);
    expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width);
    expect(box.y).toBeGreaterThanOrEqual(stage.y);
    expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height);
  }
  await page.clock.runFor(3600);
  const recipient = page.getByTestId("dungeon-combat-actor").filter({ has: page.locator('[data-contact-reaction="double"]') });
  const normalHit = recipient.locator('[data-kind="damage"]');
  const criticalHit = recipient.locator('[data-kind="critical"]');
  for (const hit of [normalHit, criticalHit]) {
    await hit.evaluate((node) => {
      const animation = node.getAnimations()[0];
      animation.pause(); animation.currentTime = 450;
    });
  }
  const normalBox = (await normalHit.boundingBox())!;
  const criticalBox = (await criticalHit.boundingBox())!;
  expect(criticalBox.y + criticalBox.height).toBeLessThan(normalBox.y);
  expect(criticalBox.y).toBeGreaterThanOrEqual(stage.y);
});
}

test("loads all red slash frames with an empty terminal cell", async ({ page }) => {
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  for (const [name, frames] of [["horizontal", 7], ["vertical", 6], ["diagonal", 7]] as const) {
    const cells = await page.evaluate(async ({ name, frames }) => {
      const img = new Image();
      img.src = `/assets/dungeon/contact-slashes/${name}.svg`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth / (frames + 1);
      canvas.height = img.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      return Array.from({ length: frames + 1 }, (_, index) => {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(img, -index * canvas.width, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let opaqueRed = 0, white = 0, painted = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] === 0) continue;
          painted++;
          if (pixels[i + 3] > 240 && pixels[i] > 180 && pixels[i + 1] < 40 && pixels[i + 2] < 60) opaqueRed++;
          if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 180) white++;
        }
        return { opaqueRed, white, painted };
      });
    }, { name, frames });
    expect(cells.reduce((total, cell) => total + cell.opaqueRed, 0)).toBeGreaterThan(0);
    for (const cell of cells.slice(0, frames)) {
      expect(cell.painted).toBeGreaterThan(0);
      expect(cell.white).toBe(0);
    }
    expect(cells[frames].painted).toBe(0);
  }
});

test("switches speed after the current double hit and preserves older labels", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await expect(page.getByRole("button", { name: "Normal", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(8900);
  const scene = page.getByTestId("dungeon-combat-scene");
  const motion = page.locator('[data-active="true"] [data-contact-pace]');
  const health = page.getByTestId("dungeon-combat-actor")
    .filter({ has: page.locator('[data-contact-reaction="double"]') }).locator('[data-resource="health"]');
  const label = page.locator('[data-kind="skill"]').filter({ hasText: "Double entaille" });
  await page.getByRole("button", { name: "×2", exact: true }).click();
  await expect(scene).toHaveAttribute("data-playback-speed", "1");
  await expect(motion).toHaveCSS("animation-duration", "0.8s");
  await expect(label).toHaveCSS("animation-duration", "2.6s");
  await page.clock.runFor(119);
  await expect(health).toHaveAttribute("aria-valuenow", "34");
  await page.clock.runFor(1);
  await expect(health).toHaveAttribute("aria-valuenow", "30");
  await page.clock.runFor(159);
  await expect(health).toHaveAttribute("aria-valuenow", "30");
  await page.clock.runFor(1);
  await expect(health).toHaveAttribute("aria-valuenow", "24");
  await page.clock.runFor(820);
  await expect(scene).toHaveAttribute("data-playback-speed", "2");
  await expect(label).toHaveCSS("animation-duration", "2.6s");
  await page.clock.runFor(50);
  await page.getByRole("button", { name: "Normal", exact: true }).click();
  await page.clock.runFor(550);
  await expect(scene).toHaveAttribute("data-playback-speed", "1");
  await expect(page.getByTestId("contact-pilot-reader")).toHaveAttribute("data-playback-visible-count", "10");
  await expect(motion).toHaveCSS("animation-duration", "0.8s");
});

for (const speed of [1, 2] as const) {
const scale = 2 / speed;
test(`clears old damage before the next heavy skill at speed ${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(2000 * scale);
  const oldDamage = page.locator('[data-testid="dungeon-combat-actor"]')
    .filter({ has: page.locator('[data-visual-key="undercity:rat-pack:c"]') }).locator('[data-kind="damage"]');
  await expect(oldDamage).toHaveText("−6");
  await expect(oldDamage).toHaveCSS("animation-duration", `${0.4 * scale}s`);
  // CSS has its own clock: seek to the next action's boundary explicitly.
  const lifetime = await oldDamage.evaluate((node, elapsed) => {
    const animation = node.getAnimations()[0];
    const timing = animation.effect!.getTiming();
    animation.pause(); animation.currentTime = elapsed;
    return Number(timing.delay) + Number(timing.duration);
  }, 600 * scale);
  expect(lifetime).toBeLessThan(600 * scale);
  await expect(oldDamage).toHaveCSS("opacity", "0");
  await page.clock.runFor(600 * scale);
  const heavy = page.locator('[data-kind="critical"]');
  await expect(heavy).toHaveText("CRIT−12");
  await expect(heavy).toHaveCSS("animation-duration", `${0.5 * scale}s`);
  await expect(page.locator('[data-kind="skill"]').filter({ hasText: "Frappe lourde" }))
    .toHaveCSS("animation-duration", `${1.3 * scale}s`);
});

test(`flashes the second hit as critical without coloring the first at speed ${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(4400 * scale);
  const target = page.locator('[data-contact-reaction="double"]');
  const normal = target.locator('[data-hit-flash="normal"]');
  const critical = target.locator('[data-hit-flash="critical"]');
  await expect(normal).toHaveCount(1);
  await expect(critical).toHaveCount(1);
  await expect(normal).toHaveCSS("animation-delay", `${0.11 * scale}s`);
  await expect(critical).toHaveCSS("animation-delay", `${0.19 * scale}s`);
  await expect(normal).toHaveCSS("animation-duration", "0.07s");
  await expect(critical).toHaveCSS("animation-duration", "0.12s");
  const flashes = await target.evaluate((node, scale) => {
    const normal = node.querySelector('[data-hit-flash="normal"]')!;
    const critical = node.querySelector('[data-hit-flash="critical"]')!;
    return [0, 110 * scale + 10, 190 * scale + 10, 190 * scale + 121].map((time) => {
      for (const element of [normal, critical]) for (const animation of element.getAnimations()) {
        animation.pause(); animation.currentTime = time;
      }
      return { normal: getComputedStyle(normal).filter, critical: getComputedStyle(critical).filter };
    });
  }, scale);
  expect(flashes[0]).toEqual({ normal: "none", critical: "none" });
  expect(flashes[1].normal).toContain("brightness(1.5)");
  expect(flashes[1].critical).toBe("none");
  expect(flashes[2].normal).toBe("none");
  expect(flashes[2].critical).toContain("brightness(1.9)");
  expect(flashes[2].critical).toContain("drop-shadow");
  expect(flashes[3]).toEqual({ normal: "none", critical: "none" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(critical).toHaveCSS("animation-name", "none");
  await expect(normal).toHaveCSS("animation-name", "none");
});

test(`shakes and highlights only the struck sprite on both teams at speed ${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  for (const [team, elapsed] of [["enemies", 800], ["heroes", 5400]] as const) {
    await page.clock.runFor(elapsed * scale);
    const sprite = page.locator(`[data-team="${team}"] [data-contact-reaction][data-reaction="impact"]`);
    await expect(sprite).toHaveCount(1);
    await expect(sprite).toHaveCSS("animation-delay", `${0.16 * scale}s`);
    const samples = await sprite.evaluate((node) => {
      const animation = node.getAnimations()[0];
      const timing = animation.effect!.getTiming();
      animation.pause();
      return [-0.1, 0.2, 0.42, 0.62, 1].map((fraction) => {
        animation.currentTime = Number(timing.delay) + Number(timing.duration) * fraction;
        const css = getComputedStyle(node);
        return { x: new DOMMatrix(css.transform).m41, filter: css.filter };
      });
    });
    for (const sample of [samples[0], samples[4]]) {
      expect(sample.x).toBe(0);
      // Chromium may serialize the neutral endpoint as identity filter functions.
      expect(["none", "brightness(1) sepia(0) saturate(1) drop-shadow(rgba(0, 0, 0, 0) 0px 0px 0px)"]).toContain(sample.filter);
    }
    expect(samples[1].filter).toBe("none");
    const flash = sprite.locator('[data-hit-flash="normal"]');
    await expect(flash).toHaveCount(1);
    await expect(flash).toHaveCSS("animation-delay", `${0.16 * scale}s`);
    await expect(flash).toHaveCSS("animation-duration", "0.07s");
    expect(samples[1].x * samples[2].x).toBeLessThan(0);
    expect(samples[2].x * samples[3].x).toBeLessThan(0);
  }
});

test(`leaves a clear rest before the next independent slash at speed ${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(10000 / speed);
  const reader = page.getByTestId("contact-pilot-reader");
  await expect(reader).toHaveAttribute("data-playback-visible-count", "9");
  const target = page.getByTestId("dungeon-combat-actor").filter({ has: page.locator('[data-visual-key="undercity:rat-pack:a"]') });
  const slash = target.getByTestId("dungeon-contact-mark").last();
  await slash.evaluate((node, time) => {
    for (const animation of node.getAnimations({ subtree: true })) {
      animation.pause(); animation.currentTime = time;
    }
  }, 1050 / speed);
  await expect(slash).toHaveCSS("visibility", "hidden");
  await page.clock.runFor(1198 / speed);
  await expect(reader).toHaveAttribute("data-playback-visible-count", "9");
  await page.clock.runFor(2 / speed);
  await expect(reader).toHaveAttribute("data-playback-visible-count", "10");
});

test(`uses one reinforced dagger stroke and opposing Double entaille angles at speed ${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(2000 * scale);
  const normal = page.locator('[data-contact-style="thrust"][data-testid="dungeon-contact-mark"]').last();
  await expect(normal).toHaveAttribute("data-slash-pace", "normal");
  expect(await normal.evaluate((node) => getComputedStyle(node, "::after").content)).toBe("none");
  await page.clock.runFor(1800 * scale);
  const sweep = page.locator('[data-slash-pace="quick"]');
  await expect(sweep).toHaveCount(1);
  const shape = await sweep.evaluate((node) => ({
    width: parseFloat(getComputedStyle(node).width),
    height: parseFloat(getComputedStyle(node).height),
    art: getComputedStyle(node, "::before").backgroundImage,
    animation: getComputedStyle(node, "::before").animationName,
    angle: getComputedStyle(node).getPropertyValue("--dagger-angle").trim(),
    strokeHeight: parseFloat(getComputedStyle(node, "::before").height),
    second: getComputedStyle(node, "::after").content,
  }));
  expect(shape.width / shape.height).toBeGreaterThan(2);
  expect(shape.width).toBeGreaterThan(110);
  expect(shape.art).toBe("none");
  expect(shape.animation).toContain("dagger-slash");
  expect(shape.angle).toBe("0deg");
  expect(shape.strokeHeight).toBeGreaterThan(20);
  expect(shape.second).toBe("none");
  await page.clock.runFor(600 * scale);
  const cross = page.locator('[data-slash-pace="double"]');
  await expect(cross).toHaveCount(2);
  const angles = await cross.evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    const matrix = new DOMMatrix(getComputedStyle(node, "::before").transform);
    return { angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI,
      art: getComputedStyle(node, "::before").backgroundImage,
      x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }));
  expect(angles[0].angle).toBeCloseTo(-40);
  expect(angles[1].angle).toBeCloseTo(40);
  for (const slash of angles) expect(slash.art).toContain("vertical.svg");
  expect(angles[0].x).toBeCloseTo(angles[1].x);
  expect(angles[0].y).toBeCloseTo(angles[1].y);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(cross.first()).toHaveCSS("display", "none");
  expect(await cross.first().evaluate((node) => getComputedStyle(node, "::before").animationName)).toBe("none");
});

test(`shows one skill and one mana payment for the double strike at ×${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(4400 * scale);
  const skill = page.locator('[data-kind="skill"]').filter({ hasText: "Double entaille" });
  const source = page.getByTestId("dungeon-combat-actor").filter({ has: skill });
  const sourceId = await source.getAttribute("data-actor-id");
  const cost = page.locator(`[data-kind="mana-spent"][data-target-actor-id="${sourceId}"]`);
  await expect(skill).toHaveCount(1);
  await expect(cost).toHaveCount(1);
  await expect(cost).toHaveText("−32");
  await expect(cost).toHaveAttribute("aria-label", /PM −32 · 68\/100/);
  const announcement = await skill.elementHandle();
  for (const elapsed of [110, 80, 610]) {
    await page.clock.runFor(elapsed * scale);
    await expect(skill).toHaveCount(1);
    await expect(cost).toHaveCount(1);
    await expect(source.locator('[data-resource="mana"]')).toHaveAttribute("aria-valuenow", "68");
    expect(await skill.evaluate((node, original) => node === original, announcement)).toBe(true);
  }
  await expect(page.locator('[data-active="true"] [data-contact-pace]')).toHaveAttribute("data-contact-pace", "normal");
});

test(`gives skills distinct sprite trajectories from normal attacks at ×${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  const motion = page.locator('[data-active="true"] [data-contact-pace]');
  // Seek the actual CSS animation; Playwright's clock controls JS timers only.
  const sample = (times: number[]) => motion.evaluate((node, moments) => {
    const animation = node.getAnimations()[0];
    animation.pause();
    return moments.map((time) => {
      animation.currentTime = time;
      const matrix = new DOMMatrix(getComputedStyle(node).transform);
      return { x: matrix.m41, rotation: Math.atan2(matrix.b, matrix.a), scale: Math.hypot(matrix.a, matrix.b) };
    });
  }, times.map((time) => time * scale));
  await page.clock.runFor(1400 * scale);
  const [normalHeavy] = await sample([160]);
  await page.clock.runFor(600 * scale);
  const [normalThrust] = await sample([160]);
  await page.clock.runFor(600 * scale);
  await expect(motion).toHaveAttribute("data-contact-pace", "heavy");
  const [armed, heavy] = await sample([130, 220]);
  expect(armed.x).toBeLessThan(-10);
  expect(heavy.x).toBeGreaterThan(normalHeavy.x * 2);
  expect(Math.abs(heavy.rotation)).toBeGreaterThan(Math.abs(normalHeavy.rotation) * 2);
  await page.clock.runFor(1200 * scale);
  await expect(motion).toHaveAttribute("data-contact-pace", "quick");
  const [quick, recovered] = await sample([96, 200]);
  expect(quick.x).toBeGreaterThan(normalThrust.x * 2);
  expect(recovered.x).toBeCloseTo(0);
  await page.clock.runFor(600 * scale);
  const [preparation, first, between, second, returned] = await sample([48, 110, 160, 190, 360]);
  expect(preparation.x).toBeLessThan(0);
  expect(first.rotation * second.rotation).toBeGreaterThan(0);
  expect(between.x).toBeGreaterThanOrEqual(first.x - 1);
  expect(second.x).toBeGreaterThan(first.x);
  expect(returned.x).toBeCloseTo(0);
  for (const pose of [armed, heavy, quick, first, second]) expect(pose.scale).toBeCloseTo(1);
});

test(`plays received contact hits at ×${speed}`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1&contact-lethal=1");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  const reader = page.getByTestId("contact-pilot-reader");
  await page.clock.runFor(4400 * scale);
  await expect(reader).toHaveAttribute("data-playback-visible-count", "8");
  await expect(page.locator('[data-kind="skill"]').filter({ hasText: "Double entaille" })).toContainText("Double entaille");
  expect(await page.locator('[data-kind="skill"]').count()).toBeLessThanOrEqual(3);
  const motion = page.locator("[data-contact-pace='double']");
  await expect(motion).toHaveAttribute("data-contact-count", "2");
  expect(await motion.evaluate((node) => getComputedStyle(node).animationName)).toContain("contact-double");
  const target = page.locator("[data-contact-reaction='double']");
  await expect(target).toHaveCSS("animation-iteration-count", "2");
  await expect(target).toHaveCSS("animation-duration", `${0.08 * scale}s`);
  const targetHealth = page.getByTestId("dungeon-combat-actor").filter({ has: target }).locator("[data-resource='health']");
  await expect(targetHealth).toHaveAttribute("aria-valuenow", "34");
  // CSS animations use the document clock, independently of the mocked JS clock.
  expect(await target.evaluate((node) =>
    (node.getAnimations()[0].effect as KeyframeEffect).getKeyframes()[0].filter,
  )).toBe("none");
  const marks = page.getByTestId("dungeon-contact-mark");
  const secondSlash = page.locator('[data-testid="dungeon-contact-mark"][data-reverse="true"]');
  // Active GIF frames retain their cadence; no global transparency fade.
  await expect(secondSlash).toHaveCSS("animation-duration", `${0.3 * scale}s`);
  expect(await marks.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationDelay)))
    .toEqual(expect.arrayContaining([`${0.11 * scale}s`, `${0.19 * scale}s`]));
  const sequence = await secondSlash.evaluate((node) => {
    const animations = node.getAnimations({ subtree: true });
    const timing = animations[0].effect!.getTiming();
    const delay = Number(timing.delay), duration = Number(timing.duration);
    const sample = (time: number) => {
      for (const animation of animations) { animation.pause(); animation.currentTime = time; }
      return {
        visibility: getComputedStyle(node).visibility,
        opacity: getComputedStyle(node).opacity,
        position: parseFloat(getComputedStyle(node, "::before").backgroundPositionX),
      };
    };
    return { before: sample(0), frames: Array.from({ length: 6 }, (_, i) => sample(delay + duration * (i + 0.5) / 6)), after: sample(delay + duration) };
  });
  expect(sequence.before.visibility).toBe("hidden");
  for (const [index, frame] of sequence.frames.entries()) {
    expect(frame.visibility).toBe("visible");
    expect(frame.opacity).toBe("1");
    expect(frame.position).toBeCloseTo(index / 6 * 100, 2);
  }
  expect(sequence.after.visibility).toBe("hidden");
  const doubleLabels = page.getByTestId("dungeon-combat-effect").filter({ hasText: /^(CRIT)?−[46]$/ });
  // Each number follows its own blow by 35 ms (CDI-104).
  expect(await doubleLabels.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationDelay)))
    .toEqual(expect.arrayContaining([`${0.145 * scale}s`, `${0.225 * scale}s`]));
  await page.clock.runFor(120 * scale);
  await expect(targetHealth).toHaveAttribute("aria-valuenow", "30");
  await expect(page.locator('[data-kind="skill"]').filter({ hasText: "Double entaille" })).toContainText("Double entaille");
  await page.clock.runFor(160 * scale);
  await expect(targetHealth).toHaveAttribute("aria-valuenow", "24");
  await page.clock.runFor(920 * scale);
  await expect(reader).toHaveAttribute("data-playback-visible-count", "10");
  await expect(motion).toHaveAttribute("data-contact-count", "1");
  await page.clock.runFor(120 * scale);
  await expect(page.locator("[data-team='enemies'][data-state='ko']")).toHaveCount(1);
  await page.clock.runFor(2680 * scale);
  await expect(reader).toHaveAttribute("data-playback-complete", "true");
  await expect(marks).toHaveCount(0);
  await expect(page.locator('[data-kind="skill"]')).toHaveCount(0);
  await expect(page.getByTestId("dungeon-combat-result")).toHaveText("Victoire");
});

for (const width of [1024, 1280, 1440, 640]) {
  test(`keeps contact announcements and results readable in the layout at ${width}px at ×${speed}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
    await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
    await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
    await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
    await page.clock.runFor(4450 * scale);
    const announcements = page.locator('[data-kind="skill"]').filter({ hasText: "Double entaille" });
    await expect(announcements).toContainText("Double entaille");
    const bounds = await announcements.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    const stage = await page.getByTestId("dungeon-combat-stage").boundingBox();
    expect(bounds!.y).toBeGreaterThanOrEqual(stage!.y);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(stage!.y + stage!.height);
    await expect(page.getByRole("list", { name: "Actions récentes" })).toHaveCount(0);
    const source = page.getByTestId("dungeon-combat-actor").filter({ has: announcements });
    await expect(source).toHaveAttribute("data-active", "true");
    const actorBounds = await source.boundingBox();
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(actorBounds!.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.getByTestId("dungeon-contact-mark").last()).toHaveCSS("animation-name", "none");
    await expect(page.getByTestId("dungeon-combat-effect").last()).toHaveCSS("animation-name", "none");
  });
}

test(`keeps skill names and both results when animations are disabled at ×${speed}`, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1&animations=0");
  await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
  await page.getByRole("button", { name: speed === 1 ? "Normal" : "×2", exact: true }).click();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.clock.runFor(4400 * scale);
  await expect(page.locator('[data-kind="skill"]').filter({ hasText: "Double entaille" })).toContainText("Double entaille");
  await expect(page.getByTestId("dungeon-combat-effect").filter({ hasText: /^(CRIT)?−[46]$/ })).toHaveCount(2);
  await expect(page.getByTestId("dungeon-contact-mark").first()).toHaveCSS("display", "none");
});
}

for (const width of [640, 1024, 1440]) {
  test(`places slashes in front of the rat heads and chests at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.clock.install({ time: new Date("2026-10-01T12:00:00Z") });
    await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1");
    await page.clock.pauseAt(new Date("2026-10-01T12:00:20Z"));
    await page.getByRole("button", { name: "Rejouer", exact: true }).click();
    for (const [key, elapsed, expectedY] of [["a", 1600, 0.51], ["b", 1200, 0.44], ["c", 1200, 0.45]] as const) {
      await page.clock.runFor(elapsed);
      const actor = page.getByTestId("dungeon-combat-actor").filter({
        has: page.locator(`[data-visual-key="undercity:rat-pack:${key}"]`),
      });
      const placement = await actor.getByTestId("dungeon-contact-mark").last().evaluate((node) => {
        const actor = node.closest('[data-testid="dungeon-combat-actor"]')!;
        for (const animation of actor.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = 0;
        }
        const animation = node.getAnimations()[0];
        animation.currentTime = Number(animation.effect!.getTiming().delay) + 100;
        const mark = node.getBoundingClientRect();
        const img = actor.querySelector<HTMLImageElement>('img')!;
        const box = img.getBoundingClientRect();
        const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
        const x = (mark.right - box.x - (box.width - img.naturalWidth * scale) / 2) / scale;
        const y = (mark.y + mark.height / 2 - box.y - (box.height - img.naturalHeight * scale)) / scale;
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const context = canvas.getContext("2d")!;
        context.drawImage(img, 0, 0);
        return {
          x: x / img.naturalWidth, y: y / img.naturalHeight,
          // Even the right edge stops at the anatomical point: the whole
          // painted envelope lies toward the attacker, not across the body.
          bodyAlpha: context.getImageData(Math.round(img.naturalWidth * 0.36), Math.round(y), 1, 1).data[3],
          layer: Number(getComputedStyle(node).zIndex),
        };
      });
      expect(placement.x).toBeCloseTo(0.36, 2);
      expect(placement.y).toBeCloseTo(expectedY, 1);
      expect(placement.bodyAlpha).toBeGreaterThan(200);
      expect(placement.layer).toBeGreaterThan(0);
    }
  });
}
