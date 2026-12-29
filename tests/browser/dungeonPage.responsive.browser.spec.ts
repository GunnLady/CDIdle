import { expect, test } from "@playwright/test";

const viewports = [
  { name: "mobile", width: 360, height: 800 },
  { name: "tablet", width: 768, height: 900 },
  { name: "compact", width: 1024, height: 900 },
  { name: "desktop boundary", width: 1280, height: 900 },
  { name: "desktop", width: 1440, height: 1000 },
] as const;

for (const viewport of viewports) {
  test(`keeps Dungeon usable at ${viewport.name} ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/tests/browser/fixtures/dungeon-harness.html");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    const progression = page.getByTestId("dungeon-progression-panel");
    const encounter = page.getByTestId("dungeon-current-encounter");
    const party = page.getByTestId("dungeon-party-panel");
    const roster = page.getByTestId("dungeon-party-roster");
    const heroSheet = page.getByTestId("dungeon-hero-sheet");
    const history = page.getByTestId("dungeon-history-panel");
    const boxes = await Promise.all([encounter, progression, party, history].map((locator) => locator.boundingBox()));
    boxes.forEach((box) => expect(box).not.toBeNull());
    // The fight, its journal and its button hold in the window under the top bar (CDI-104).
    expect(Math.round(boxes[0]!.height)).toBe(Math.min(675, Math.max(640, viewport.height - 128)));
    const [stageBox, journalBox] = await Promise.all([page.getByTestId("dungeon-combat-stage"), encounter.locator("details > summary").first()].map((locator) => locator.boundingBox()));
    expect(journalBox!.y).toBeGreaterThanOrEqual(stageBox!.y + stageBox!.height);
    expect(journalBox!.height).toBeGreaterThan(24);
    expect(await page.getByTestId("dungeon-encounter-transcript").evaluate((element) => getComputedStyle(element).overflowY)).toBe("auto");
    expect(boxes[0]!.y).toBeLessThan(boxes[1]!.y);
    expect(boxes[1]!.y).toBeLessThan(boxes[2]!.y);
    if (viewport.width >= 1280) {
      expect(Math.abs(boxes[1]!.x - boxes[2]!.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(boxes[1]!.width - boxes[2]!.width)).toBeLessThanOrEqual(2);
      const slotBoxes = await page.getByTestId("dungeon-party-slot").evaluateAll((slots) => slots.map((slot) => slot.getBoundingClientRect().height));
      // Two slots a row, of one height; a row without heroes stays short.
      expect(Math.round(slotBoxes[0]!)).toBe(Math.round(slotBoxes[1]!));
      expect(Math.round(slotBoxes[2]!)).toBe(Math.round(slotBoxes[3]!));
      expect(slotBoxes[2]!).toBeLessThan(slotBoxes[0]!);
      expect((await progression.boundingBox())!.height).toBeLessThanOrEqual(200);
      expect(await page.getByTestId("dungeon-reserves-list").evaluate((element) => getComputedStyle(element).overflowY)).toBe("visible");
      const [rosterBox, sheetBox] = await Promise.all([roster.boundingBox(), heroSheet.boundingBox()]);
      expect(rosterBox!.x).toBeLessThan(sheetBox!.x);
      expect(Math.abs(rosterBox!.y - sheetBox!.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(rosterBox!.height - sheetBox!.height)).toBeLessThanOrEqual(2);
    } else {
      const [rosterBox, sheetBox] = await Promise.all([roster.boundingBox(), heroSheet.boundingBox()]);
      expect(rosterBox!.y).toBeLessThan(sheetBox!.y);
    }
    expect(boxes[2]!.y).toBeLessThan(boxes[3]!.y);

    await history.locator("summary").click();
    expect(await history.evaluate((element) => (element as HTMLDetailsElement).open)).toBe(false);
    await history.locator("summary").click();
    expect(await history.evaluate((element) => (element as HTMLDetailsElement).open)).toBe(true);

    await page.getByRole("button", { name: "Déployer Borin" }).click();
    await expect(page.getByRole("button", { name: "Retirer Borin" })).toBeVisible();
    await expect(page.getByTestId("mutation-count")).toHaveText("1");
  });
}

for (const [width, height] of [[360, 800], [768, 900], [1280, 800], [1366, 768], [1920, 1080]] as const) {
  test(`shows every hero of a full guild by face at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/tests/browser/fixtures/dungeon-harness.html?guild=1&checkpoint=1");
    await expect(page.getByTestId("dungeon-checkpoint-decision").getByTestId("hero-face")).toHaveCount(4);
    await page.goto("/tests/browser/fixtures/dungeon-harness.html?guild=1");
    const roster = page.getByTestId("dungeon-party-roster");
    // Four in the team, six in reserve, and their pictures really load.
    await expect(roster.getByTestId("hero-face").locator("img")).toHaveCount(10);
    await expect(page.getByTestId("dungeon-hero-sheet").getByTestId("hero-face").locator("img")).toHaveCount(1);
    // The open tab of the hero sheet stands out at every size.
    const tabColour = (name: string) => page.getByRole("navigation", { name: "Sections de la fiche héros" }).getByRole("button", { name }).evaluate((button) => getComputedStyle(button).backgroundColor);
    expect(await tabColour("Profil")).not.toBe(await tabColour("Équipement"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const faults = await roster.evaluate((root) => [...root.querySelectorAll<HTMLElement>("*")].filter((element) => {
      const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim());
      if (!text || element.getAttribute("role") === "tooltip" || element.tagName === "BUTTON") return false;
      const card = element.closest("[class*=rounded-ui]") ?? root;
      return getComputedStyle(element).display !== "inline" && element.scrollWidth > element.clientWidth + 1
        || element.getBoundingClientRect().right > card.getBoundingClientRect().right + 1;
    }).map((element) => element.textContent));
    expect(faults).toEqual([]);
  });
}

