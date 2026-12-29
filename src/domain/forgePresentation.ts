import { ITEM_LIBRARY } from "../../shared/data/game-data";
import type { ItemBlueprint, ItemInfo, Rarity, StoredForgeMaterialStack } from "../../shared/contracts/game";
import {
  FORGE_MATERIALS,
} from "../utils/gameCalculations";
import {
  FORGE_CRAFT_COST,
  getForgeUpgradeCost,
  scaleForgeMaterialsForItemLevel,
} from "../../shared/domain/forge-economy";
import { FORGE_PROGRESSION_LEVELS } from "../../shared/data/forge-progression";
import { RAT_KING_SIGNATURE_IDS, RAT_KING_SIGNATURE_PARAMETERS, type RatKingSignatureId } from "../../shared/domain/items/items_rat_king";
import { createForgeMaterialReserveView } from "./forgeMaterialPresentation";
import { getItemTypeLabel } from "./itemTypePresentation";
import { applyItemLevelScaling, getItemEquipLevel, applyItemRarityScaling } from "../../shared/domain/items/scaling";
import {
  formatWeaponAttackSpeed,
  getWeaponAttackProfileLabel,
  getWeaponScalingLabel,
} from "./weaponPresentation";

export interface ForgePendingViewInput {
  previewId: string;
  itemId: string;
  itemLevel?: number;
  offeredRarity: Rarity;
}

export interface ForgeRecipeView {
  id: string;
  category: ItemInfo['itemType'];
  categoryLabel: string;
  discoveryLabel: string;
  name: string;
  description: string;
  rarityLabel: string;
  unlocked: boolean;
  powerModelId: 'legacy-fixed-v1' | 'level-bands-v1';
  availableLevelBands: number[];
  /** What the item gives at both ends of the chosen level band. */
  facts: ForgeFactView[];
}

export interface ForgeFactView {
  label: string;
  value: string;
}

export interface ForgeModifierOptionView {
  stat: string;
  label: string;
}

export interface ForgePendingView {
  previewId: string;
  itemId: string;
  itemName: string;
  itemLevel: number;
  rarityLabel: string;
  baseRarityLabel: string;
  baseRarity: Rarity;
  offeredRarity: Rarity;
  upgradeAvailable: boolean;
  upgradeAffordable: boolean;
  upgradeCosts: ForgeCostView[];
  modifierOptions: ForgeModifierOptionView[];
}

export interface ForgeCostView {
  id: string;
  name: string;
  rarity: Rarity;
  owned: number;
  required: number;
  missing: number;
}

export type ForgeCategory = 'all' | ItemInfo['itemType'];
export const FORGE_CATEGORIES: Array<{ id: ForgeCategory; label: string }> = [
  { id: 'all', label: 'Tout' }, { id: 'weapon', label: 'Armes' },
  { id: 'offhand', label: 'Mains gauches' }, { id: 'armor', label: 'Armures' },
  { id: 'accessory', label: 'Accessoires' },
];

export function filterForgeRecipes(recipes: ForgeRecipeView[], query: string, category: ForgeCategory, knownOnly: boolean): ForgeRecipeView[] {
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');
  const search = normalize(query.trim());
  return recipes.filter((recipe) => (!knownOnly || recipe.unlocked)
    && (category === 'all' || recipe.category === category)
    && normalize(recipe.name).includes(search));
}

export interface ForgeProgressionView {
  maxItemLevel: number;
  /** Absent once the Forge is at its last level. */
  nextMaxItemLevel?: number;
}

/** A material owned, and whether the chosen plan uses it. */
export interface ForgeStockView {
  id: string;
  name: string;
  count: number;
  rarity: Rarity;
  needed: boolean;
}

