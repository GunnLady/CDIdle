import { expect, test } from "@playwright/test";

const viewports = [
  { width: 360, height: 800, rows: 0 }, { width: 390, height: 844, rows: 0 }, { width: 768, height: 1024, rows: 0 },
  { width: 1280, height: 720, rows: 3 }, { width: 1366, height: 768, rows: 5 }, { width: 1536, height: 864, rows: 5 }, { width: 1920, height: 1080, rows: 8 },
] as const;

for (const { width, height, rows } of viewports) {
  test(`keeps the chest readable and usable at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/tests/browser/fixtures/storage-harness.html");
    const detail = page.getByTestId("storage-item-detail");
    const wide = width >= 1280;
    await expect(page.locator("[data-testid^=storage-item-item-]").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("[data-testid=storage-toolbar] img")].every((image) => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
    if (wide) await expect(detail).toBeVisible();
    else await expect(detail).toBeHidden();

    await page.getByRole("group", { name: "Comparer pour" }).getByRole("button", { name: /Ariane/ }).click();
    await page.locator("[data-testid^=storage-item-item-] button").first().click();
    // The button that equips is on screen, without scrolling.
    await expect(page.getByRole("button", { name: "Équiper Ariane" })).toBeInViewport({ ratio: 1 });

    const layout = await page.evaluate(() => {
      const list = document.querySelector("[data-testid=storage-item-list]")!;
      const area = list.getBoundingClientRect();
      const parts = [...document.querySelectorAll<HTMLElement>("[data-testid=storage-page-layout] *")].filter((node) => node.offsetParent !== null);
      const texts = parts.filter((node) => [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent!.trim()));
      const main = document.querySelector("main")!;
      return {
        whole: [...list.children].filter((row) => { const box = row.getBoundingClientRect(); return box.top >= area.top - 1 && box.bottom <= Math.min(innerHeight, area.bottom) + 1; }).length,
        sideways: document.documentElement.scrollWidth - innerWidth,
        pageScroll: main.scrollHeight - main.clientHeight,
        small: texts.filter((node) => parseFloat(getComputedStyle(node).fontSize) < 13).map((node) => node.textContent),
        cut: texts.filter((node) => getComputedStyle(node).display !== "inline" && node.tagName !== "SELECT" && node.scrollWidth > node.clientWidth + 1).map((node) => node.textContent),
      };
    });
    expect(layout.sideways).toBeLessThanOrEqual(0);
    expect(layout.small).toEqual([]);
    expect(layout.cut).toEqual([]);
    if (wide) {
      expect(layout.whole).toBeGreaterThanOrEqual(rows);
      // Only the list scrolls, unless the screen is too low for the page.
      if (height >= 768) expect(layout.pageScroll).toBeLessThanOrEqual(1);
    }

    if (!wide) await page.getByRole("button", { name: "Fermer" }).click();
    // A worn item opens from the gear of the hero, on phones too.
    await page.getByRole("group", { name: "Équipement porté par Ariane" }).locator("visible=true").getByRole("button", { name: /Épée simple/ }).click();
    await expect(detail).toContainText("Porté par Ariane");
    await expect(detail).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", wide ? { name: /^Main principale/ } : { name: "Fermer" }).locator("visible=true").click();
    const boxes = page.locator("[data-testid=storage-item-list] input[type=checkbox]");
    for (let index = 0; index < 10; index += 1) await boxes.nth(index).check();
    await page.getByRole("button", { name: "Recycler", exact: true }).click();
    await expect(page.getByRole("button", { name: "Oui, recycler" })).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Oui, recycler" }).click();
    await expect(page.getByTestId("mutations")).toHaveText(/^recycle:\d\d$/);

    // Whole groups: the choices, the summary and the question all fit.
    const picks = page.getByRole("group", { name: "Cocher pour recycler" });
    // On phones they come before the long list.
    if (!wide) expect((await picks.boundingBox())!.y).toBeLessThan((await page.getByTestId("storage-item-list").boundingBox())!.y);
    await picks.getByRole("button", { name: /^Communs/ }).click();
    await picks.getByRole("button", { name: /^Inhabituels/ }).click();
    await expect(page.getByRole("button", { name: "Recycler", exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Recycler", exact: true }).click();
    await page.getByRole("button", { name: "Oui, recycler" }).click();
    await expect(picks.getByRole("button", { name: /^Communs/ })).toHaveCount(0);
    await expect(picks.getByRole("button", { name: /^Rares/ })).toBeVisible();
  });
}

test("shows the face of every hero large enough to recognise", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/tests/browser/fixtures/storage-harness.html");
  const faces = page.getByRole("group", { name: "Comparer pour" }).locator("img");
  await expect(faces).toHaveCount(4);
  await expect.poll(() => faces.evaluateAll((images) => images.map((image) => {
    const frame = image.parentElement!.getBoundingClientRect();
    const picture = image.getBoundingClientRect();
    return frame.width >= 44 && picture.height > frame.height * 3.5 && picture.left <= frame.left && picture.right >= frame.right && picture.top <= frame.top;
  }))).toEqual([true, true, true, true]);
});

test("splits identical items, to protect or recycle a single one", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/tests/browser/fixtures/storage-harness.html");
  const copies = page.locator("[data-testid=storage-item-item-4], [data-testid=storage-item-item-57], [data-testid=storage-item-item-58], [data-testid=storage-item-item-59]");
  await expect(copies).toHaveCount(1);
  await page.getByRole("button", { name: "×4 Séparer" }).click();
  await expect(copies).toHaveCount(4);
  await page.getByTestId("storage-item-item-57").getByRole("button", { name: /^Protéger/ }).click();
  await expect(page.getByTestId("mutations")).toHaveText("lock");
  await page.getByTestId("storage-item-item-58").getByRole("checkbox").check();
  await page.getByRole("button", { name: "Recycler", exact: true }).click();
  await page.getByRole("button", { name: "Oui, recycler" }).click();
  await expect(page.getByTestId("mutations")).toHaveText("lock recycle:1");
  await expect(copies).toHaveCount(3);
  await page.getByRole("button", { name: "Regrouper" }).click();
  await expect(copies).toHaveCount(2);
  await expect(page.getByRole("button", { name: "×2 Séparer" })).toBeVisible();
});

test("protects an item, and only consults in read-only mode", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/tests/browser/fixtures/storage-harness.html");
  const row = page.locator("[data-testid^=storage-item-item-]").first();
  const lock = row.getByRole("button", { name: /^Protéger/ });
  await lock.click();
  await expect(lock).toHaveAttribute("aria-pressed", "true");
  await expect(row.getByRole("checkbox")).toHaveCount(0);
  await lock.click();
  await expect(lock).toHaveAttribute("aria-pressed", "false");
  await expect(row.getByRole("checkbox")).not.toBeChecked();
  await page.goto("/tests/browser/fixtures/storage-harness.html?readonly=1");
  await page.getByRole("group", { name: "Comparer pour" }).getByRole("button", { name: /Ariane/ }).click();
  await expect(page.getByRole("button", { name: "Équiper Ariane" })).toBeDisabled();
  await expect(page.locator("[data-testid=storage-item-list] input")).toHaveCount(0);
});
