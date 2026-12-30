import { writeFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";

/** "ready" only means that the address is known: the size exists once the image is decoded. */
async function expectSpritesDecoded(heroes: Locator) {
  await expect(heroes.locator("img")).toHaveCount(4);
  await heroes.locator("img").evaluateAll(async (images) => {
    await Promise.all(images.map((image) => (image as HTMLImageElement).decode()));
  });
}

async function expectCombatSceneContained(page: Page) {
  const result = await page.evaluate(() => {
    const stage = document.querySelector<HTMLElement>("[data-testid='dungeon-combat-stage']");
    if (!stage) return { stageMissing: true, documentOverflow: 0, offenders: [] as string[], actionOverlap: true };
    const bounds = stage.getBoundingClientRect();
    const elements = stage.querySelectorAll<HTMLElement>(
      "[data-testid='dungeon-combat-actor'], [data-testid='dungeon-combat-effect']",
    );
    const offenders = [...elements].filter((element) => {
      const box = element.getBoundingClientRect();
      return box.left < bounds.left - 1
        || box.right > bounds.right + 1
        || box.top < bounds.top - 1
        || box.bottom > bounds.bottom + 1;
    }).map((element) => element.dataset.actorId ?? element.dataset.targetActorId ?? "élément-inconnu");
    const action = [...document.querySelectorAll<HTMLButtonElement>("button")]
      .find((button) => button.textContent?.includes("Explorer la salle"));
    const actionBounds = action?.getBoundingClientRect();
    return {
      stageMissing: false,
      documentOverflow: document.documentElement.scrollWidth - window.innerWidth,
      offenders,
      actionOverlap: !actionBounds || actionBounds.top < bounds.bottom - 1,
    };
  });

  expect(result.stageMissing).toBe(false);
  expect(result.documentOverflow).toBeLessThanOrEqual(0);
  expect(result.offenders).toEqual([]);
  expect(result.actionOverlap).toBe(false);
}

async function expectNonCombatSceneComposed(
  page: Page,
  assetName: string,
  expectedActorRatio: readonly [minimum: number, maximum: number],
) {
  // The accessory grows while it arrives: measure it once it has settled.
  await page.getByTestId("dungeon-non-combat-accessory").evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
  const result = await page.evaluate((requestedAsset) => {
    const stage = document.querySelector<HTMLElement>("[data-testid='dungeon-combat-stage']");
    const image = stage?.querySelector<HTMLImageElement>(`img[src*='${requestedAsset}']`);
    const accessory = image?.parentElement;
    const summary = stage?.querySelector<HTMLElement>("[aria-label='Trésor'], [aria-label='Repos']");
    if (!stage || !image || !accessory || !summary) {
      return { missing: true, documentOverflow: 0, accessoryVisibleRatio: 0, actorRatio: 0, summaryContained: false };
    }
    const stageBounds = stage.getBoundingClientRect();
    const accessoryBounds = accessory.getBoundingClientRect();
    const summaryBounds = summary.getBoundingClientRect();
    const visibleWidth = Math.max(0, Math.min(stageBounds.right, accessoryBounds.right) - Math.max(stageBounds.left, accessoryBounds.left));
    const visibleHeight = Math.max(0, Math.min(stageBounds.bottom, accessoryBounds.bottom) - Math.max(stageBounds.top, accessoryBounds.top));
    const visibleArea = visibleWidth * visibleHeight;
    const accessoryArea = accessoryBounds.width * accessoryBounds.height;
    const actor = stage.querySelector<HTMLElement>("[data-testid='dungeon-combat-actor']");
    const actorWidth = actor?.getBoundingClientRect().width ?? 0;
    return {
      missing: false,
      documentOverflow: document.documentElement.scrollWidth - window.innerWidth,
      accessoryVisibleRatio: accessoryArea > 0 ? visibleArea / accessoryArea : 0,
      actorRatio: actorWidth > 0 ? accessoryBounds.width / actorWidth : 0,
      summaryContained: summaryBounds.left >= stageBounds.left - 1
        && summaryBounds.right <= stageBounds.right + 1
        && summaryBounds.top >= stageBounds.top - 1
        && summaryBounds.bottom <= stageBounds.bottom + 1,
    };
  }, assetName);

  expect(result.missing).toBe(false);
  expect(result.documentOverflow).toBeLessThanOrEqual(0);
  expect(result.accessoryVisibleRatio).toBeGreaterThan(0.9);
  expect(result.actorRatio).toBeGreaterThanOrEqual(expectedActorRatio[0]);
  expect(result.actorRatio).toBeLessThanOrEqual(expectedActorRatio[1]);
  expect(result.summaryContained).toBe(true);
  await expectCombatSceneContained(page);
}

for (const width of [1024, 1280, 1440] as const) {
  test(`keeps the production combat scene readable at ${width}px PC width`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1");

    const scene = page.getByTestId("dungeon-combat-scene");
    await expect(scene).toBeVisible();
    await expect(scene).toHaveAttribute("data-action-mode", "melee");
    await expect(page.getByTestId("dungeon-combat-stage")).toHaveAttribute("data-asset-status", "ready");
    await expect(page.getByTestId("dungeon-combat-actor")).toHaveCount(7);
    await expect(scene.locator("img[src*='rat-pack-']")).toHaveCount(3);
    await expect(scene.locator("[data-team='heroes'] img")).toHaveCount(4);
    await expect(scene.getByRole("progressbar", { name: /^PM de / })).toHaveCount(4);
    await expect(scene.locator("[data-team='enemies'] [data-resource='mana']")).toHaveCount(0);
    const heroPortraitSources = await scene.locator("[data-team='heroes'] img").evaluateAll((images) => (
      images.map((image) => (image as HTMLImageElement).currentSrc)
    ));
    expect(new Set(heroPortraitSources).size).toBe(4);

    const activeActor = scene.locator("[data-testid='dungeon-combat-actor'][data-active='true']");
    await expect(activeActor).toHaveAttribute("data-team", "heroes");
    await expect(activeActor.getByTestId("dungeon-combat-visual")).toHaveAttribute("data-asset-status", "ready");
    await expect(page.getByTestId("dungeon-combat-effect")).toHaveAttribute("data-target-actor-id", /:enemies:/);
    await expect(page.getByTestId("dungeon-combat-effect")).toHaveAttribute("data-visual-key", "effect:physical-impact");
    const effectOpacityAt500Ms = await page.getByTestId("dungeon-combat-effect").evaluate((element) => {
      const animation = element.getAnimations()[0];
      if (!animation) return null;
      animation.pause();
      animation.currentTime = 500;
      return getComputedStyle(element).opacity;
    });
    expect(effectOpacityAt500Ms).toBe("1");
    expect(await activeActor.locator("[data-idle-motion='true']").evaluate((element) => getComputedStyle(element).animationName)).toContain("actor-idle");

    const idleDurations = await scene.locator("[data-idle-motion='true']").evaluateAll((elements) => (
      elements.map((element) => getComputedStyle(element).animationDuration)
    ));
    const idleDelays = await scene.locator("[data-idle-motion='true']").evaluateAll((elements) => (
      elements.map((element) => getComputedStyle(element).animationDelay)
    ));
    expect(new Set(idleDurations).size).toBeGreaterThan(1);
    expect(new Set(idleDelays).size).toBeGreaterThan(1);

    const auraColor = await activeActor.evaluate((element) => (
      getComputedStyle(element).getPropertyValue("--actor-aura-solid").trim()
    ));
    expect(auraColor).toBe("#ffd36d");
    await expectCombatSceneContained(page);
  });
}

