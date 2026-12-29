import { expect, test, type Page } from "@playwright/test";

const viewports = [
  { width: 360, height: 800, heroes: 0 }, { width: 768, height: 900, heroes: 0 }, { width: 1024, height: 900, heroes: 0 },
  { width: 1280, height: 720, heroes: 4 }, { width: 1366, height: 768, heroes: 5 }, { width: 1440, height: 900, heroes: 6 }, { width: 1920, height: 1080, heroes: 8 },
];
const open = async (page: Page, query = "") => {
  await page.goto(`/tests/browser/fixtures/heroes-harness.html${query}`);
  await expect(page.getByTestId("hero-roster-panel")).toBeVisible();
};

for (const { width, height, heroes } of viewports) {
  test(`keeps the heroes readable and usable at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const wide = width >= 1280;
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const sheet = page.getByTestId("selected-hero-panel");
    const recruit = page.getByRole("button", { name: /Recruter/ });
    if (wide) {
      // Same width as the other pages, and no scrolling of the page itself.
      expect((await page.getByTestId("heroes-page-layout").boundingBox())!.width).toBe((await page.getByTestId("page-content-scroll-region").boundingBox())!.width);
      expect(await page.locator("main").evaluate((main) => main.scrollHeight - main.clientHeight)).toBeLessThanOrEqual(1);
      const fullyVisible = await page.getByTestId("hero-roster-scroll").evaluate((list) => [...list.querySelectorAll("li")].filter((line) => line.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 1).length);
      expect(fullyVisible).toBeGreaterThanOrEqual(heroes);
      await expect(recruit).toBeInViewport({ ratio: 1 });
    } else {
      await expect(sheet).toBeHidden();
    }

    await page.getByTestId("hero-roster-Borin").click();
    await expect(sheet).toContainText("Borin");
    await expect(sheet).toBeInViewport({ ratio: 0.99 });
    await expect(sheet.getByText("Paire", { exact: true })).toBeVisible();
    // Everything at once on a roomy screen, one tab at a time elsewhere: never the same text in two places.
    const roomy = wide && height >= 1056;
    const parts = [sheet.getByRole("heading", { name: "Combat" }), sheet.getByRole("heading", { name: "Compétences actives" })];
    await expect(parts[0]).toBeVisible();
    await expect(parts[1]).toBeVisible({ visible: roomy });
    await expect(sheet.getByRole("button", { name: "Compétences" })).toBeVisible({ visible: !roomy });
    for (const view of roomy ? ["Main principale"] : ["Caractéristiques", "Compétences", "Main principale"]) {
      await sheet.getByRole("button", { name: new RegExp(view) }).click();
      if (view === "Compétences") { await expect(parts[0]).toBeHidden(); await expect(parts[1]).toBeVisible(); }
      const faults = await page.getByTestId("heroes-page-layout").evaluate((root) => [...root.querySelectorAll<HTMLElement>("*")].filter((element) => {
        if (![...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()) || element.getClientRects().length === 0) return false;
        return parseFloat(getComputedStyle(element).fontSize) < 13 || element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).display !== "inline";
      }).map((element) => element.textContent));
      expect(faults, view).toEqual([]);
      expect(await sheet.evaluate((element) => element.scrollWidth - element.clientWidth), view).toBeLessThanOrEqual(0);
    }
    if (roomy) {
      await sheet.getByRole("button", { name: "Retour à la fiche" }).click();
      await expect(parts[0]).toBeVisible();
    }
    if (!wide) {
      await page.getByRole("button", { name: "Fermer" }).click();
      await expect(sheet).toBeHidden();
    }
    await expect(page.getByTestId("mutations")).toBeEmpty();
  });
}

test("composes the team, removes an item and dismisses only after a second press", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  const mutations = page.getByTestId("mutations");
  await expect(page.getByRole("button", { name: "Déployer Doran" })).toBeDisabled();
  await page.getByRole("button", { name: "Retirer Lior" }).click();
  await page.getByRole("button", { name: "Déployer Doran" }).click();
  await expect(page.getByRole("button", { name: "Retirer Doran" })).toBeVisible();
  await page.getByTestId("hero-roster-Doran").click();
  await page.getByRole("button", { name: /Main principale/ }).click();
  await page.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(page.getByTestId("hero-sheet-details")).toContainText("Combat");
  // A double click asks, then answers no.
  await page.getByRole("button", { name: "Congédier…" }).dblclick();
  await expect(mutations).toHaveText("toggle:Lior toggle:Doran unequip:Doran:mainHand");
  await page.getByRole("button", { name: "Congédier…" }).click();
  await page.getByRole("button", { name: "Oui, congédier" }).click();
  await expect(mutations).toContainText("dismiss:Doran");
  await expect(page.getByTestId("hero-roster-Doran")).toHaveCount(0);
});

test("only consults in read-only mode", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page, "?readonly=1");
  await expect(page.getByRole("button", { name: "Retirer Ariane" })).toBeDisabled();
  await page.getByTestId("hero-roster-Borin").click();
  await expect(page.getByTestId("selected-hero-panel")).toContainText("Borin");
  await expect(page.getByRole("button", { name: "Congédier…" })).toBeDisabled();
  await expect(page.getByTestId("mutations")).toBeEmpty();
});
