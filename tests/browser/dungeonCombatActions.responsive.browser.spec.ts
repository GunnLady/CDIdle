import { expect, test, type Page } from "@playwright/test";

async function openAdvancedStep(page: Page, step: number, animations = false) {
  await page.goto(
    `/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&advanced-combat=1&step=${step}${animations ? "" : "&animations=0"}`,
  );
  const scene = page.getByTestId("dungeon-combat-scene");
  await expect(scene).toBeVisible();
  await expect(scene.getByTestId("dungeon-combat-actor")).toHaveCount(7);
  await expect(page.getByRole("button", { name: "Explorer la salle" })).toBeVisible();
  return scene;
}

test("maps projectile, magic, healing and enemy support onto their exact actors", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });

  const projectile = await openAdvancedStep(page, 2);
  await expect(projectile).toHaveAttribute("data-action-mode", "projectile");
  await expect(projectile.locator("[data-active='true']")).toHaveAttribute("data-actor-id", /archer-history/);
  await expect(projectile.locator("[data-spell-cast]")).toHaveCount(1);
  await expect(projectile.locator("[data-spell-cast='shot-precise']")).toHaveAttribute("data-actor-id", /rat-a/);
  await expect(projectile.getByLabel(/PM de Céleste : 4 sur 8/)).toBeVisible();
  await expect(
    projectile.locator("[data-actor-id*='archer-history'] [data-idle-motion='true']"),
  ).toHaveCSS("animation-name", "none");

  const magic = await openAdvancedStep(page, 3);
  await expect(magic).toHaveAttribute("data-action-mode", "magic");
  await expect(magic.locator("[data-spell-cast]")).toHaveCount(1);
  await expect(magic.locator("[data-spell-cast='water']")).toHaveAttribute("data-actor-id", /rat-b/);
  await expect(magic.getByLabel(/PM de Milo : 6 sur 12/)).toBeVisible();

  const healing = await openAdvancedStep(page, 4);
  await expect(healing).toHaveAttribute("data-action-mode", "healing");
  await expect(healing.locator("[data-spell-cast]")).toHaveCount(1);
  await expect(healing.locator("[data-spell-cast='heal']")).toHaveAttribute("data-actor-id", /pugilist-history/);
  // Without animations the numbers alone tell the heal.
  await expect(healing.getByTestId("dungeon-combat-spell-cast")).toBeHidden();
  await expect(healing.getByLabel(/PV \+8 .* Ariane/)).toBeVisible();
  await expect(healing.getByLabel(/PM .*4 .* Abel/)).toBeVisible();

  const support = await openAdvancedStep(page, 5);
  await expect(support).toHaveAttribute("data-action-mode", "support");
  await expect(support.locator("[data-spell-cast]")).toHaveCount(1);
  await expect(support.locator("[data-spell-cast='heal']")).toHaveAttribute("data-actor-id", /rat-b/);
});

test("preserves multi-hit order and advances an area action only on logged targets", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  const multi = await openAdvancedStep(page, 6);
  await expect(multi).toHaveAttribute("data-action-mode", "melee");
  const numbers = multi.getByTestId("dungeon-combat-effect");
  const damageNumbers = multi.locator(
    "[data-testid='dungeon-combat-effect']:is([data-kind='damage'], [data-kind='critical'])",
  );
  await expect(numbers).toHaveCount(5);
  await expect(multi.locator("[data-kind='skill']")).toHaveCount(1);
  await expect(damageNumbers).toHaveCount(3);
  await expect(damageNumbers.nth(0)).toHaveText("−4");
  await expect(damageNumbers.nth(1)).toHaveText("CRIT−6");
  await expect(damageNumbers.nth(1)).toHaveAttribute("data-kind", "critical");
  await expect(damageNumbers.nth(2)).toHaveText("−5");
  await expect(multi.locator("[data-testid='dungeon-combat-effect'][data-kind='mana-spent']")).toHaveCount(1);

  const area = await openAdvancedStep(page, 7);
  for (const target of ["rat-a", "rat-b", "rat-c"]) {
    const impacted = area.locator(`[data-testid='dungeon-combat-actor'][data-actor-id*='${target}']`);
    await expect(impacted.locator("[data-reaction='impact']")).toHaveCount(1);
  }
  await expect(area.locator("[data-testid='dungeon-combat-effect']:not([data-kind='skill'])")).toHaveCount(4);
});