export interface ForgeWorkspaceView {
  stock: ForgeStockView[];
  /** Levels the next Forge would open for the chosen plan. */
  nextLevelRangeLabel?: string;
  recipes: ForgeRecipeView[];
  selectedRecipe: ForgeRecipeView | null;
  selectedLevelBandMin: number;
  baseAffordable: boolean;
  baseCosts: ForgeCostView[];
  pending: ForgePendingView | null;
}

const armorModifiers = [
  "maxHp", "maxMana", "physicalDefense", "magicDefense", "dodgeChance",
  "fireResistance", "iceResistance", "waterResistance", "earthResistance", "windResistance",
  "lightningResistance", "holyResistance", "darkResistance", "natureResistance", "arcaneResistance",
  "poisonResistance", "bloodResistance", "soundResistance", "radiantResistance",
];

const weaponModifiers = ["physicalDamage", "magicDamage", "criticalChance", "speed"];

export const modifierLabels: Record<string, string> = {
  physicalDamage: 'Dégâts physiques', magicDamage: 'Dégâts magiques',
  criticalChance: 'Chances de critique', speed: 'Vitesse', maxHp: 'PV max', maxMana: 'Mana max',
  physicalDefense: 'Défense physique', magicDefense: 'Défense magique', dodgeChance: 'Chances d’esquive',
  fireResistance: 'Résistance Feu', iceResistance: 'Résistance Glace', waterResistance: 'Résistance Eau',
  earthResistance: 'Résistance Terre', windResistance: 'Résistance Vent', lightningResistance: 'Résistance Foudre',
  holyResistance: 'Résistance Sacré', darkResistance: 'Résistance Ombre', natureResistance: 'Résistance Nature',
  arcaneResistance: 'Résistance Arcanes', poisonResistance: 'Résistance Poison', bloodResistance: 'Résistance Sang',
  soundResistance: 'Résistance Son', radiantResistance: 'Résistance Radiant',
};

const rarityLabels = {
  common: "Commune",
  uncommon: "Inhabituelle",
  rare: "Rare",
  epic: "Épique",
  legendary: "Légendaire",
} as const;

const rarityOrder: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];
function toRecipeView(item: ItemInfo, unlockedIds: Set<string>, forgeLevel: number, selectedBand?: number): ForgeRecipeView {
  const availableLevelBands = item.powerModelId === 'legacy-fixed-v1'
    ? [Math.floor((getItemEquipLevel(item, item.requiredLevel) - 1) / 5) * 5 + 1]
    : [1, 6, 11, 16, 21, 26, 31, 36].filter((start) => (
        start <= forgeLevel * 5 && start <= item.levelRange.max && start + 4 >= item.levelRange.min
      ));
  const band = availableLevelBands.includes(selectedBand ?? -1) ? selectedBand! : availableLevelBands.at(-1);
  const lowLevel = item.powerModelId === 'legacy-fixed-v1' ? item.requiredLevel : Math.max(item.levelRange.min, band ?? item.levelRange.min);
  const highLevel = item.powerModelId === 'legacy-fixed-v1' ? lowLevel : Math.min(item.levelRange.max, lowLevel + 4);
  const low = applyItemRarityScaling(applyItemLevelScaling(item, lowLevel), item.minimumRarity, true);
  const high = applyItemRarityScaling(applyItemLevelScaling(item, highLevel), item.minimumRarity, true);
  const weaponFacts: ForgeFactView[] = item.itemType === "weapon"
    ? [
        ...(low.itemType === 'weapon' && low.damageRange && high.itemType === 'weapon' && high.damageRange
          ? [{ label: `Dégâts niv. ${lowLevel}`, value: `${low.damageRange.min}–${low.damageRange.max}` }, ...(highLevel !== lowLevel ? [{ label: `Dégâts niv. ${highLevel}`, value: `${high.damageRange.min}–${high.damageRange.max}` }] : [])] : []),
        { label: "Caractéristique", value: getWeaponScalingLabel(item) },
        { label: "Profil d’attaque", value: getWeaponAttackProfileLabel(item) },
        { label: "Vitesse d’attaque", value: formatWeaponAttackSpeed(item.attackSpeed ?? 1) },
      ]
    : [];
  return {
    id: item.id,
    category: item.itemType,
    categoryLabel: getItemTypeLabel(item),
    discoveryLabel: item.blueprintDiscovery.kind === 'random-drop'
      ? `Plan à découvrir · ${item.blueprintDiscovery.sources.map((source) => source === 'boss' ? 'boss' : 'coffres').join(' / ')} · étages ${item.blueprintDiscovery.floorMin}–${item.blueprintDiscovery.floorMax}`
      : 'Plan de départ',
    name: item.name,
    description: item.description,
    rarityLabel: rarityLabels[item.minimumRarity],
    unlocked: unlockedIds.has(item.id),
    powerModelId: item.powerModelId,
    availableLevelBands,
    facts: [...weaponFacts, ...(low.modifiers ?? []).map((entry, index) => {
      const end = high.modifiers?.[index]?.value ?? entry.value;
      const label = modifierLabels[entry.stat] ?? entry.stat;
      const value = (n: number) => `${n >= 0 ? '+' : ''}${n}${entry.type === 'percent' ? ' %' : ''}`;
      return { label, value: `${value(entry.value)}${end !== entry.value ? ` → ${value(end)}` : ''}` };
    })],
  };
}