test("loads all twenty CDI-149 Warrior combat-idle sprites across the five PC cinema review pages", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?warrior-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      return {
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `warrior-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v1`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 341 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    await expect(heroes.locator("img[data-visual-fit='height']")).toHaveCount(4);
    const pivotAlignmentErrors = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      const shell = sprite.closest("[data-testid='dungeon-combat-visual']");
      if (!(shell instanceof HTMLElement)) return Number.POSITIVE_INFINITY;
      const spriteBounds = sprite.getBoundingClientRect();
      const shellBounds = shell.getBoundingClientRect();
      const pivotRatio = Number.parseFloat(
        getComputedStyle(sprite).getPropertyValue("--visual-pivot-x"),
      ) / 100;
      const renderedPivotX = spriteBounds.left + spriteBounds.width * pivotRatio;
      const expectedCenterX = shellBounds.left + shellBounds.width / 2;
      return Math.abs(renderedPivotX - expectedCenterX);
    }));
    expect(Math.max(...pivotAlignmentErrors), "largest pivot offset in px").toBeLessThanOrEqual(1);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    await expectCombatSceneContained(page);
  }
});

test("loads all twenty CDI-150 Rogue combat-idle sprites across the five PC cinema review pages", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?rogue-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      return {
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `rogue-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v1`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 366 && naturalWidth <= 1042 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    await expectCombatSceneContained(page);
  }
});