test("keeps advanced effects readable with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 1000 });
  const scene = await openAdvancedStep(page, 2, true);
  const number = scene.getByTestId("dungeon-combat-effect").first();

  await expect(scene).toHaveAttribute("data-action-mode", "projectile");
  await expect(scene.getByTestId("dungeon-combat-spell-bolt")).toBeHidden();
  await expect(number).toHaveCSS("animation-name", "none");
  await expect(number).toBeVisible();

  // Elemental attacks and the static trap are hidden, whatever the skill.
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=solo");
  for (const [name, layer] of [["Trait de feu", "spell-bolt"], ["Lance-flammes", "spell-bolt"], ["Piège statique", "static-trap"]]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByTestId(`dungeon-combat-${layer}`)).toHaveCount(1);
    await expect(page.getByTestId(`dungeon-combat-${layer}`)).toBeHidden();
  }
});

test("keeps the combat scene keyboard-focusable without loading effect bitmaps", async ({ page }) => {
  const imageRequests: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "image") imageRequests.push(request.url());
  });
  await page.setViewportSize({ width: 1280, height: 1000 });
  const scene = await openAdvancedStep(page, 3);

  await scene.focus();
  await expect(scene).toBeFocused();
  expect(imageRequests.some((url) => /effect-(?:projectile|magic|healing|support)/.test(url))).toBe(false);
});

test("provides a preloaded, replayable visual-review scenario", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(
    "/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&advanced-combat=1&scenario=1",
  );

  const controls = page.getByTestId("advanced-combat-scenario-controls");
  const step = page.getByTestId("advanced-combat-scenario-step");
  const scene = page.getByTestId("dungeon-combat-scene");
  await expect(controls).toBeVisible();
  await expect(step).toHaveText("Étape 1/8");
  await expect(scene).toHaveAttribute("data-action-mode", "entry");
  await expect(scene.locator("[data-testid='dungeon-combat-visual'] img")).toHaveCount(7);
  const targetActor = scene.locator("[data-testid='dungeon-combat-actor'][data-actor-id*='rat-a']");
  const targetActorHandle = await targetActor.elementHandle();

  await controls.getByRole("button", { name: "Suivante" }).click();
  await expect(step).toHaveText("Étape 2/8");
  await expect(scene).toHaveAttribute("data-action-mode", "projectile");
  expect(await targetActorHandle?.evaluate((node) => node.isConnected)).toBe(true);
  const payload = scene.getByTestId("dungeon-combat-spell-bolt");
  await expect(payload).toHaveAttribute("data-spell-layer", "shot-precise");
  await expect(scene.locator("[data-kind='damage']")).toHaveCSS("animation-delay", "0.86s");
  await expect(scene.locator("[data-kind='mana-spent']")).toHaveCSS("animation-delay", "0s");
  await expect(targetActor.locator("[data-resource='health'] > span")).toHaveCSS("transition-delay", "0.86s");

  const payloadHandle = await payload.elementHandle();
  await controls.getByRole("button", { name: "Rejouer" }).click();
  await expect(payload).toBeAttached();
  await expect.poll(() => payloadHandle?.evaluate((node) => node.isConnected)).toBe(false);
});

test("loads the matching CDI-148 combat-idle identity for every Novice in the scene", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(
    "/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&advanced-combat=1&scenario=1&novice-review=1",
  );

  const heroes = page.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
  const scene = page.getByTestId("dungeon-combat-scene");
  await expect(heroes).toHaveCount(4);
  await expect(scene).toHaveAttribute("data-action-mode", "entry");
  await expect(page.locator(
    "[data-testid='dungeon-combat-actor'][data-team='heroes'][data-visual-pose='combat_idle']",
  )).toHaveCount(4);

  await page.getByTestId("advanced-combat-scenario-controls")
    .getByRole("button", { name: "Suivante" })
    .click();
  await expect(scene).toHaveAttribute("data-action-mode", "projectile");
  await expect(page.locator(
    "[data-testid='dungeon-combat-actor'][data-team='heroes'][data-visual-pose='combat_idle']",
  )).toHaveCount(4);
  await expect(heroes.locator("[data-visual-key$='@combat_idle']")).toHaveCount(4);
  const sources = await heroes.locator("img").evaluateAll((images) => (
    images.map((image) => (image as HTMLImageElement).currentSrc)
  ));
  expect(sources).toHaveLength(4);
  expect(sources.filter((source) => /novice-(?:male|female)-01-combat-idle-v1/.test(source))).toHaveLength(2);
  expect(sources.filter((source) => /novice-(?:male|female)-06-combat-idle-v1/.test(source))).toHaveLength(2);
});

