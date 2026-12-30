import type { Resources } from "../contracts/game.ts";

export type ForgeProgressionLevel = {
  level: number;
  itemLevelRange: { min: number; max: number };
  requiredFloor: number;
  upgradeCost: Resources;
};

/** Each level opens a little before chests give the same items, so a lost boss can be answered at the forge (CDI-177). */
export const FORGE_PROGRESSION_LEVELS = [
  { level: 1, itemLevelRange: { min: 1, max: 10 }, requiredFloor: 6, upgradeCost: { gold: 300, food: 80, wood: 200, stone: 150, ore: 100 } },
  { level: 2, itemLevelRange: { min: 11, max: 15 }, requiredFloor: 10, upgradeCost: { gold: 600, food: 150, wood: 450, stone: 300, ore: 250 } },
  { level: 3, itemLevelRange: { min: 16, max: 20 }, requiredFloor: 18, upgradeCost: { gold: 1_540, food: 385, wood: 1_155, stone: 770, ore: 645 } },
  { level: 4, itemLevelRange: { min: 21, max: 25 }, requiredFloor: 35, upgradeCost: { gold: 2_460, food: 615, wood: 1_845, stone: 1_230, ore: 1_025 } },
  { level: 5, itemLevelRange: { min: 26, max: 30 }, requiredFloor: 51, upgradeCost: { gold: 3_935, food: 985, wood: 2_950, stone: 1_970, ore: 1_640 } },
  { level: 6, itemLevelRange: { min: 31, max: 35 }, requiredFloor: 61, upgradeCost: { gold: 6_295, food: 1_575, wood: 4_720, stone: 3_150, ore: 2_625 } },
  { level: 7, itemLevelRange: { min: 36, max: 40 }, requiredFloor: 76, upgradeCost: { gold: 10_070, food: 2_520, wood: 7_550, stone: 5_035, ore: 4_195 } },
] as const satisfies readonly ForgeProgressionLevel[];

export const MAX_FORGE_LEVEL = FORGE_PROGRESSION_LEVELS.length;

export function getForgeLevelForItemLevel(itemLevel: number): number {
  return Math.max(1, Math.ceil(itemLevel / 5) - 1);
}
