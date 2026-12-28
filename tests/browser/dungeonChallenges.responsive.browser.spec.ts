import { expect, test, type Page } from "@playwright/test";

const challengeKinds = [
  "trap",
  "enigma",
  "ambush",
  "ritual",
  "obstacle",
  "negotiation",
] as const;

const challengeLabels = {
  trap: "Piège",
  enigma: "Énigme",
  ambush: "Embuscade",
  ritual: "Rituel",
  obstacle: "Obstacle",
  negotiation: "Négociation",
} as const;

async function openChallenge(
  page: Page,
  kind: typeof challengeKinds[number],
  outcome: "victory" | "defeat",
  animations = false,
) {
  const step = outcome === "victory" ? 6 : 5;
  await page.goto(
    `/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&challenge=${kind}&outcome=${outcome}&step=${step}${animations ? "" : "&animations=0"}`,
  );
  const scene = page.getByTestId("dungeon-combat-scene");
  await expect(scene).toBeVisible();
  await expect(scene).toHaveAttribute("data-encounter-kind", kind);
  await expect(scene.getByTestId("dungeon-combat-actor")).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Explorer la salle" })).toBeVisible();
  return scene;
}

test("stages all six successful challenges with their own device and animation", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  const animationNames = new Set<string>();

  for (const kind of challengeKinds) {
    const scene = await openChallenge(page, kind, "victory", true);
    const accessory = scene.getByTestId("dungeon-non-combat-accessory");
    const selected = scene.locator("[data-testid='dungeon-combat-actor'][data-active='true']");
    // An ambush has no device: its enemies hide in the dark.
    if (kind === "ambush") await expect(accessory).toHaveCount(0);
    else await expect(accessory).toHaveAttribute("data-visual-key", `encounter:challenge:${kind}`);
    await expect(selected).toHaveCount(1);
    await expect(selected).toHaveAccessibleName(/Céleste/);
    await expect(scene.getByRole("list", { name: challengeLabels[kind] })).toBeVisible();
    await expect(scene.getByText("Épreuve réussie")).toBeVisible();
    if (kind !== "ambush") animationNames.add(await accessory.evaluate((element) => getComputedStyle(element).animationName));
  }

  expect(animationNames.size).toBe(challengeKinds.length - 1);
});

test("shows exact failed consequences without presenting a party wipe", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });

  for (const kind of challengeKinds) {
    const scene = await openChallenge(page, kind, "defeat");
    await expect(scene).toHaveAttribute("data-encounter-outcome", "defeat");
    await expect(scene.getByText("Épreuve échouée · progression maintenue")).toBeVisible();
    await expect(scene.getByTestId("dungeon-combat-result")).toHaveCount(0);

    const effects = scene.getByTestId("dungeon-combat-effect");
    if (kind === "trap" || kind === "ambush" || kind === "obstacle") {
      await expect(effects).toHaveCount(4);
      await expect(effects).toHaveText(["−3", "−3", "−3", "−3"]);
    } else if (kind === "enigma" || kind === "ritual") {
      await expect(effects).toHaveCount(1);
      await expect(effects).toHaveText("−2");
      await expect(effects).toHaveAccessibleName(/^PM −2 · 17\/20, /);
    } else {
      await expect(effects).toHaveCount(0);
      await expect(scene.getByText("Or −7")).toBeVisible();
    }
  }
});

test("keeps the challenge outcome readable with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 1000 });
  const scene = await openChallenge(page, "ritual", "victory", true);
  const accessory = scene.getByTestId("dungeon-non-combat-accessory");
  const summary = scene.getByTestId("dungeon-non-combat-summary-item").first();

  await expect(accessory).toHaveCSS("animation-name", "none");
  await expect(summary).toHaveCSS("animation-name", "none");
  await expect(summary).toBeVisible();
});

test("keeps every challenge keyboard-focusable and loads one background plus its own prop, if any", async ({ browser }) => {
  for (const kind of challengeKinds) {
    const page = await browser.newPage();
    const imageRequests: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "image") imageRequests.push(request.url());
    });

    const scene = await openChallenge(page, kind, "victory");
    // The wall is made of pieces of its image (CDI-132), the merchant of the poses of his (CDI-133).
    const accessoryImage = scene.getByTestId("dungeon-non-combat-accessory").locator("img, image").first();
    if (kind !== "ambush") await expect(accessoryImage).toBeVisible();
    await scene.focus();
    await expect(scene).toBeFocused();
    expect(imageRequests.filter((url) => url.includes("rest-chamber-background-v1.jpg"))).toHaveLength(1);
    const prop = `challenge-${kind}-v${kind === "negotiation" ? 2 : 1}.png`;
    expect(imageRequests.filter((url) => url.includes(prop))).toHaveLength(kind === "ambush" ? 0 : 1);
    expect(imageRequests.filter((url) => url.includes("/challenge-") && !url.includes(prop))).toHaveLength(0);
    await page.close();
  }
});

test("keeps the outcome and the winnings centred while they arrive (CDI-104)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=riddle");
  await page.getByRole("button", { name: "×2" }).first().click();
  await page.getByRole("button", { name: /Rejouer/ }).first().click();
  const seen = await page.getByTestId("dungeon-combat-stage").evaluate(async (stage) => {
    const lines: { text: string; offset: number }[] = [];
    const end = performance.now() + 7_000;
    while (performance.now() < end) {
      const middle = stage.getBoundingClientRect().left + stage.getBoundingClientRect().width / 2;
      const rows = new Map<number, DOMRect[]>();
      const items = [...stage.querySelectorAll("[data-testid=dungeon-non-combat-summary-item]")];
      for (const item of items) {
        const box = item.getBoundingClientRect();
        const row = Math.round(box.top / 20);
        rows.set(row, [...(rows.get(row) ?? []), box]);
      }
      for (const boxes of rows.values()) {
        const left = Math.min(...boxes.map((box) => box.left)), right = Math.max(...boxes.map((box) => box.right));
        lines.push({ text: items.map((item) => item.textContent).join(" / "), offset: Math.abs((left + right) / 2 - middle) });
      }
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    return lines;
  });
  expect([...new Set(seen.map(({ text }) => text))]).toContain("Épreuve réussie / Or +8 / Débris métalliques ×2");
  expect(seen.some(({ text }) => text === "Épreuve réussie / Or +8")).toBe(false);
  expect(Math.max(...seen.map(({ offset }) => offset))).toBeLessThan(3);
});