for (const width of [1024, 1280, 1440]) {
  test(`plays the CDI-113 Novice contact pilot and restores guard at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(
      "/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-pilot=1&novice-review=1",
    );

    const reader = page.getByTestId("contact-pilot-reader");
    const scene = page.getByTestId("dungeon-combat-scene");
    const firstAttacker = scene.locator("[data-actor-id*='ariane']");
    await expect(reader).toHaveAttribute("data-playback-visible-count", "2");
    await expect(scene).toHaveAttribute("data-action-mode", "melee");
    await expect(firstAttacker).toHaveAttribute("data-active", "true");
    await expect(firstAttacker).toHaveAttribute("data-visual-pose", "combat_idle");
    await expect(firstAttacker.locator("[data-motion='melee']")).toHaveCount(1);
    await expect(firstAttacker.locator("[data-idle-motion='true']")).toHaveCSS(
      "animation-name",
      /actor-idle/,
    );
    await expect(firstAttacker.locator("img")).toHaveCSS("animation-name", /active-actor-outline/);
    expect(await firstAttacker.getByTestId("dungeon-combat-visual").evaluate((element) => (
      getComputedStyle(element, "::before").content
    ))).toBe("none");

    await expect(reader).toHaveAttribute("data-playback-visible-count", "3");
    await expect(firstAttacker).toHaveAttribute("data-active", "false");
    await expect(firstAttacker).toHaveAttribute("data-visual-pose", "combat_idle");
    await expect(firstAttacker.locator("[data-idle-motion='true']")).toHaveCSS("animation-name", /actor-idle/);

    await expect(reader).toHaveAttribute("data-playback-complete", "true");
    await expect(reader).toHaveAttribute("data-playback-seen-counts", "0,1,2,3,4,5,6");
    await expect(scene).toHaveAttribute("data-action-mode", "result");
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='neutral']")).toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'] [data-visual-key$='@combat_idle']")).toHaveCount(0);
    await expect(scene.locator("[data-state='ko'][data-team='heroes']")).toHaveCount(1);
    await expect(scene.locator("[data-active='true']")).toHaveCount(0);
    await expect(scene.locator("[data-idle-motion='true']").first()).toHaveCSS("animation-name", /actor-idle/);
    await expect(scene.getByTestId("dungeon-combat-effect")).toHaveCount(0);
  });
}

test("walks the CDI-114 status effects review through start, renewal and expiry", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(
    "/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=1&scenario=1",
  );
  const controls = page.getByTestId("advanced-combat-scenario-controls");
  const scene = page.getByTestId("dungeon-combat-scene");
  const next = controls.getByRole("button", { name: "Suivante" });
  const markers = () => scene.locator("[data-testid='dungeon-combat-status-markers'] [role='listitem']").evaluateAll((items) => items.map((item) => item.getAttribute("aria-label")));

  await expect(page.getByTestId("advanced-combat-scenario-step")).toHaveText("Étape 1/9");
  expect(await markers()).toEqual([]);
  await next.click();
  await expect.poll(markers).toEqual(["Posture défensive (bonus, 2 tours)"]);
  await expect(scene.getByTestId("dungeon-combat-neutral-action")).toHaveCount(0);
  const guardMarker = scene.getByRole("listitem", { name: "Posture défensive (bonus, 2 tours)", exact: true });
  await expect(guardMarker).toHaveText(/▲2/);
  await expect(guardMarker.getByRole("tooltip")).toBeHidden();
  await guardMarker.hover();
  await expect(guardMarker.getByRole("tooltip")).toBeVisible();
  await expect(guardMarker.getByRole("tooltip")).toContainText("Bonus · +25% défense physique");
  await expect(guardMarker.getByRole("tooltip")).toContainText("Encore 2 tours");
  await page.mouse.move(0, 0);
  await next.click();
  await expect.poll(markers).toEqual(["Posture défensive (bonus, 2 tours)"]);
  await next.click();
  await expect.poll(markers).toEqual(["Posture défensive (bonus, 1 tour)", "Cri affaiblissant (malus, 2 tours)"]);
  await next.click();
  await expect.poll(async () => (await markers()).filter((label) => label?.startsWith("Chant inspirant"))).toHaveLength(4);
  await next.click();
  await expect.poll(async () => (await markers()).filter((label) => label?.startsWith("Posture défensive")))
    .toEqual(["Posture défensive (bonus, 2 tours)"]);
  await next.click();
  await expect.poll(async () => (await markers()).every((label) => label?.endsWith("1 tour)"))).toBe(true);
  await next.click();
  await expect.poll(markers).toEqual([]);
  await next.click();
  await expect(page.getByTestId("advanced-combat-scenario-step")).toHaveText("Étape 9/9");
  expect(await markers()).toEqual([]);
});

test("plays the CDI-114 server-resolved combat automatically, then step by step", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=server");
  const scene = page.getByTestId("dungeon-combat-scene");
  const autoControls = page.getByTestId("server-status-effects-controls");
  const markers = scene.locator("[data-testid='dungeon-combat-status-markers'] [role='listitem']");

  await expect(autoControls).toContainText("Combat produit par le résolveur serveur");
  await expect.poll(async () => Number((await autoControls.textContent())?.match(/étape (\d+)\//)?.[1] ?? 0))
    .toBeGreaterThan(1);

  await autoControls.getByRole("button", { name: "Pas à pas" }).click();
  const controls = page.getByTestId("advanced-combat-scenario-controls");
  await expect(controls).toBeVisible();
  await controls.getByRole("button", { name: "Précédente" }).click();
  const nextEffect = controls.getByRole("button", { name: "Effet suivant" });
  let sawMarker = false;
  for (let jump = 0; jump < 6 && !sawMarker && await nextEffect.isEnabled(); jump += 1) {
    await nextEffect.click();
    sawMarker = await markers.count() > 0;
  }
  expect(sawMarker).toBe(true);
  await expect(scene.getByTestId("dungeon-combat-neutral-action")).toHaveCount(0);

  await controls.getByRole("button", { name: "Lecture auto" }).click();
  await expect(autoControls).toBeVisible();
});

for (const [fight, expected] of [
  ["guards", ["taunt:1", "weakness:1", "vulnerability:1", "protection:1"]],
  ["songs", ["weakness:2", "power:3", "weakness:1"]],
] as const) test(`plays every CDI-125 status category of the ${fight} fight on its real targets`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=support&pack=${fight}`);
  const scene = page.getByTestId("dungeon-combat-scene");
  const autoControls = page.getByTestId("server-status-effects-controls");
  await expect(autoControls).toContainText("Buffs et debuffs par catégorie");
  await autoControls.getByRole("button", { name: "Pas à pas" }).click();
  const controls = page.getByTestId("advanced-combat-scenario-controls");
  const previous = controls.getByRole("button", { name: "Précédente" });
  while (await previous.isEnabled()) await previous.click();
  await expect(page.getByTestId("advanced-combat-scenario-step")).toHaveText(/^Étape 1\//);

  // Nothing travels: each recorded target reacts in place, in cast order.
  const next = controls.getByRole("button", { name: "Suivante" });
  const casts = scene.getByTestId("dungeon-combat-status-cast");
  const seen: string[] = [];
  while (await next.isEnabled()) {
    await next.click();
    const categories = await casts.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-category")));
    if (categories.length === 0) continue;
    seen.push(`${categories[0]}:${categories.length}`);
    await expect(scene).toHaveAttribute("data-action-mode", "status");
    await expect(scene.getByTestId("dungeon-combat-neutral-action")).toHaveCount(0);
    await expect(scene.locator("[data-testid='dungeon-combat-effect'][data-kind='damage']")).toHaveCount(0);
    // The shapes really animate: a lost keyframe name would leave them invisible.
    const layer = scene.locator("[data-testid='dungeon-combat-cast-projection'], [data-testid='dungeon-combat-mana-shield']").first();
    expect(await layer.evaluate((node) => node.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
    // The layer fills the sprite shell: it must not inherit the fallback glyph disc.
    expect(await layer.evaluate((node) => {
      const shell = node.parentElement as HTMLElement;
      const style = getComputedStyle(node);
      return Math.abs(parseFloat(style.width) - shell.offsetWidth) < 2
        && Math.abs(parseFloat(style.height) - shell.offsetHeight) < 2
        && style.backgroundColor === "rgba(0, 0, 0, 0)";
    })).toBe(true);
  }
  expect(seen).toEqual(expected);
});

for (const [review, expected] of [
  // Real fights (CDI-159): the crossbowman of the escort also shoots between the spells.
  ["sacred", ["heal", "heal-nature", "shot", "smite", "shot", "shot", "heal", "shot", "heal", "smite", "heal-nature", "shot", "heal"]],
  ["sacred&pack=states", ["slime", "slime", "form", "form", "slime"]],
  // Each elemental spell has two layers: the struck body, then the bolt.
  ["elements", ["fire", "fire", "ice", "ice", "lightning", "lightning", "shot", "shot", "shot", "fire", "fire", "ice", "ice", "shot", "lightning", "lightning", "shot", "fire", "fire"]],
  // One jet for all its targets; the static trap has a single layer.
  ["devices", ["stone", "stone", "wind", "wind", "flame-jet", "flame-jet", "flame-jet", "flame-jet", "arc", "arc", "shot", "shot", "water", "water"]],
  ["devices&pack=states", ["trap", "lightning", "lightning", "arc", "arc"]],
  // A shot has one layer; the crippling one also drops the shadow of its target.
  ["shots", ["shot", "shot-piercing", "shot", "shot-crippling", "shot-crippling", "shot-precise", "shot", "shot", "shot-precise", "shot", "shot", "shot"]],
  // A creature hits with one drawing on its target, none on a dodge.
  ["creatures", ["shot", "suction", "pinch", "bite", "shot", "bite", "shot", "bite", "shot", "bite"]],
  ["creatures&pack=court-vermin", ["shot", "bite", "claw", "shot", "shot", "claw"]],
  // The third round is the assault: the same attack, larger, with a bonus strike.
  ["intents&pack=pipe-slime", ["shot", "slime", "shot", "slime", "shot", "slime", "slime", "shot", "slime"]],
] as const) test(`lets every ${review} spell and status cast finish before the next action`, async ({ page }) => {
  test.setTimeout(80_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  // Each cast layer reports whether its own one-shot animations ended before it was removed.
  await page.addInitScript(() => {
    const casts: Array<{ name: string; animations: Animation[]; finished: boolean }> = [];
    Object.assign(window, { casts });
    const seen = new WeakSet<Element>();
    const watch = () => {
      document.querySelectorAll<HTMLElement>("[data-testid='dungeon-combat-spell-cast'], [data-testid='dungeon-combat-mana-shield'], [data-testid='dungeon-combat-spell-bolt'], [data-testid='dungeon-combat-static-trap'], [data-testid='dungeon-creature-strike']")
        .forEach((node) => {
          // The bolt draws once both sprites are measured.
          if (seen.has(node) || node.childElementCount === 0) return;
          seen.add(node);
          const animations = node.getAnimations({ subtree: true });
          const cast = { name: node.dataset.spellLayer ?? node.dataset.contactStyle ?? node.dataset.motion ?? "", animations, finished: false };
          casts.push(cast);
          void Promise.all(animations.map((animation) => animation.finished))
            .then(() => { cast.finished = animations.length > 0; }, () => undefined);
        });
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await page.goto(`/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=${review}`);
  const read = () => page.evaluate(() => (window as unknown as { casts: Array<{ name: string; finished: boolean }> }).casts
    .map((cast) => `${cast.name}:${cast.finished}`));
  await expect.poll(read, { timeout: 60_000 }).toEqual(expected.map((name) => `${name}:true`));
});

test("draws the same shot at the same place whatever the pose or weapon of the archer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=solo");
  await page.getByRole("button", { name: "Tir précis", exact: true }).click();
  await page.getByLabel("Adversaires").selectOption("smuggler-escort");
  const places = [];
  // Drawn bow, lowered bow, crossbow, crouching, bow held behind.
  for (const portrait of ["Female_1", "Female_4", "Female_5", "Female_8", "Male_3"]) {
    await page.getByLabel("Héros").selectOption(portrait);
    await expect(page.locator(`[data-active='true'] [data-visual-key*='Archer_${portrait}']`)).toHaveCount(1);
    const read = () => page.evaluate(() => {
      const bolt = document.querySelector("[data-testid='dungeon-combat-spell-bolt']");
      const shell = document.querySelector("[data-active='true'] img")?.parentElement?.getBoundingClientRect();
      const place = /translate\((\S+) (\S+)\)/.exec(bolt?.querySelector(":scope > g")?.getAttribute("transform") ?? "");
      if (!bolt || !shell || !place) return null;
      const frame = bolt.getBoundingClientRect();
      return [(frame.left + Number(place[1]) - shell.left - shell.width / 2) / shell.height, (shell.bottom - frame.top - Number(place[2])) / shell.height]
        .map((share) => Math.round(share * 20) / 20);
    });
    await expect.poll(read).not.toBeNull();
    places.push(await read());
  }
  expect(new Set(places.map(String)).size).toBe(1);
});

test("sings the CDI-124 group heal as one staff over the whole team", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=solo");
  await page.getByRole("button", { name: "Chant apaisant", exact: true }).click();
  const song = page.getByTestId("dungeon-combat-team-song");
  await expect(song).toHaveCount(1);
  // Reads the drawn area and the team in the same frame: the review replays in a loop.
  await expect.poll(() => page.evaluate(() => {
    const svg = document.querySelector("[data-testid='dungeon-combat-team-song']");
    const area = svg?.querySelector("mask");
    if (!svg || !area) return false;
    const left = svg.getBoundingClientRect().left + Number(area.getAttribute("x"));
    const right = left + Number(area.getAttribute("width"));
    const team = [...document.querySelectorAll("[data-actor-id][data-team='heroes']")].map((actor) => actor.getBoundingClientRect());
    return team.length > 2 && team.every((box) => box.left >= left && box.right <= right);
  })).toBe(true);
});

test("changes the King once in a real fight, then he strikes with his claws", async ({ page }) => {
  test.setTimeout(70_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.addInitScript(() => {
    const changes: string[][] = [];
    Object.assign(window, { changes });
    let current: Element | null = null;
    const watch = () => {
      const change = document.querySelector("[data-testid='dungeon-form-change']");
      if (change && change !== current) {
        changes.push(change.getAnimations({ subtree: true }).map((animation) => String(animation.effect?.getComputedTiming().endTime)));
      }
      current = change;
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=king");
  const king = page.locator("[data-testid='dungeon-combat-actor'][data-team='enemies']").nth(2);
  await expect(king.getByTestId("dungeon-form-change")).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId("dungeon-combat-group-shield")).toHaveCount(0);
  await expect(page.getByTestId("dungeon-creature-strike").first()).toBeAttached({ timeout: 15_000 });
  await expect(king.getByTestId("dungeon-form-change")).toHaveCount(0);
  await expect(king.getByTestId("dungeon-combat-visual").locator("img")).toHaveAttribute("src", /rat-king-monster-form-v3\.png/);
  const changes = await page.evaluate(() => (window as unknown as { changes: string[][] }).changes);
  expect(changes).toHaveLength(1);
  expect(changes[0].length).toBeGreaterThan(5);
  // Everything ends inside the 1 800 ms of the step.
  expect(Math.max(...changes[0].map(Number))).toBeLessThan(1800);
});

test("never loses a sprite between two actions and keeps the knocked-out still", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.addInitScript(() => {
    const seen = { lost: 0, knockedOut: 0, breathing: 0 };
    Object.assign(window, { seen });
    const shown = new Set<string>();
    const watch = () => {
      for (const actor of document.querySelectorAll<HTMLElement>("[data-testid='dungeon-combat-actor']")) {
        const id = actor.dataset.actorId ?? "";
        if (actor.querySelector("[data-testid='dungeon-combat-visual'] > img")) shown.add(id);
        else if (shown.has(id)) seen.lost += 1;
        if (actor.dataset.state !== "ko") continue;
        seen.knockedOut += 1;
        seen.breathing += actor.querySelector("[data-idle-motion]")?.getAnimations().length ?? 0;
      }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=contact");
  await expect(page.getByTestId("dungeon-combat-result")).toBeVisible({ timeout: 45_000 });
  const seen = await page.evaluate(() => (window as unknown as { seen: Record<string, number> }).seen);
  expect(seen).toMatchObject({ lost: 0, breathing: 0 });
  expect(seen.knockedOut).toBeGreaterThan(0);
});
