import { describe, expect, it } from "vitest";
import {
  applyForgeCommand,
  DEFAULT_NOVICE_ITEM_BLUEPRINTS,
  type ForgeRarity,
} from "../../supabase/functions/game-api/forge-authority";
import type { CanonicalRng } from "../../supabase/functions/game-api/authoritative-rng";
import { initialCanonicalRngState } from "../../supabase/functions/game-api/authoritative-rng";
import { initialTownState } from "../../supabase/functions/game-api/town-authority";
import type { CanonicalForgeMaterialStack, CanonicalGameState } from "../../shared/contracts/authoritative";
import { FORGE_PROGRESSION_LEVELS } from "../../shared/data/forge-progression";
import { getForgeCraftCost, getForgeUpgradeCost } from "../../shared/domain/forge-economy";
import { makeHero } from "../fixtures/game";
import type { CanonicalStatModifier } from "../../shared/domain/hero-stats";

const rngAt = (value: number): CanonicalRng => ({
  next: () => value,
  nextInt: (maxExclusive) => Math.floor(value * maxExclusive),
  snapshot: () => initialCanonicalRngState(42),
});

const craftMaterials = (itemLevel: number) => getForgeCraftCost(itemLevel).materials;

const forgeState = (
  materials: CanonicalForgeMaterialStack[] = craftMaterials(1),
  heroLevel = 1,
): CanonicalGameState => ({
  ...initialTownState(42),
  resources: { ...initialTownState(42).resources, gold: 1_000_000 },
  buildings: { ...initialTownState(42).buildings, forge: 1 },
  heroes: [makeHero({ id: "smith-client", level: heroLevel })],
  storedItems: [],
  forgeMaterials: materials,
  itemBlueprints: DEFAULT_NOVICE_ITEM_BLUEPRINTS.map((entry) => ({ ...entry })),
});

