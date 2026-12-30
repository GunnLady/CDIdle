import { expect, test } from "@playwright/test";

const viewports = [
  { name: "mobile", width: 360, height: 800 },
  { name: "tablet", width: 768, height: 900 },
  { name: "compact", width: 1024, height: 900 },
  { name: "desktop boundary", width: 1280, height: 900 },
  { name: "desktop", width: 1440, height: 1000 },
] as const;

for (const viewport of viewports) {
  test(`keeps the City usable at ${viewport.name} ${viewport.width}px`, async ({ page }) => {
    const commandRequests: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/game-api/")) commandRequests.push(request.url());
    });
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/tests/browser/fixtures/city-harness.html?readonly=1&forge=1");

    const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(horizontalOverflow).toBeLessThanOrEqual(0);

    const selected = page.getByTestId("selected-building-panel");
    const buildings = page.getByTestId("building-list-panel");
    const assignments = page.getByTestId("assignment-panel");
    await expect(page.locator('button[data-testid^="building-"]')).toHaveCount(14);
    const [selectedBox, buildingsBox, assignmentsBox] = await Promise.all([
      selected.boundingBox(), buildings.boundingBox(), assignments.boundingBox(),
    ]);
    expect(selectedBox).not.toBeNull();
    expect(buildingsBox).not.toBeNull();
    expect(assignmentsBox).not.toBeNull();
    if (viewport.width >= 1280) {
      expect(Math.abs(selectedBox!.y - buildingsBox!.y)).toBeLessThanOrEqual(2);
      expect(selectedBox!.x).toBeLessThan(buildingsBox!.x);
      expect(Math.abs(selectedBox!.x - assignmentsBox!.x)).toBeLessThanOrEqual(2);
      expect(assignmentsBox!.y).toBeGreaterThan(selectedBox!.y + selectedBox!.height);
      expect(selectedBox!.width).toBeGreaterThan(buildingsBox!.width);
      expect(Math.abs(selectedBox!.width - assignmentsBox!.width)).toBeLessThanOrEqual(2);
    } else {
      expect(selectedBox!.y).toBeLessThan(buildingsBox!.y);
      expect(buildingsBox!.y).toBeLessThan(assignmentsBox!.y);
    }

    if (viewport.width >= 1280) {
      const listScroll = page.getByTestId("building-list-scroll");
      expect(await listScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
      const selectedTop = (await selected.boundingBox())!.y;
      await listScroll.evaluate((element) => { element.scrollTop = element.scrollHeight; });
      expect(Math.abs((await selected.boundingBox())!.y - selectedTop)).toBeLessThanOrEqual(1);
    }

    await page.getByTestId("building-forge").click();
    await expect(selected).toContainText("Forge rustique");
    await expect(page.getByRole("button", { name: "Forger" })).toHaveCount(0);
    await expect(page.getByTestId("mutation-count")).toHaveText("0");
    const history = page.getByTestId("city-history-panel");
    await expect(history).toContainText("La scierie produit du bois.");
    await expect(history).not.toContainText("Le groupe terrasse un squelette.");
    await history.locator("summary").click();
    expect(await history.evaluate((element) => (element as HTMLDetailsElement).open)).toBe(false);
    await history.locator("summary").click();
    expect(await history.evaluate((element) => (element as HTMLDetailsElement).open)).toBe(true);
    expect(commandRequests).toEqual([]);
  });
}

for (const [width, height, plans] of [[360, 800, 0], [390, 844, 0], [768, 900, 0], [1280, 720, 4], [1366, 768, 5], [1920, 1080, 9]] as const) {
  test(`crafts from the Fabrication tab at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/tests/browser/fixtures/city-harness.html?workshop=1&forge=3");
    await page.getByRole("button", { name: "Fabrication", exact: true }).click();
    const wide = width >= 1280;
    const workspace = page.getByTestId("forge-workspace");
    const anvil = page.getByTestId("forge-anvil");
    const forge = anvil.getByRole("button", { name: "Forger" });
    const check = async (step: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), step).toBeLessThanOrEqual(0);
      const faults = await workspace.evaluate((root) => [...root.querySelectorAll<HTMLElement>("*")].filter((element) => {
        if (![...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()) || element.getClientRects().length === 0) return false;
        const style = getComputedStyle(element);
        return element.className !== "sr-only" && element.tagName !== "OPTION" && (parseFloat(style.fontSize) < 13 || style.display !== "inline" && element.scrollWidth > element.clientWidth + 1);
      }).map((element) => element.textContent));
      expect(faults, step).toEqual([]);
    };

    await page.getByRole("button", { name: "À découvrir", exact: true }).click();
    if (wide) {
      expect(await page.locator("main").evaluate((main) => main.scrollHeight - main.clientHeight)).toBeLessThanOrEqual(1);
      const visible = await page.getByTestId("forge-plan-list").evaluate((list) => [...list.children].filter((row) => row.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 1).length);
      expect(visible).toBeGreaterThanOrEqual(plans);
    } else {
      await expect(anvil).toBeHidden();
    }
    await page.getByRole("button", { name: /^Sabre évolutif/ }).click();
    await expect(anvil).toContainText("Sabre · Une main");
    await anvil.getByRole("button", { name: "Abel · niv. 9" }).click();
    await expect(forge).toBeInViewport({ ratio: 1 });
    await check("plan");

    await forge.click();
    const finish = page.getByRole("button", { name: "Finaliser · Commune" });
    await expect(finish).toBeVisible();
    // The result shows itself, and its offer is in view with the button that would refuse it.
    await expect(page.getByRole("heading", { name: "Sabre évolutif" })).toBeInViewport({ ratio: 1 });
    if (width >= 1366) await expect(page.getByText("Accepter l’amélioration")).toBeInViewport({ ratio: 1 });
    await expect(page.getByText("1 objet à finir")).toBeVisible();
    if (wide) await expect(finish).toBeInViewport({ ratio: 1 });
    await check("result");
    // The item to finish never locks the player in.
    await page.getByRole("button", { name: "Bâtiments", exact: true }).click();
    await expect(page.getByTestId("building-list-panel")).toBeVisible();
    await page.getByRole("button", { name: /^Fabrication/ }).click();
    await finish.click();
    await expect(page.getByText("1 objet à finir")).toHaveCount(0);
    await expect(page.getByTestId("mutation-count")).toHaveText("2");
  });
}

test("exposes Forge construction only after its prerequisites are met", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/tests/browser/fixtures/city-harness.html?forge=0");
  await page.getByTestId("building-list-scroll").evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await page.getByTestId("building-forge").click();

  const selected = page.getByTestId("selected-building-panel");
  const build = selected.getByRole("button", { name: "Bâtir" });
  await expect(build).toBeEnabled();
  await build.click();
  await expect(page.getByTestId("mutation-count")).toHaveText("1");
});