test("loads all twenty CDI-151 Archer combat-idle sprites across the five PC cinema review pages", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?archer-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      return {
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `archer-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v1`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 392 && naturalWidth <= 766 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    await expect(heroes.locator("img[data-visual-fit='height']")).toHaveCount(4);
    const pivotAlignmentErrors = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      const shell = sprite.closest("[data-testid='dungeon-combat-visual']");
      if (!(shell instanceof HTMLElement)) return Number.POSITIVE_INFINITY;
      const spriteBounds = sprite.getBoundingClientRect();
      const shellBounds = shell.getBoundingClientRect();
      const pivotRatio = Number.parseFloat(
        getComputedStyle(sprite).getPropertyValue("--visual-pivot-x"),
      ) / 100;
      const renderedPivotX = spriteBounds.left + spriteBounds.width * pivotRatio;
      const expectedCenterX = shellBounds.left + shellBounds.width / 2;
      return Math.abs(renderedPivotX - expectedCenterX);
    }));
    expect(Math.max(...pivotAlignmentErrors), "largest pivot offset in px").toBeLessThanOrEqual(1);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    await expectCombatSceneContained(page);
  }
});

test("loads all twenty CDI-140 Mage sprites across the five PC cinema review pages", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?mage-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      return {
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `mage-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v1`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 341 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    await expectCombatSceneContained(page);
  }
});

test("loads all twenty CDI-153 Acolyte combat poses across the five PC cinema review pages", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?acolyte-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      return {
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `acolyte-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v1`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 341 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    await expectCombatSceneContained(page);
  }
});

test("loads all twenty CDI-154 Aede combat poses across the five PC cinema review pages", async ({ page }, testInfo) => {
  await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?aede-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      return {
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `aede-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v1`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 341 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    const loadedAedeFiles = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => entry.name).filter((name) => name.includes("/cdi-154/")));
    expect(new Set(loadedAedeFiles).size).toBe(4);
    for (const width of [1440, 1280, 1024, 512]) {
      await page.setViewportSize({ width, height: 1000 });
      await expectCombatSceneContained(page);
      const clippedSprites = await heroes.locator("img").evaluateAll((images) => images.filter((image) => {
        const stage = image.closest("[data-testid='dungeon-combat-stage']")!.getBoundingClientRect();
        const box = image.getBoundingClientRect();
        return box.left < stage.left - 1 || box.right > stage.right + 1
          || box.top < stage.top - 1 || box.bottom > stage.bottom + 1;
      }).length);
      expect(clippedSprites).toBe(0);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await scene.screenshot({ path: testInfo.outputPath(`aede-page-${reviewPage}.png`) });
    const cold = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/cdi-154/") && (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => ({ url: entry.name, transfer: (entry as PerformanceResourceTiming).transferSize,
        encoded: (entry as PerformanceResourceTiming).encodedBodySize })));
    await page.reload();
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']")).toHaveCount(4);
    await expectSpritesDecoded(heroes);
    const warm = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/cdi-154/") && (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => ({ url: entry.name, transfer: (entry as PerformanceResourceTiming).transferSize,
        encoded: (entry as PerformanceResourceTiming).encodedBodySize })));
    const metricsPath = testInfo.outputPath(`aede-page-${reviewPage}-network.json`);
    await writeFile(metricsPath, JSON.stringify({ cold, warm,
      decodedBytes: sources.reduce((sum, sprite) => sum + sprite.naturalWidth * sprite.naturalHeight * 4, 0),
    }, null, 2));
    await testInfo.attach(`aede-page-${reviewPage}-network`, { path: metricsPath, contentType: "application/json" });
  }
});