test("integrates the combat scene and keeps the PC animation preference local", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?step=2");

  const encounter = page.getByTestId("dungeon-current-encounter");
  const scene = encounter.getByTestId("dungeon-combat-scene");
  await expect(scene).toBeVisible();
  await expect(encounter.getByTestId("dungeon-enemy-group")).toHaveCount(0);
  await expect(scene).toHaveAttribute("data-animations", "enabled");

  await encounter.getByRole("button", { name: "Animations : actives" }).click();
  await expect(scene).toHaveAttribute("data-animations", "disabled");
  await encounter.getByText("Journal détaillé").click();
  await expect(encounter.getByTestId("dungeon-encounter-transcript")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("dungeon-combat-scene")).toHaveAttribute("data-animations", "disabled");
});

test("keeps Dungeon consultation local in read-only mode", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?readonly=1");
  await page.getByRole("button", { name: /^Borin/ }).click();
  const heroSheet = page.getByTestId("dungeon-hero-sheet");
  await expect(heroSheet).not.toContainText("Humain · Novice");
  await expect(heroSheet.getByTestId("hero-face")).toBeVisible();
  await expect(heroSheet).toContainText("Défense magique");
  await page.getByRole("button", { name: "Compétences" }).click();
  await expect(page.getByTestId("dungeon-hero-skills")).toBeVisible();
  await page.getByRole("button", { name: "Équipement" }).click();
  await expect(page.getByTestId("dungeon-hero-equipment")).toBeVisible();
  await expect(page.getByRole("button", { name: "Déployer Borin" })).toBeDisabled();
  await expect(page.getByText("Récolte terminée")).toHaveCount(0);
  await expect(page.getByTestId("dungeon-history-panel").getByRole("button", { name: "Effacer les notes" })).toBeVisible();
  await expect(page.getByTestId("mutation-count")).toHaveText("0");
});