/** Highest item level a Forge level can craft, and what the next one would bring. */
export function createForgeProgressionView(forgeLevel: number): ForgeProgressionView {
  const opened = FORGE_PROGRESSION_LEVELS[Math.min(Math.max(1, forgeLevel), FORGE_PROGRESSION_LEVELS.length) - 1]!;
  const next = FORGE_PROGRESSION_LEVELS[Math.max(1, forgeLevel)];
  return {
    maxItemLevel: opened.itemLevelRange.max,
    ...(next ? { nextMaxItemLevel: next.itemLevelRange.max } : {}),
  };
}

export function createForgeWorkspaceView(input: {
  materials: StoredForgeMaterialStack[];
  blueprints: ItemBlueprint[];
  selectedRecipeId: string;
  selectedLevelBandMin?: number;
  forgeLevel?: number;
  pending?: ForgePendingViewInput | null;
}): ForgeWorkspaceView {
  const materialCounts = new Map(input.materials.map((stack) => [stack.materialId, stack.count]));
  const count = (id: string) => materialCounts.get(id) ?? 0;
  const materialRarity = (id: string): Rarity => FORGE_MATERIALS.find((material) => material.id === id)?.rarity ?? "common";
  const costViews = (cost: readonly { materialId: string; count: number }[]): ForgeCostView[] => cost.map((entry) => ({
    id: entry.materialId,
    name: FORGE_MATERIALS.find((material) => material.id === entry.materialId)?.name ?? entry.materialId,
    rarity: materialRarity(entry.materialId),
    owned: count(entry.materialId), required: entry.count,
    missing: Math.max(0, entry.count - count(entry.materialId)),
  }));
  const unlockedIds = new Set(input.blueprints.filter((entry) => entry.unlocked).map((entry) => entry.itemId));
  const forgeItems = ITEM_LIBRARY.filter((item) => (
    item.catalogStatus === "active"
    && item.blueprintAvailable
    && item.provenances.includes("forge")
    && item.blueprintDiscovery.kind !== "none"
  ));
  const forgeLevel = Math.max(1, input.forgeLevel ?? 1);
  const nextProgression = FORGE_PROGRESSION_LEVELS[forgeLevel];
  const recipes = forgeItems.map((item) => toRecipeView(item, unlockedIds, forgeLevel, input.selectedLevelBandMin));
  const selectedRecipe = recipes.find((recipe) => recipe.id === input.selectedRecipeId) ?? recipes.find((recipe) => recipe.unlocked) ?? recipes[0] ?? null;
  const selectedLevelBandMin = selectedRecipe?.availableLevelBands.includes(input.selectedLevelBandMin ?? -1)
    ? input.selectedLevelBandMin!
    : selectedRecipe?.availableLevelBands.at(-1) ?? 1;
  const selectedIsSignature = RAT_KING_SIGNATURE_IDS.includes(selectedRecipe?.id as RatKingSignatureId);
  const baseCost = selectedIsSignature
    ? [...RAT_KING_SIGNATURE_PARAMETERS.recipeCosts]
    : selectedRecipe?.powerModelId === 'level-bands-v1'
      ? scaleForgeMaterialsForItemLevel(FORGE_CRAFT_COST, selectedLevelBandMin)
      : [...FORGE_CRAFT_COST];
  const pendingItem = input.pending ? ITEM_LIBRARY.find((item) => item.id === input.pending?.itemId) : undefined;
  const offeredRarity = input.pending?.offeredRarity ?? pendingItem?.minimumRarity ?? "common";
  const pendingIsSignature = RAT_KING_SIGNATURE_IDS.includes(pendingItem?.id as RatKingSignatureId);
  const upgradeAvailable = Boolean(pendingItem)
    && !pendingIsSignature
    && rarityOrder.indexOf(offeredRarity) > rarityOrder.indexOf(pendingItem.minimumRarity);
  const compatibleModifiers = pendingItem?.itemType === "weapon" ? weaponModifiers : armorModifiers;
  const upgradeCost = getForgeUpgradeCost(
    offeredRarity,
    pendingItem?.powerModelId === 'level-bands-v1' ? input.pending?.itemLevel ?? 1 : 1,
  );
  const upgradeAffordable = upgradeCost.length > 0
    && upgradeCost.every((entry) => count(entry.materialId) >= entry.count);

  const reserve = createForgeMaterialReserveView(input.materials);
  const baseCosts = costViews(baseCost);
  const neededIds = new Set(baseCosts.map((cost) => cost.id));
  const selectedItem = forgeItems.find((item) => item.id === selectedRecipe?.id);
  const nextLevelRange = selectedItem?.powerModelId === 'level-bands-v1' && nextProgression && nextProgression.itemLevelRange.min <= selectedItem.levelRange.max
    ? nextProgression.itemLevelRange : undefined;

  return {
    // Boss components only take room once owned or needed.
    stock: [...reserve.materials, ...reserve.bossComponents.filter((material) => material.count > 0 || neededIds.has(material.id))]
      .map((material) => ({ id: material.id, name: material.name, count: material.count, rarity: materialRarity(material.id), needed: neededIds.has(material.id) })),
    ...(nextLevelRange ? { nextLevelRangeLabel: `${nextLevelRange.min} à ${nextLevelRange.max}` } : {}),
    recipes,
    selectedRecipe,
    selectedLevelBandMin,
    baseAffordable: baseCost.every((entry) => count(entry.materialId) >= entry.count),
    baseCosts,
    pending: input.pending ? {
      previewId: input.pending.previewId,
      itemId: input.pending.itemId,
      itemName: pendingItem?.name ?? input.pending.itemId,
      itemLevel: pendingItem
        ? getItemEquipLevel(pendingItem, input.pending.itemLevel ?? pendingItem.requiredLevel)
        : input.pending.itemLevel ?? 1,
      rarityLabel: rarityLabels[offeredRarity],
      baseRarityLabel: rarityLabels[pendingIsSignature ? offeredRarity : pendingItem?.minimumRarity ?? 'common'],
      baseRarity: pendingIsSignature ? offeredRarity : pendingItem?.minimumRarity ?? 'common',
      offeredRarity,
      upgradeAvailable,
      upgradeAffordable: upgradeAvailable && upgradeAffordable,
      upgradeCosts: costViews(upgradeCost),
      modifierOptions: pendingIsSignature ? [] : compatibleModifiers.map((stat) => ({ stat, label: modifierLabels[stat] ?? stat })),
    } : null,
  };
}