test("loads all twenty CDI-155 Druid combat poses across the five PC cinema review pages", async ({ page }, testInfo) => {
  await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?druid-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      return {
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `druid-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v${gender === "male" && variant === 3 ? 2 : 1}`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 341 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    const loadedDruidFiles = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => entry.name).filter((name) => name.includes("/cdi-155/")));
    expect(new Set(loadedDruidFiles).size).toBe(4);
    for (const width of [1440, 1280, 1024, 512]) {
      await page.setViewportSize({ width, height: 1000 });
      await expectCombatSceneContained(page);
      const clippedSprites = await heroes.locator("img").evaluateAll((images) => images.filter((image) => {
        const stage = image.closest("[data-testid='dungeon-combat-stage']")!.getBoundingClientRect();
        const box = image.getBoundingClientRect();
        return box.left < stage.left - 1 || box.right > stage.right + 1
          || box.top < stage.top - 1 || box.bottom > stage.bottom + 1;
      }).length);
      expect(clippedSprites).toBe(0);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await scene.screenshot({ path: testInfo.outputPath(`druid-page-${reviewPage}.png`) });
    const cold = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/cdi-155/") && (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => ({ url: entry.name, transfer: (entry as PerformanceResourceTiming).transferSize,
        encoded: (entry as PerformanceResourceTiming).encodedBodySize })));
    await page.reload();
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']")).toHaveCount(4);
    await expectSpritesDecoded(heroes);
    const warm = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/cdi-155/") && (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => ({ url: entry.name, transfer: (entry as PerformanceResourceTiming).transferSize,
        encoded: (entry as PerformanceResourceTiming).encodedBodySize })));
    const metricsPath = testInfo.outputPath(`druid-page-${reviewPage}-network.json`);
    await writeFile(metricsPath, JSON.stringify({ cold, warm,
      decodedBytes: sources.reduce((sum, sprite) => sum + sprite.naturalWidth * sprite.naturalHeight * 4, 0),
    }, null, 2));
    await testInfo.attach(`druid-page-${reviewPage}-network`, { path: metricsPath, contentType: "application/json" });
  }
});