describe("authoritative novice forge", () => {
  it("makes the item at the hero's level, up to the highest the forge can reach", () => {
    for (const progression of FORGE_PROGRESSION_LEVELS) {
      const { min, max } = progression.itemLevelRange;
      for (const [heroLevel, itemLevel] of [[min, min], [max, max], [max + 1, max], [99, max]] as const) {
        const cost = getForgeCraftCost(itemLevel);
        const state = {
          ...forgeState(cost.materials, heroLevel),
          resources: { ...forgeState().resources, gold: cost.gold },
          buildings: { ...forgeState().buildings, forge: progression.level },
        };
        const started = applyForgeCommand(state, {
          type: "forge.start", recipeId: "progression_sword", heroId: "smith-client", commandId: "level",
        }, rngAt(0));
        expect(started.state.pendingForge?.itemLevel).toBe(itemLevel);
        expect(started.state).toMatchObject({ resources: { gold: 0 }, forgeMaterials: [] });
      }
    }
  });

  it("works for the lowest hero by default and refuses an unknown one", () => {
    const state = {
      ...forgeState(craftMaterials(9)),
      heroes: [makeHero({ id: "high", level: 9 }), makeHero({ id: "low", level: 4 })],
    };
    const start = (heroId?: string) => applyForgeCommand(state, { type: "forge.start", recipeId: "progression_sword", heroId, commandId: "who" }, rngAt(0));
    expect(start().state.pendingForge?.itemLevel).toBe(4);
    expect(start("high").state.pendingForge?.itemLevel).toBe(9);
    expect(() => start("gone")).toThrow("forge needs a hero to work for");
  });

  it("refuses a craft without enough gold, before any roll or payment", () => {
    const { gold, materials } = getForgeCraftCost(10);
    const state = { ...forgeState(materials, 10), resources: { ...forgeState().resources, gold: gold - 1 } };
    const before = structuredClone(state);
    let draws = 0;
    const rng: CanonicalRng = { ...rngAt(0), next: () => { draws += 1; return 0; } };
    expect(() => applyForgeCommand(state, { type: "forge.start", recipeId: "progression_sword", commandId: "poor-gold" }, rng)).toThrow("insufficient gold");
    expect(state).toEqual(before);
    expect(draws).toBe(0);
  });

  it("raises the gold price at every level without a sudden jump", () => {
    const prices = Array.from({ length: 40 }, (_, index) => getForgeCraftCost(index + 1).gold);
    expect([prices[0], prices[9], prices[14], prices[19], prices[24]]).toEqual([5, 40, 360, 3_200, 28_500]);
    for (let level = 10; level < 40; level += 1) {
      expect(prices[level]! / prices[level - 1]!, `level ${level + 1}`).toBeGreaterThan(1.1);
      expect(prices[level]! / prices[level - 1]!, `level ${level + 1}`).toBeLessThan(1.65);
    }
  });

  it("uses the odds of the item level, not those of a better forge", () => {
    const state = { ...forgeState(craftMaterials(5), 5), buildings: { ...forgeState().buildings, forge: 7 } };
    const started = applyForgeCommand(state, { type: "forge.start", recipeId: "progression_sword", commandId: "odds" }, rngAt(0.5));
    expect(started.state.pendingForge?.offeredRarity).toBe("common");
  });

  it("does not publish fixed legacy models as parallel recipes", () => {
    const recipeId = "embercleaver_greataxe";
    const state = {
      ...forgeState(),
      buildings: { ...forgeState().buildings, forge: 7 },
      itemBlueprints: [{ itemId: recipeId, unlocked: true }],
    };
    expect(() => applyForgeCommand(state, {
      type: "forge.start", recipeId, commandId: "legacy-fixed",
    }, rngAt(0))).toThrow("forge blueprint is locked");
  });

  it.each([
    [0, "common"],
    [0.619999, "common"],
    [0.62, "uncommon"],
    [0.909999, "uncommon"],
    [0.91, "rare"],
    [0.989999, "rare"],
    [0.99, "epic"],
    [0.999999, "epic"],
  ] as const)("maps Forge 1 RNG %s to %s and persists the offered rarity", (roll, expected) => {
    const started = applyForgeCommand(forgeState(), { type: "forge.start", recipeId: "progression_sword", commandId: "roll" }, rngAt(roll));
    expect(started.state.pendingForge).toMatchObject({ previewId: "preview-roll", offeredRarity: expected });
    expect(started.events).toEqual([expect.objectContaining({
      type: 'forge.preview_created',
      previewId: 'preview-roll',
      itemId: 'progression_sword',
      powerModelId: 'level-bands-v1',
      offeredRarity: expected,
      craftCost: craftMaterials(1),
      goldCost: 5,
    })]);
  });

  it("finalizes a standard item when the upgrade is declined", () => {
    const started = applyForgeCommand(forgeState(), { type: "forge.start", recipeId: "progression_sword", commandId: "standard" }, rngAt(0));
    const finalized = applyForgeCommand(started.state, { type: "forge.finalize", previewId: "preview-standard", acceptUpgrade: false });
    expect(finalized.state).toMatchObject({
      pendingForge: null,
      forgeMaterials: [],
      storedItems: [{ instanceId: "item:forge:preview-standard", itemId: "progression_sword", itemLevel: 1, powerModelId: "level-bands-v1", rarity: "common" }],
    });
  });

  it("never leaves a common item past level 10, even when the upgrade is declined", () => {
    const state = { ...forgeState(craftMaterials(18), 18), buildings: { ...forgeState().buildings, forge: 3 } };
    const started = applyForgeCommand(state, { type: "forge.start", recipeId: "progression_sword", commandId: "scaled" }, rngAt(0));
    expect(started.state.pendingForge).toMatchObject({ itemLevel: 18, offeredRarity: "uncommon", powerModelId: "level-bands-v1" });
    expect(() => applyForgeCommand(started.state, {
      type: "forge.finalize", previewId: "preview-scaled", acceptUpgrade: true, chosenModifierStat: "physicalDamage",
    })).toThrow("forge upgrade is unavailable");
    const finalized = applyForgeCommand(started.state, { type: "forge.finalize", previewId: "preview-scaled", acceptUpgrade: false });
    expect(finalized.state.storedItems.at(-1)).toMatchObject({ itemLevel: 18, rarity: "uncommon", powerModelId: "level-bands-v1" });
  });

  it("scales an accepted upgrade cost and chosen bonus with the crafted level", () => {
    const upgrade = getForgeUpgradeCost("rare", 18);
    const state = {
      ...forgeState([...craftMaterials(18), { materialId: "enchanted_fragment", rarity: "rare", count: 50 }], 18),
      buildings: { ...forgeState().buildings, forge: 3 },
    };
    const started = applyForgeCommand(state, { type: "forge.start", recipeId: "progression_sword", commandId: "scaled-upgrade" }, rngAt(0.8));
    expect(started.state.pendingForge).toMatchObject({ itemLevel: 18, offeredRarity: "rare" });
    const paid = { ...started.state, forgeMaterials: upgrade };
    const finalized = applyForgeCommand(paid, {
      type: "forge.finalize", previewId: "preview-scaled-upgrade", acceptUpgrade: true, chosenModifierStat: "physicalDamage",
    });
    expect(finalized.state.forgeMaterials).toEqual([]);
    const flat = (item: { modifiers?: Array<{ stat: string; value: number }> }) => item.modifiers?.find((entry) => entry.stat === "physicalDamage")?.value ?? 0;
    const declined = applyForgeCommand(paid, { type: "forge.finalize", previewId: "preview-scaled-upgrade", acceptUpgrade: false });
    expect(finalized.state.storedItems.at(-1)).toMatchObject({ itemLevel: 18, rarity: "rare" });
    expect(flat(finalized.state.storedItems.at(-1)!)).toBeGreaterThan(flat(declined.state.storedItems.at(-1)!));
  });

  it.each([
    "progression_greataxe",
    "progression_spellbook",
    "progression_sanctified_censer",
  ] as const)("crafts the evolving family %s introduced from the legacy catalog", (itemId) => {
    const state = {
      ...forgeState(),
      buildings: { ...forgeState().buildings, forge: 7 },
      itemBlueprints: [{ itemId, unlocked: true }],
    };
    const started = applyForgeCommand(state, { type: "forge.start", recipeId: itemId, commandId: itemId }, rngAt(0));
    expect(started.state.pendingForge).toMatchObject({ itemId, offeredRarity: "common", powerModelId: "level-bands-v1" });
    const finalized = applyForgeCommand(started.state, {
      type: "forge.finalize",
      previewId: `preview-${itemId}`,
      acceptUpgrade: false,
    });
    expect(finalized.state).toMatchObject({
      storedItems: [{ itemId, rarity: "common", powerModelId: "level-bands-v1" }],
      pendingForge: null,
    });
  });

  it("charges and applies an uncommon upgrade", () => {
    const started = applyForgeCommand(forgeState([
      { materialId: "metal_scrap", rarity: "common", count: 24 },
      { materialId: "refined_metal", rarity: "uncommon", count: 4 },
    ]), { type: "forge.start", recipeId: "progression_dagger", commandId: "uncommon" }, rngAt(0.8));
    const finalized = applyForgeCommand(started.state, {
      type: "forge.finalize",
      previewId: "preview-uncommon",
      acceptUpgrade: true,
      chosenModifierStat: "criticalChance",
    });
    expect(finalized.state).toMatchObject({
      pendingForge: null,
      forgeMaterials: [],
      storedItems: [{
        instanceId: "item:forge:preview-uncommon",
        itemId: "progression_dagger", itemLevel: 1, powerModelId: "level-bands-v1",
        rarity: "uncommon",
      }],
    });
    expect((finalized.state.storedItems as Array<{ modifiers: unknown[] }>)[0].modifiers).toEqual(expect.arrayContaining([
      { stat: "criticalChance", type: "flat", value: 2 },
    ]));
  });

  it("charges the complete rare upgrade cost and accepts armor resistances", () => {
    const started = applyForgeCommand(forgeState([
      { materialId: "metal_scrap", rarity: "common", count: 24 },
      { materialId: "refined_metal", rarity: "uncommon", count: 6 },
      { materialId: "enchanted_fragment", rarity: "rare", count: 1 },
    ]), { type: "forge.start", recipeId: "progression_cloth_armor", commandId: "rare" }, rngAt(0.95));
    const finalized = applyForgeCommand(started.state, {
      type: "forge.finalize",
      previewId: "preview-rare",
      acceptUpgrade: true,
      chosenModifierStat: "fireResistance",
    });
    expect(finalized.state).toMatchObject({
      pendingForge: null,
      forgeMaterials: [],
      storedItems: [{
        instanceId: "item:forge:preview-rare",
        itemId: "progression_cloth_armor", itemLevel: 1, powerModelId: "level-bands-v1",
        rarity: "rare",
      }],
    });
    expect((finalized.state.storedItems as Array<{ modifiers: unknown[] }>)[0].modifiers).toEqual(expect.arrayContaining([
      { stat: "fireResistance", type: "flat", value: 8 },
    ]));
  });

  it("cancels only the preview and keeps the consumed base cost", () => {
    const started = applyForgeCommand(forgeState(), { type: "forge.start", recipeId: "progression_sword", commandId: "cancel" }, rngAt(0));
    const cancelled = applyForgeCommand(started.state, { type: "forge.cancel", previewId: "preview-cancel" });
    expect(cancelled.state).toMatchObject({ pendingForge: null, forgeMaterials: [], storedItems: [] });
    expect(cancelled.events).toEqual([{ type: "forge.preview_cancelled", previewId: "preview-cancel" }]);
  });

  it("replays a forge start deterministically from the same canonical state", () => {
    const command = { type: "forge.start", recipeId: "progression_sword", commandId: "replay" } as const;
    const first = applyForgeCommand(forgeState(), command, rngAt(0.99));
    const replay = applyForgeCommand(forgeState(), command, rngAt(0.99));
    expect(replay).toEqual(first);
  });

  it("rejects insufficient upgrade materials without mutating the preview", () => {
    const started = applyForgeCommand(forgeState(), { type: "forge.start", recipeId: "progression_sword", commandId: "poor" }, rngAt(0.8));
    const before = structuredClone(started.state);
    expect(() => applyForgeCommand(started.state, {
      type: "forge.finalize",
      previewId: "preview-poor",
      acceptUpgrade: true,
      chosenModifierStat: "physicalDamage",
    })).toThrow("insufficient forge materials");
    expect(started.state).toEqual(before);
  });

  it("refuses an unavailable upgrade without mutating its source", () => {
    const started = applyForgeCommand(forgeState(), { type: "forge.start", recipeId: "progression_sword", commandId: "no-proc" }, rngAt(0));
    const before = structuredClone(started.state);
    expect(() => applyForgeCommand(started.state, {
      type: "forge.finalize",
      previewId: "preview-no-proc",
      acceptUpgrade: true,
      chosenModifierStat: "physicalDamage",
    })).toThrow("forge upgrade is unavailable");
    expect(started.state).toEqual(before);
  });

  it("enforces blueprints before materials or RNG are consumed", () => {
    const current = { ...forgeState(), itemBlueprints: [] };
    let draws = 0;
    const rng: CanonicalRng = { ...rngAt(0), next: () => { draws += 1; return 0; } };
    const before = structuredClone(current);
    expect(() => applyForgeCommand(current, { type: "forge.start", recipeId: "progression_sword", commandId: "locked" }, rng)).toThrow("forge blueprint is locked");
    expect(current).toEqual(before);
    expect(draws).toBe(0);
  });

  it.each([
    ["common", [{ materialId: "metal_scrap", rarity: "common", count: 2 }]],
    ["uncommon", [{ materialId: "metal_scrap", rarity: "common", count: 4 }, { materialId: "refined_metal", rarity: "uncommon", count: 2 }]],
    ["rare", [{ materialId: "metal_scrap", rarity: "common", count: 3 }, { materialId: "refined_metal", rarity: "uncommon", count: 4 }, { materialId: "enchanted_fragment", rarity: "rare", count: 2 }]],
    ["epic", [{ materialId: "refined_metal", rarity: "uncommon", count: 4 }, { materialId: "enchanted_fragment", rarity: "rare", count: 4 }, { materialId: "arcane_core", rarity: "epic", count: 2 }]],
    ["legendary", [{ materialId: "enchanted_fragment", rarity: "rare", count: 4 }, { materialId: "arcane_core", rarity: "epic", count: 2 }, { materialId: "legendary_essence", rarity: "legendary", count: 1 }]],
  ] as Array<[ForgeRarity, Array<Record<string, unknown>>]>)("recycles one exact %s instance", (rarity, rewards) => {
    const state = {
      ...forgeState([]),
      storedItems: [{
        instanceId: `item-${rarity}`,
        itemId: "starter_sword",
        itemLevel: 1,
        powerModelId: "legacy-fixed-v1" as const,
        rarity,
      }],
    };
    const recycled = applyForgeCommand(state, { type: "inventory.recycle", instanceId: `item-${rarity}` });
    expect(recycled.state.storedItems).toEqual([]);
    expect(recycled.state.forgeMaterials).toEqual(rewards);
  });

  describe("several items at once (CDI-164)", () => {
    const item = (instanceId: string, rest = {}) => ({ instanceId, itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1" as const, rarity: "common" as const, ...rest });
    const chest = () => ({ ...forgeState([]), storedItems: [item("a"), item("b", { rarity: "uncommon" }), item("c", { locked: true })] });

    it("recycles them in one order with one summary", () => {
      const { state, events } = applyForgeCommand(chest(), { type: "inventory.recycle_many", instanceIds: ["a", "b"] });
      const rewards = [{ materialId: "metal_scrap", rarity: "common", count: 6 }, { materialId: "refined_metal", rarity: "uncommon", count: 2 }];
      expect(state.storedItems.map((entry) => entry.instanceId)).toEqual(["c"]);
      expect(state.forgeMaterials).toEqual(rewards);
      expect(events).toEqual([{ type: "inventory.recycled_many", instanceIds: ["a", "b"], count: 2, rewards }]);
      const again = applyForgeCommand(chest(), { type: "inventory.recycle", instanceId: "a" });
      expect(again.state.forgeMaterials).toEqual([{ materialId: "metal_scrap", rarity: "common", count: 2 }]);
    });

    it("cancels the whole order for one protected or missing item", () => {
      for (const id of ["c", "gone"]) {
        const before = chest();
        expect(() => applyForgeCommand(before, { type: "inventory.recycle_many", instanceIds: ["a", id] })).toThrow();
        expect(before).toEqual(chest());
      }
      expect(() => applyForgeCommand(chest(), { type: "inventory.recycle", instanceId: "c" })).toThrow("protected");
    });

    it("protects and releases items without touching the others", () => {
      const locked = applyForgeCommand(chest(), { type: "inventory.lock", instanceIds: ["a"], locked: true }).state;
      expect(locked.storedItems).toEqual([item("a", { locked: true }), item("b", { rarity: "uncommon" }), item("c", { locked: true })]);
      const free = applyForgeCommand(locked, { type: "inventory.lock", instanceIds: ["a", "c"], locked: false }).state;
      expect(free.storedItems).toEqual([item("a"), item("b", { rarity: "uncommon" }), item("c")]);
      expect(() => applyForgeCommand(chest(), { type: "inventory.lock", instanceIds: ["gone"], locked: true })).toThrow();
    });
  });

  it("recycles only the selected item instance", () => {
    const physical: CanonicalStatModifier[] = [{ stat: "physicalDamage", type: "flat", value: 2 }];
    const critical: CanonicalStatModifier[] = [{ stat: "criticalChance", type: "flat", value: 1 }];
    const state: CanonicalGameState = {
      ...forgeState([]),
      storedItems: [
        { instanceId: "item-physical", itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "uncommon", modifiers: physical },
        { instanceId: "item-critical", itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "uncommon", modifiers: critical },
      ],
    };
    const recycled = applyForgeCommand(state, {
      type: "inventory.recycle",
      instanceId: "item-physical",
    });
    expect(recycled.state.storedItems).toEqual([
      { instanceId: "item-critical", itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "uncommon", modifiers: critical },
    ]);
    expect(recycled.state.forgeMaterials).toEqual([
      { materialId: "metal_scrap", rarity: "common", count: 4 },
      { materialId: "refined_metal", rarity: "uncommon", count: 2 },
    ]);
    expect(recycled.events).toEqual([{
      type: "inventory.recycled",
      instanceId: "item-physical",
      itemId: "starter_sword",
      itemName: "Épée de départ",
      itemLevel: 1,
      rarity: "uncommon",
      rewards: [
        { materialId: "metal_scrap", rarity: "common", count: 4 },
        { materialId: "refined_metal", rarity: "uncommon", count: 2 },
      ],
    }]);
    expect(state.storedItems).toHaveLength(2);
  });
});
