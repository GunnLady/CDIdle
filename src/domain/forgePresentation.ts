import { ITEM_LIBRARY } from "../../shared/data/game-data";
import type { ItemBlueprint, ItemInfo, Rarity, StoredForgeMaterialStack } from "../../shared/contracts/game";
import {
  FORGE_MATERIALS,
} from "../utils/gameCalculations";
import {
  getForgeBaseRarity,
  getForgeCraftCost,
  getForgeUpgradeCost,
} from "../../shared/domain/forge-economy";
import { FORGE_PROGRESSION_LEVELS, getForgeLevelForItemLevel } from "../../shared/data/forge-progression";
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
  /** False when this forge is too low for a fixed-level item. */
  craftable: boolean;
  itemLevel: number;
  /** What the item gives at its level, before any better quality. */
  facts: ForgeFactView[];
}

export interface ForgeFactView {
  label: string;
  value: string;
}

/** A hero the item can be made for. */
export interface ForgeHeroView {
  id: string;
  name: string;
  level: number;
}

/** The party comes first, so the first one is a good default. */
export function createForgeHeroes(heroes: ReadonlyArray<ForgeHeroView & { isActive: boolean }>): ForgeHeroView[] {
  return [...heroes]
    .sort((left, right) => Number(right.isActive) - Number(left.isActive))
    .map(({ id, name, level }) => ({ id, name, level }));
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
  heroes: ForgeHeroView[];
  selectedHeroId?: string;
  /** Set when the forge holds the item below the hero's level. */
  forgeLimitLabel?: string;
  recipes: ForgeRecipeView[];
  selectedRecipe: ForgeRecipeView | null;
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
function toRecipeView(item: ItemInfo, unlockedIds: Set<string>, forgeLevel: number, craftLevel: number): ForgeRecipeView {
  const fixedLevel = item.powerModelId === 'legacy-fixed-v1';
  const itemLevel = fixedLevel
    ? item.requiredLevel
    : Math.max(item.levelRange.min, Math.min(item.levelRange.max, craftLevel));
  const baseRarity = fixedLevel ? item.minimumRarity : getForgeBaseRarity(item.minimumRarity, itemLevel);
  const result = applyItemRarityScaling(applyItemLevelScaling(item, itemLevel), baseRarity, true);
  const weaponFacts: ForgeFactView[] = item.itemType === "weapon"
    ? [
        ...(result.itemType === 'weapon' && result.damageRange
          ? [{ label: 'Dégâts', value: `${result.damageRange.min}–${result.damageRange.max}` }] : []),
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
    rarityLabel: rarityLabels[baseRarity],
    unlocked: unlockedIds.has(item.id),
    powerModelId: item.powerModelId,
    craftable: !fixedLevel || forgeLevel >= getForgeLevelForItemLevel(getItemEquipLevel(item, item.requiredLevel)),
    itemLevel,
    facts: [...weaponFacts, ...(result.modifiers ?? []).map((entry) => ({
      label: modifierLabels[entry.stat] ?? entry.stat,
      value: `${entry.value >= 0 ? '+' : ''}${entry.value}${entry.type === 'percent' ? ' %' : ''}`,
    }))],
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
  heroes: ForgeHeroView[];
  selectedHeroId?: string;
  gold: number;
  forgeLevel?: number;
  pending?: ForgePendingViewInput | null;
}): ForgeWorkspaceView {
  const materialCounts = new Map(input.materials.map((stack) => [stack.materialId, stack.count]));
  const count = (id: string) => materialCounts.get(id) ?? 0;
  const materialRarity = (id: string): Rarity => FORGE_MATERIALS.find((material) => material.id === id)?.rarity ?? "common";
  const gold = Math.floor(input.gold);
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
  const hero = input.heroes.find((entry) => entry.id === input.selectedHeroId) ?? input.heroes[0];
  const { maxItemLevel, nextMaxItemLevel } = createForgeProgressionView(forgeLevel);
  const craftLevel = Math.min(maxItemLevel, hero?.level ?? 1);
  const recipes = forgeItems.map((item) => toRecipeView(item, unlockedIds, forgeLevel, craftLevel));
  const selectedRecipe = recipes.find((recipe) => recipe.id === input.selectedRecipeId) ?? recipes.find((recipe) => recipe.unlocked) ?? recipes[0] ?? null;
  const selectedIsSignature = RAT_KING_SIGNATURE_IDS.includes(selectedRecipe?.id as RatKingSignatureId);
  const baseCost = selectedIsSignature
    ? { gold: 0, materials: RAT_KING_SIGNATURE_PARAMETERS.recipeCosts }
    : getForgeCraftCost(selectedRecipe?.itemLevel ?? craftLevel);
  const pendingItem = input.pending ? ITEM_LIBRARY.find((item) => item.id === input.pending?.itemId) : undefined;
  const offeredRarity = input.pending?.offeredRarity ?? pendingItem?.minimumRarity ?? "common";
  const pendingIsSignature = RAT_KING_SIGNATURE_IDS.includes(pendingItem?.id as RatKingSignatureId);
  const pendingBaseRarity: Rarity = !pendingItem ? 'common'
    : pendingIsSignature ? offeredRarity
      : pendingItem.powerModelId === 'level-bands-v1'
        ? getForgeBaseRarity(pendingItem.minimumRarity, input.pending?.itemLevel ?? 1)
        : pendingItem.minimumRarity;
  const upgradeAvailable = Boolean(pendingItem)
    && !pendingIsSignature
    && rarityOrder.indexOf(offeredRarity) > rarityOrder.indexOf(pendingBaseRarity);
  const compatibleModifiers = pendingItem?.itemType === "weapon" ? weaponModifiers : armorModifiers;
  const upgradeCost = getForgeUpgradeCost(
    offeredRarity,
    pendingItem?.powerModelId === 'level-bands-v1' ? input.pending?.itemLevel ?? 1 : 1,
  );
  const upgradeAffordable = upgradeCost.length > 0
    && upgradeCost.every((entry) => count(entry.materialId) >= entry.count);

  const reserve = createForgeMaterialReserveView(input.materials);
  const materialCosts = costViews(baseCost.materials);
  const baseCosts: ForgeCostView[] = [
    ...(baseCost.gold > 0 ? [{
      id: 'gold', name: 'Or', rarity: 'common' as const,
      owned: gold, required: baseCost.gold, missing: Math.max(0, baseCost.gold - gold),
    }] : []),
    ...materialCosts,
  ];
  const neededIds = new Set(materialCosts.map((cost) => cost.id));
  const forgeLimited = hero !== undefined && selectedRecipe?.powerModelId === 'level-bands-v1' && hero.level > maxItemLevel;

  return {
    // Boss components only take room once owned or needed.
    stock: [...reserve.materials, ...reserve.bossComponents.filter((material) => material.count > 0 || neededIds.has(material.id))]
      .map((material) => ({ id: material.id, name: material.name, count: material.count, rarity: materialRarity(material.id), needed: neededIds.has(material.id) })),
    heroes: input.heroes,
    ...(hero ? { selectedHeroId: hero.id } : {}),
    ...(forgeLimited ? {
      forgeLimitLabel: `Cette Forge s’arrête au niveau ${maxItemLevel}.${nextMaxItemLevel ? ` La suivante ira jusqu’au niveau ${nextMaxItemLevel}.` : ''}`,
    } : {}),
    recipes,
    selectedRecipe,
    baseAffordable: baseCosts.every((entry) => entry.missing === 0),
    baseCosts,
    pending: input.pending ? {
      previewId: input.pending.previewId,
      itemId: input.pending.itemId,
      itemName: pendingItem?.name ?? input.pending.itemId,
      itemLevel: pendingItem
        ? getItemEquipLevel(pendingItem, input.pending.itemLevel ?? pendingItem.requiredLevel)
        : input.pending.itemLevel ?? 1,
      rarityLabel: rarityLabels[offeredRarity],
      baseRarityLabel: rarityLabels[pendingBaseRarity],
      baseRarity: pendingBaseRarity,
      offeredRarity,
      upgradeAvailable,
      upgradeAffordable: upgradeAvailable && upgradeAffordable,
      upgradeCosts: costViews(upgradeCost),
      modifierOptions: pendingIsSignature ? [] : compatibleModifiers.map((stat) => ({ stat, label: modifierLabels[stat] ?? stat })),
    } : null,
  };
}