test("loads all twenty CDI-156 Artificer combat poses across the five PC cinema review pages", async ({ page }, testInfo) => {
  await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?artificer-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      const canvas = document.createElement("canvas");
      canvas.width = sprite.naturalWidth;
      canvas.height = sprite.naturalHeight;
      const context = canvas.getContext("2d")!;
      context.drawImage(sprite, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const visible = { left: canvas.width, top: canvas.height, right: -1, bottom: -1 };
      for (let y = 0; y < canvas.height; y += 1) {
        for (let x = 0; x < canvas.width; x += 1) {
          if (pixels[(y * canvas.width + x) * 4 + 3] <= 32) continue;
          visible.left = Math.min(visible.left, x);
          visible.top = Math.min(visible.top, y);
          visible.right = Math.max(visible.right, x + 1);
          visible.bottom = Math.max(visible.bottom, y + 1);
        }
      }
      return {
        visible,
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `artificer-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v1`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 341 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    const loadedArtificerFiles = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => entry.name).filter((name) => name.includes("/hero-sprites/")));
    expect([...new Set(loadedArtificerFiles)].sort()).toEqual(sources.map(({ source }) => source).sort());
    const layouts = [];
    for (const width of [1440, 1280, 1024, 512]) {
      await page.setViewportSize({ width, height: 1000 });
      await expectCombatSceneContained(page);
      const spriteBounds = await heroes.locator("img").evaluateAll((images, sourceImages) => images.map((image) => {
        const sprite = image as HTMLImageElement;
        const source = sourceImages.find((entry) => entry.source === sprite.currentSrc)!;
        const stage = image.closest("[data-testid='dungeon-combat-stage']")!.getBoundingClientRect();
        const box = image.getBoundingClientRect();
        // Transparent padding may extend outside the stage; test the visible pixels.
        const visible = {
          left: box.left + source.visible.left / source.naturalWidth * box.width,
          right: box.left + source.visible.right / source.naturalWidth * box.width,
          top: box.top + source.visible.top / source.naturalHeight * box.height,
          bottom: box.top + source.visible.bottom / source.naturalHeight * box.height,
        };
        return {
          source: source.source,
          imageBox: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
          visible,
          stage: { left: stage.left, right: stage.right, top: stage.top, bottom: stage.bottom },
          clipped: visible.left < stage.left - 1 || visible.right > stage.right + 1
            || visible.top < stage.top - 1 || visible.bottom > stage.bottom + 1,
        };
      }), sources);
      layouts.push({ width, sprites: spriteBounds });
      expect.soft(spriteBounds.filter(({ clipped }) => clipped),
        `Artificer page ${reviewPage}, viewport ${width}px`).toEqual([]);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await scene.screenshot({ path: testInfo.outputPath(`artificer-page-${reviewPage}.png`) });
    const cold = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/cdi-156/") && (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => ({ url: entry.name, transfer: (entry as PerformanceResourceTiming).transferSize,
        encoded: (entry as PerformanceResourceTiming).encodedBodySize })));
    expect(cold).toHaveLength(4);
    expect(cold.map(({ url }) => url).sort()).toEqual(sources.map(({ source }) => source).sort());
    expect(cold.filter(({ encoded, transfer }) => !(encoded > 0 && transfer > 0)), "sprites not downloaded").toEqual([]);
    expect(cold.reduce((sum, entry) => sum + entry.encoded, 0)).toBeLessThanOrEqual(2 * 1024 * 1024);
    await page.reload();
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']")).toHaveCount(4);
    await expectSpritesDecoded(heroes);
    const warm = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/cdi-156/") && (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => ({ url: entry.name, transfer: (entry as PerformanceResourceTiming).transferSize,
        encoded: (entry as PerformanceResourceTiming).encodedBodySize })));
    expect(warm.map(({ url }) => url).sort()).toEqual(cold.map(({ url }) => url).sort());
    expect(warm.reduce((sum, entry) => sum + entry.transfer, 0))
      .toBeLessThan(cold.reduce((sum, entry) => sum + entry.transfer, 0));
    const metricsPath = testInfo.outputPath(`artificer-page-${reviewPage}-network.json`);
    await writeFile(metricsPath, JSON.stringify({ cold, warm, layouts,
      decodedBytes: sources.reduce((sum, sprite) => sum + sprite.naturalWidth * sprite.naturalHeight * 4, 0),
    }, null, 2));
    await testInfo.attach(`artificer-page-${reviewPage}-network`, { path: metricsPath, contentType: "application/json" });
  }
});

