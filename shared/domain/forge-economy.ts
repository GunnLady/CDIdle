import type { CanonicalForgeMaterialStack } from "../contracts/authoritative.ts";
import type { CanonicalRarity } from "./items/types.ts";

export type ForgeEconomyRarity = CanonicalRarity;
export type ForgeEconomyMaterialStack = CanonicalForgeMaterialStack;

const roundPrice = (value: number): number => {
  const step = value < 100 ? 5 : value < 1_000 ? 10 : value < 10_000 ? 100 : 500;
  return Math.max(5, Math.round(value / step) * step);
};

/**
 * The price climbs with every item level, without steps: gold by 55 % a level.
 * Past level 25 it climbs by 20 % until the hard mode is tuned (CDI-172).
 */
export function getForgeCraftCost(itemLevel: number): { gold: number; materials: ForgeEconomyMaterialStack[] } {
  const level = Math.max(1, Math.min(40, Math.floor(itemLevel)));
  return {
    gold: roundPrice(40 * 1.55 ** (Math.min(level, 25) - 10) * 1.2 ** Math.max(0, level - 25)),
    materials: [
      { materialId: "metal_scrap", rarity: "common", count: 4 * level + 20 },
      { materialId: "refined_metal", rarity: "uncommon", count: Math.max(2, Math.round(level * level / 8)) },
    ],
  };
}

/** A forged item is never common past level 10. */
export function getForgeBaseRarity(minimumRarity: ForgeEconomyRarity, itemLevel: number): ForgeEconomyRarity {
  return minimumRarity === "common" && itemLevel > 10 ? "uncommon" : minimumRarity;
}

export const FORGE_UPGRADE_COSTS: Readonly<Record<Exclude<ForgeEconomyRarity, "common">, readonly ForgeEconomyMaterialStack[]>> = {
  uncommon: [{ materialId: "refined_metal", rarity: "uncommon", count: 2 }],
  rare: [
    { materialId: "refined_metal", rarity: "uncommon", count: 4 },
    { materialId: "enchanted_fragment", rarity: "rare", count: 1 },
  ],
  epic: [
    { materialId: "enchanted_fragment", rarity: "rare", count: 4 },
    { materialId: "arcane_core", rarity: "epic", count: 1 },
  ],
  legendary: [
    { materialId: "arcane_core", rarity: "epic", count: 4 },
    { materialId: "legendary_essence", rarity: "legendary", count: 1 },
  ],
};

export const FORGE_RECYCLE_REWARDS: Readonly<Record<ForgeEconomyRarity, readonly ForgeEconomyMaterialStack[]>> = {
  common: [{ materialId: "metal_scrap", rarity: "common", count: 2 }],
  uncommon: [{ materialId: "metal_scrap", rarity: "common", count: 4 }, { materialId: "refined_metal", rarity: "uncommon", count: 2 }],
  rare: [{ materialId: "metal_scrap", rarity: "common", count: 3 }, { materialId: "refined_metal", rarity: "uncommon", count: 4 }, { materialId: "enchanted_fragment", rarity: "rare", count: 2 }],
  epic: [{ materialId: "refined_metal", rarity: "uncommon", count: 4 }, { materialId: "enchanted_fragment", rarity: "rare", count: 4 }, { materialId: "arcane_core", rarity: "epic", count: 2 }],
  legendary: [{ materialId: "enchanted_fragment", rarity: "rare", count: 4 }, { materialId: "arcane_core", rarity: "epic", count: 2 }, { materialId: "legendary_essence", rarity: "legendary", count: 1 }],
};

/** Keyed by the forge level the item level belongs to, so cheap low items never use the best odds. */
export const FORGE_RARITY_WEIGHTS: Readonly<Record<number, readonly [ForgeEconomyRarity, number][]>> = {
  1: [["common", 62], ["uncommon", 29], ["rare", 8], ["epic", 1], ["legendary", 0]],
  2: [["common", 0], ["uncommon", 84], ["rare", 13], ["epic", 3], ["legendary", 0]],
  3: [["common", 0], ["uncommon", 76], ["rare", 19], ["epic", 5], ["legendary", 0]],
  4: [["common", 0], ["uncommon", 66], ["rare", 26], ["epic", 7], ["legendary", 1]],
  5: [["common", 0], ["uncommon", 52], ["rare", 35], ["epic", 11], ["legendary", 2]],
  6: [["common", 0], ["uncommon", 37], ["rare", 40], ["epic", 19], ["legendary", 4]],
  7: [["common", 0], ["uncommon", 25], ["rare", 40], ["epic", 28], ["legendary", 7]],
};

export function getForgeMaterialMultiplier(itemLevel: number): number {
  const band = Math.floor((Math.max(1, Math.min(40, itemLevel)) - 1) / 5) + 1;
  return band <= 2 ? 1 : band <= 6 ? 2 : 3;
}

export function scaleForgeMaterialsForItemLevel(
  stacks: readonly ForgeEconomyMaterialStack[],
  itemLevel: number,
): ForgeEconomyMaterialStack[] {
  const multiplier = getForgeMaterialMultiplier(itemLevel);
  return stacks.map((entry) => ({ ...entry, count: entry.count * multiplier }));
}

/** What recycling one item gives back. */
export function getForgeRecycleRewards(
  rarity: ForgeEconomyRarity,
  itemLevel: number,
  powerModelId: string,
): readonly ForgeEconomyMaterialStack[] {
  return powerModelId === "level-bands-v1"
    ? scaleForgeMaterialsForItemLevel(FORGE_RECYCLE_REWARDS[rarity], itemLevel)
    : FORGE_RECYCLE_REWARDS[rarity];
}

export function getForgeUpgradeCost(
  rarity: ForgeEconomyRarity,
  itemLevel: number,
): ForgeEconomyMaterialStack[] {
  return rarity === "common"
    ? []
    : scaleForgeMaterialsForItemLevel(FORGE_UPGRADE_COSTS[rarity], itemLevel);
}
