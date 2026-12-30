import { describe, expect, it } from "vitest";
import { createForgeHeroes, createForgeProgressionView, createForgeWorkspaceView as createView, filterForgeRecipes } from "../../src/domain/forgePresentation";
import { ITEM_LIBRARY } from '../../shared/data/game-data';
import { FORGE_PROGRESSION_LEVELS } from '../../shared/data/forge-progression';
import { getForgeBaseRarity, getForgeCraftCost } from '../../shared/domain/forge-economy';
import { applyItemLevelScaling, applyItemRarityScaling } from '../../shared/domain/items/scaling';

const heroes = [{ id: "ariane", name: "Ariane", level: 1 }, { id: "borin", name: "Borin", level: 18 }];

const createForgeWorkspaceView = (input: Partial<Parameters<typeof createView>[0]> & Pick<Parameters<typeof createView>[0], "materials" | "blueprints" | "selectedRecipeId">) => (
  createView({ heroes, gold: 100_000, ...input })
);

const materials = [
  { materialId: "metal_scrap", rarity: "common" as const, count: 24 },
  { materialId: "refined_metal", rarity: "uncommon" as const, count: 4 },
  { materialId: "enchanted_fragment", rarity: "rare" as const, count: 1 },
];

describe("createForgeWorkspaceView", () => {
  it('filters names ignoring accents and case without changing the catalog', () => {
    const view = createForgeWorkspaceView({ materials, blueprints: [{ itemId: 'progression_sword', unlocked: true }], selectedRecipeId: 'progression_sword' });
    expect(filterForgeRecipes(view.recipes, ' EPEE ', 'weapon', true).map((recipe) => recipe.id)).toContain('progression_sword');
    expect(filterForgeRecipes(view.recipes, '', 'armor', false)).toHaveLength(6);
    expect(filterForgeRecipes(view.recipes, '', 'accessory', false)).toHaveLength(7);
    expect(view.recipes).toHaveLength(51);
  });

  it("shows every recipe at the level and base quality it will really have", () => {
    for (const { itemLevelRange, level: forgeLevel } of FORGE_PROGRESSION_LEVELS) {
      for (const level of [itemLevelRange.min, itemLevelRange.max]) {
        const view = createForgeWorkspaceView({ materials: [], blueprints: [], selectedRecipeId: "progression_sword", heroes: [{ id: "one", name: "Un", level }], forgeLevel });
        for (const recipe of view.recipes) {
          const base = ITEM_LIBRARY.find((item) => item.id === recipe.id)!;
          if (base.powerModelId === "legacy-fixed-v1") {
            expect(recipe.craftable).toBe(forgeLevel >= 4);
            expect(recipe.facts.length).toBeGreaterThanOrEqual(base.modifiers?.length ?? 0);
            continue;
          }
          const rarity = getForgeBaseRarity(base.minimumRarity, level);
          const item = applyItemRarityScaling(applyItemLevelScaling(base, level), rarity, true);
          expect(recipe).toMatchObject({ craftable: true, itemLevel: level });
          if (item.itemType === "weapon" && item.damageRange) expect(recipe.facts).toContainEqual({ label: "Dégâts", value: `${item.damageRange.min}–${item.damageRange.max}` });
          expect(recipe.facts).toHaveLength((base.itemType === "weapon" ? 4 : 0) + (item.modifiers?.length ?? 0));
        }
      }
    }
  });

  it("follows the chosen hero up to the limit of the forge", () => {
    const create = (selectedHeroId: string | undefined, forgeLevel: number) => createForgeWorkspaceView({ materials, blueprints: [], selectedRecipeId: "progression_sword", selectedHeroId, forgeLevel });
    expect(create(undefined, 2)).toMatchObject({ selectedHeroId: "ariane", selectedRecipe: { itemLevel: 1 } });
    expect(create("gone", 2).selectedHeroId).toBe("ariane");
    expect(create(undefined, 2).forgeLimitLabel).toBeUndefined();
    expect(create("borin", 2)).toMatchObject({ selectedRecipe: { itemLevel: 15 }, forgeLimitLabel: "Cette Forge s’arrête au niveau 15. La suivante ira jusqu’au niveau 20." });
    expect(create("borin", 3)).toMatchObject({ selectedRecipe: { itemLevel: 18, rarityLabel: "Inhabituelle" } });
    expect(create("borin", 3).forgeLimitLabel).toBeUndefined();
  });

  it("asks for gold with the materials and shows exact shortages", () => {
    const cost = getForgeCraftCost(15);
    const view = createForgeWorkspaceView({ materials, blueprints: [], selectedRecipeId: "progression_sword", selectedHeroId: "borin", gold: 100.9, forgeLevel: 2 });
    expect(view.baseCosts[0]).toMatchObject({ id: "gold", name: "Or", owned: 100, required: cost.gold, missing: cost.gold - 100 });
    expect(view.baseCosts[1]).toMatchObject({ id: "metal_scrap", owned: 24, required: 80, missing: 56 });
    const rich = { materials: cost.materials.map((entry) => ({ ...entry })), blueprints: [], selectedRecipeId: "progression_sword", selectedHeroId: "borin", forgeLevel: 2 };
    expect(createForgeWorkspaceView({ ...rich, gold: cost.gold }).baseAffordable).toBe(true);
    expect(createForgeWorkspaceView({ ...rich, gold: cost.gold - 1 }).baseAffordable).toBe(false);
  });

  it("lists the party before the reserve", () => {
    expect(createForgeHeroes([
      { id: "reserve", name: "Réserve", level: 9, isActive: false }, { id: "party", name: "Équipe", level: 3, isActive: true },
    ])).toEqual([{ id: "party", name: "Équipe", level: 3 }, { id: "reserve", name: "Réserve", level: 9 }]);
  });

  it('separates offered and base rarity and scales the upgrade cost', () => {
    const view = createForgeWorkspaceView({ materials: [], blueprints: [], selectedRecipeId: 'progression_sword', pending: { previewId: 'rare', itemId: 'progression_sword', itemLevel: 36, offeredRarity: 'rare' } });
    expect(view.pending).toMatchObject({ baseRarityLabel: 'Inhabituelle', rarityLabel: 'Rare', upgradeAvailable: true, upgradeAffordable: false });
    expect(view.pending?.upgradeCosts[0]).toMatchObject({ id: 'refined_metal', required: 12, missing: 12 });
    expect(view.pending?.modifierOptions[0].label).toBe('Dégâts physiques');
  });

  it("prepares recipes, weapon details and base affordability without UI state", () => {
    const view = createForgeWorkspaceView({
      materials,
      blueprints: [{ itemId: "progression_sword", unlocked: true }],
      selectedRecipeId: "progression_sword",
    });

    expect(view.baseAffordable).toBe(true);
    expect(view.recipes).toHaveLength(51);
    expect(view.selectedRecipe).toMatchObject({ id: "progression_sword", unlocked: true, rarityLabel: "Commune" });
    expect(createForgeProgressionView(1)).toEqual({ maxItemLevel: 10, nextMaxItemLevel: 15 });
    expect(createForgeProgressionView(7)).toEqual({ maxItemLevel: 40 });
    expect(view.selectedRecipe?.facts).toContainEqual({ label: "Caractéristique", value: "Force" });
    expect(view.recipes.filter((recipe) => /^(Main gauche|Armure|Accessoire|Une main|Deux mains|Paire)$/.test(recipe.categoryLabel))).toEqual([]);
    const typeOf = (id: string) => view.recipes.find((recipe) => recipe.id === id)?.categoryLabel;
    expect(["sword", "greatsword", "lute", "rifle", "knuckles", "dual_daggers", "buckler", "leather_armor", "cloth_armor", "ring"].map((id) => typeOf(`progression_${id}`))).toEqual([
      "Épée · Une main", "Épée à deux mains", "Instrument · Deux mains", "Fusil · Deux mains", "Arme de pugilat · Paire", "Dagues jumelles",
      "Rondache · Main gauche", "Armure légère", "Tenue en tissu · Armure", "Anneau · Accessoire",
    ]);
    expect(view.recipes.filter((recipe) => recipe.category !== "weapon").every((recipe) => !/Une main|Deux mains|Paire/.test(recipe.categoryLabel))).toBe(true);
    expect(view.stock.find((material) => material.id === "metal_scrap")).toMatchObject({ count: 24, rarity: "common", needed: true });
    expect(view.stock.find((material) => material.id === "enchanted_fragment")).toMatchObject({ rarity: "rare", needed: false });
    expect(view.stock.some((material) => material.id === "rat_king_mark")).toBe(false);
  });

  it("exposes legacy-derived families without publishing fixed legacy recipes", () => {
    const view = createForgeWorkspaceView({
      materials,
      blueprints: [{ itemId: "progression_spellbook", unlocked: true }],
      selectedRecipeId: "progression_spellbook",
    });

    expect(view.selectedRecipe).toMatchObject({
      id: "progression_spellbook",
      unlocked: true,
      powerModelId: "level-bands-v1",
    });
    expect(view.recipes.some((recipe) => recipe.id === "eclipse_heart_spellbook")).toBe(false);
  });

  it("derives rare upgrade affordability and armor modifier compatibility", () => {
    const view = createForgeWorkspaceView({
      materials,
      blueprints: [{ itemId: "progression_cloth_armor", unlocked: true }],
      selectedRecipeId: "progression_cloth_armor",
      pending: { previewId: "preview", itemId: "progression_cloth_armor", offeredRarity: "rare" },
    });

    expect(view.pending?.upgradeAffordable).toBe(true);
    expect(view.pending?.modifierOptions.map((option) => option.stat)).toContain("fireResistance");
    expect(view.pending?.modifierOptions.map((option) => option.stat)).not.toContain("physicalDamage");
  });

  it("keeps locked recipes visible but unavailable", () => {
    const view = createForgeWorkspaceView({ materials: [], blueprints: [], selectedRecipeId: "progression_sword" });

    expect(view.baseAffordable).toBe(false);
    expect(view.selectedRecipe).toMatchObject({ id: "progression_sword", unlocked: false });
  });

  it("presents a Rat King signature as a fixed final result with its dedicated cost", () => {
    const view = createForgeWorkspaceView({
      materials: [
        { materialId: "rat_king_mark", rarity: "epic", count: 6 },
        { materialId: "metal_scrap", rarity: "common", count: 18 },
        { materialId: "refined_metal", rarity: "uncommon", count: 3 },
      ],
      blueprints: [{ itemId: "rat_king_fang", unlocked: true }],
      selectedRecipeId: "rat_king_fang",
      forgeLevel: 7,
      pending: { previewId: "signature", itemId: "rat_king_fang", itemLevel: 35, offeredRarity: "legendary" },
    });
    expect(view.stock).toContainEqual({ id: "rat_king_mark", name: "Marque du Roi", count: 6, rarity: "epic", needed: true });
    expect(view.baseCosts).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "rat_king_mark", name: "Marque du Roi", required: 6, missing: 0 }),
    ]));
    expect(view.pending).toMatchObject({
      itemLevel: 25,
      baseRarityLabel: "Légendaire",
      rarityLabel: "Légendaire",
      upgradeAvailable: false,
      modifierOptions: [],
    });
  });
});