test("loads all twenty CDI-157 Pugilist combat poses across the five PC cinema review pages", async ({ page }, testInfo) => {
  await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (let reviewPage = 1; reviewPage <= 5; reviewPage += 1) {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?pugilist-cinema=${reviewPage}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const heroes = scene.locator("[data-testid='dungeon-combat-actor'][data-team='heroes']");
    await expect(scene).toBeVisible();
    await expect(heroes).toHaveCount(4);
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']"))
      .toHaveCount(4);
    await expect(scene.locator("[data-team='heroes'][data-visual-pose='combat_idle']")).toHaveCount(4);

    await expectSpritesDecoded(heroes);
    const sources = await heroes.locator("img").evaluateAll((images) => images.map((image) => {
      const sprite = image as HTMLImageElement;
      const canvas = document.createElement("canvas");
      canvas.width = sprite.naturalWidth;
      canvas.height = sprite.naturalHeight;
      const context = canvas.getContext("2d")!;
      context.drawImage(sprite, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const visible = { left: canvas.width, top: canvas.height, right: -1, bottom: -1 };
      for (let y = 0; y < canvas.height; y += 1) {
        for (let x = 0; x < canvas.width; x += 1) {
          if (pixels[(y * canvas.width + x) * 4 + 3] <= 32) continue;
          visible.left = Math.min(visible.left, x);
          visible.top = Math.min(visible.top, y);
          visible.right = Math.max(visible.right, x + 1);
          visible.bottom = Math.max(visible.bottom, y + 1);
        }
      }
      return {
        visible,
        naturalWidth: sprite.naturalWidth,
        naturalHeight: sprite.naturalHeight,
        source: sprite.currentSrc,
      };
    }));
    const firstVariant = (reviewPage - 1) * 2 + 1;
    const expectedNames = (["female", "male"] as const).flatMap((gender) => (
      [firstVariant, firstVariant + 1].map((variant) => (
        `pugilist-${gender}-${String(variant).padStart(2, "0")}-combat-idle-v${gender === "male" ? ({ 1: 2, 3: 3, 4: 2, 5: 2 } as Record<number, number>)[variant] ?? 1 : variant === 1 ? 2 : 1}`
      ))
    ));
    expect(sources).toHaveLength(4);
    expect(sources.filter(({ naturalWidth, naturalHeight }) => !(
      naturalWidth >= 341 && naturalHeight === 920
    )), "sprites with a wrong size").toEqual([]);
    expect(expectedNames.filter((name) => !sources.some(({ source }) => source.includes(name))), "missing sprites").toEqual([]);
    const loadedPugilistFiles = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => entry.name).filter((name) => name.includes("/hero-sprites/")));
    expect([...new Set(loadedPugilistFiles)].sort()).toEqual(sources.map(({ source }) => source).sort());
    const layouts = [];
    for (const width of [1440, 1280, 1024, 512]) {
      await page.setViewportSize({ width, height: 1000 });
      await expectCombatSceneContained(page);
      const spriteBounds = await heroes.locator("img").evaluateAll((images, sourceImages) => images.map((image) => {
        const sprite = image as HTMLImageElement;
        const source = sourceImages.find((entry) => entry.source === sprite.currentSrc)!;
        const stage = image.closest("[data-testid='dungeon-combat-stage']")!.getBoundingClientRect();
        const box = image.getBoundingClientRect();
        // Transparent padding may extend outside the stage; test the visible pixels.
        const visible = {
          left: box.left + source.visible.left / source.naturalWidth * box.width,
          right: box.left + source.visible.right / source.naturalWidth * box.width,
          top: box.top + source.visible.top / source.naturalHeight * box.height,
          bottom: box.top + source.visible.bottom / source.naturalHeight * box.height,
        };
        return {
          source: source.source,
          imageBox: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
          visible,
          stage: { left: stage.left, right: stage.right, top: stage.top, bottom: stage.bottom },
          clipped: visible.left < stage.left - 1 || visible.right > stage.right + 1
            || visible.top < stage.top - 1 || visible.bottom > stage.bottom + 1,
        };
      }), sources);
      layouts.push({ width, sprites: spriteBounds });
      expect.soft(spriteBounds.filter(({ clipped }) => clipped),
        `Pugilist page ${reviewPage}, viewport ${width}px`).toEqual([]);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await scene.screenshot({ path: testInfo.outputPath(`pugilist-page-${reviewPage}.png`) });
    const cold = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/cdi-157/") && (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => ({ url: entry.name, transfer: (entry as PerformanceResourceTiming).transferSize,
        encoded: (entry as PerformanceResourceTiming).encodedBodySize })));
    expect(cold).toHaveLength(4);
    expect(cold.map(({ url }) => url).sort()).toEqual(sources.map(({ source }) => source).sort());
    expect(cold.filter(({ encoded, transfer }) => !(encoded > 0 && transfer > 0)), "sprites not downloaded").toEqual([]);
    expect(cold.reduce((sum, entry) => sum + entry.encoded, 0)).toBeLessThanOrEqual(2 * 1024 * 1024);
    await page.reload();
    await expect(heroes.locator("[data-testid='dungeon-combat-visual'][data-asset-status='ready']")).toHaveCount(4);
    await expectSpritesDecoded(heroes);
    const warm = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((entry) => entry.name.includes("/cdi-157/") && (entry as PerformanceResourceTiming).initiatorType === "img")
      .map((entry) => ({ url: entry.name, transfer: (entry as PerformanceResourceTiming).transferSize,
        encoded: (entry as PerformanceResourceTiming).encodedBodySize })));
    expect(warm.map(({ url }) => url).sort()).toEqual(cold.map(({ url }) => url).sort());
    expect(warm.reduce((sum, entry) => sum + entry.transfer, 0))
      .toBeLessThan(cold.reduce((sum, entry) => sum + entry.transfer, 0));
    const metricsPath = testInfo.outputPath(`pugilist-page-${reviewPage}-network.json`);
    await writeFile(metricsPath, JSON.stringify({ cold, warm, layouts,
      decodedBytes: sources.reduce((sum, sprite) => sum + sprite.naturalWidth * sprite.naturalHeight * 4, 0),
    }, null, 2));
    await testInfo.attach(`pugilist-page-${reviewPage}-network`, { path: metricsPath, contentType: "application/json" });
  }
});

test("keeps the PC combat scene composed at the 1024px / 200% zoom equivalent", async ({ page }) => {
  // Browser zoom divides the CSS viewport. A 512px CSS viewport exercises the
  // layout available to a 1024px desktop viewport at 200% without claiming
  // support for a standalone mobile viewport.
  await page.setViewportSize({ width: 512, height: 1000 });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1");
  await expect(page.getByTestId("dungeon-combat-scene")).toBeVisible();
  await expect(page.getByTestId("dungeon-combat-actor")).toHaveCount(7);
  await expectCombatSceneContained(page);
});

test("draws a hero at the same size on guard and at ease", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  // Both Novice images hold the same body height: only the scene could make a hero grow or shrink.
  const drawnHeights = async (options: string, pose: string) => {
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&heroes=Novice_Female_0,Novice_Male_0&${options}`);
    const sprites = page.locator(`[data-testid='dungeon-combat-actor'][data-visual-pose='${pose}'] img`);
    await expect(sprites.first()).toBeVisible();
    return sprites.evaluateAll((images) => images.map((image) => (image as HTMLImageElement).offsetHeight));
  };
  const onGuard = await drawnHeights("step=3", "combat_idle");
  expect(onGuard.length).toBeGreaterThan(0);
  expect(await drawnHeights("complete=1", "neutral")).toEqual(onGuard);
});

test("keeps dodge, critical, KO, result and reduced motion tied to the authoritative step", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });

  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&step=3");
  const scene = page.getByTestId("dungeon-combat-scene");
  await expect(scene.locator("[data-testid='dungeon-combat-actor'][data-active='true']")).toHaveAttribute("data-team", "enemies");
  await expect(page.getByTestId("dungeon-combat-effect").locator("[data-effect-value]")).toHaveText("Esquive");
  expect(await scene.locator("[data-testid='dungeon-combat-actor'][data-active='true']").evaluate((element) => (
    getComputedStyle(element).getPropertyValue("--actor-aura-solid").trim()
  ))).toBe("#f05252");

  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&step=4");
  await expect(page.getByTestId("dungeon-combat-effect")).toHaveAttribute("data-kind", "critical");
  await expect(page.getByTestId("dungeon-combat-effect").locator("[data-effect-value]")).toHaveText("−10");
  await expect(page.getByTestId("dungeon-combat-effect")).toHaveAccessibleName(/^Critique −10, /);
  await expect(scene.locator("[data-testid='dungeon-combat-actor'][data-state='ko']")).toHaveAttribute("data-team", "enemies");

  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&step=5");
  await expect(scene.locator("[data-testid='dungeon-combat-actor'][data-state='ko'][data-team='heroes']")).toHaveCount(1);
  await expect(scene.locator("[data-testid='dungeon-combat-actor'][data-active='true']")).toHaveAttribute("data-team", "enemies");

  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&complete=1");
  await expect(page.getByTestId("dungeon-combat-result").locator("strong")).toHaveText("Victoire");
  await expect(page.getByTestId("dungeon-combat-rewards")).toHaveText("+8 or");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&step=4");
  expect(await scene.locator("[data-motion='melee']").evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
  await expectCombatSceneContained(page);
});

for (const width of [1024, 1280, 1440] as const) {
  test(`keeps treasure and rest scenes composed at ${width}px PC width`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });

    await page.goto("/tests/browser/fixtures/dungeon-harness.html?non-combat-scene=treasure");
    const treasureScene = page.getByTestId("dungeon-combat-scene");
    await expect(treasureScene).toBeVisible();
    await expect(page.getByTestId("dungeon-combat-stage")).toHaveAttribute("data-asset-status", "ready");
    await expect(page.getByTestId("dungeon-combat-stage")).toHaveCSS("background-image", /treasure-vault-background-v2/);
    await expect(treasureScene.locator("img[src*='treasure-chest-gold-v1']").locator("..")).toHaveAttribute("data-asset-status", "ready");
    await expect(page.getByTestId("dungeon-non-combat-summary-item")).toHaveCount(2);
    await expect(page.getByTestId("dungeon-non-combat-summary-item").nth(0)).toHaveText("+17 or");
    await expect(page.getByTestId("dungeon-non-combat-summary-item").nth(1)).toHaveText("Débris métalliques ×2");
    await expect(treasureScene.getByTestId("dungeon-combat-actor")).toHaveCount(4);
    await expect(treasureScene.getByTestId("dungeon-combat-effect")).toHaveCount(0);
    await expectNonCombatSceneComposed(page, "treasure-chest-gold-v1", [0.85, 1.25]);

    await page.goto("/tests/browser/fixtures/dungeon-harness.html?non-combat-scene=rest");
    const restScene = page.getByTestId("dungeon-combat-scene");
    await expect(restScene).toBeVisible();
    await expect(page.getByTestId("dungeon-combat-stage")).toHaveCSS("background-image", /rest-chamber-background-v1/);
    await expect(restScene.locator("img[src*='rest-camp-v2']").locator("..")).toHaveAttribute("data-asset-status", "ready");
    await expect(page.getByLabel("Repos")).toHaveText("Repos terminé");
    await expect(restScene.getByTestId("dungeon-combat-actor")).toHaveCount(4);
    await expect(restScene.getByTestId("dungeon-combat-effect")).toHaveCount(10);
    await expect(restScene.getByText("Réanimé", { exact: true })).toHaveCount(2);
    await expect(restScene.getByLabel(/^PV \+16 · 16\/80, /)).toHaveAttribute("data-kind", "recovery-health");
    await expect(restScene.getByLabel(/^PM \+4 · 4\/20, /)).toHaveAttribute("data-kind", "recovery-mana");
    await expect(restScene.getByLabel(/^PV \+18 · 18\/90, /)).toHaveAttribute("data-kind", "recovery-health");
    await expect(restScene.getByLabel(/^PM \+4 · 6\/18, /)).toHaveAttribute("data-kind", "recovery-mana");
    await expect(restScene.getByLabel(/^PV \+16 · 16\/80, /)).toHaveText("+16");
    await expect(restScene.getByLabel(/^PM \+4 · 4\/20, /)).toHaveText("+4");
    const restoredTarget = await restScene.getByLabel(/^PV \+16 · 16\/80, /).getAttribute("data-target-actor-id");
    expect(restoredTarget).not.toBeNull();
    const sequentialEffects = restScene.locator(`[data-testid='dungeon-combat-effect'][data-target-actor-id='${restoredTarget}']`);
    await expect(sequentialEffects).toHaveCount(3);
    // Mana is portalled below the gauges, so DOM order is not chronological.
    expect(await sequentialEffects.evaluateAll((effects) => effects
      .map((effect) => getComputedStyle(effect).animationDelay).sort((a, b) => parseFloat(a) - parseFloat(b)))).toEqual([
      "0s",
      "1.2s",
      "2.4s",
    ]);
    expect(new Set(await sequentialEffects.evaluateAll((effects) => effects.map((effect) => getComputedStyle(effect).whiteSpace)))).toEqual(new Set(["nowrap"]));
    // Shortened result labels finish before the next resource announcement.
    expect(new Set(await sequentialEffects.evaluateAll((effects) => effects
      .map((effect) => getComputedStyle(effect).animationDuration)))).toEqual(new Set(["0.8s"]));
    await expectNonCombatSceneComposed(page, "rest-camp-v2", [1.6, 2.1]);
  });
}

test("disables treasure and rest arrival motion when reduced motion is requested", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const kind of ["treasure", "rest"] as const) {
    const assetName = kind === "treasure" ? "treasure-chest-gold-v1" : "rest-camp-v2";
    const label = kind === "treasure" ? "Trésor" : "Repos";
    await page.goto(`/tests/browser/fixtures/dungeon-harness.html?non-combat-scene=${kind}`);
    const scene = page.getByTestId("dungeon-combat-scene");
    const accessory = scene.locator(`img[src*='${assetName}']`).locator("..");
    await expect(accessory).toHaveAttribute("data-asset-status", "ready");
    expect(await accessory.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
    expect(await page.getByLabel(label).evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
  }
});
