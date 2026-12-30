import type { CanonicalRng } from "./authoritative-rng.ts";
import { resolveAuthoritativeNoviceItemModifiers } from "./novice-stats-authority.ts";
import { ITEM_LIBRARY, getItemById, rarityRank } from "../../../shared/domain/items/items.ts";
import { nameItem } from "../../../shared/domain/items/naming.ts";
import {
  RAT_KING_SIGNATURE_IDS,
  RAT_KING_SIGNATURE_PARAMETERS,
  createRatKingSignatureInstance,
  type RatKingSignatureId,
} from "../../../shared/domain/items/items_rat_king.ts";
import type {
  CanonicalForgeMaterialStack,
  CanonicalGameState,
  CanonicalPendingForge,
  CanonicalStateTransition,
  CanonicalStoredItemInstance,
} from "../../../shared/contracts/authoritative.ts";
import type { CanonicalStatModifier } from "../../../shared/domain/hero-stats.ts";
import {
  scaleModifierByItemLevel,
  scaleModifierByRarity,
} from "../../../shared/domain/items/scaling.ts";
import {
  FORGE_PROGRESSION_LEVELS,
  getForgeLevelForItemLevel,
} from "../../../shared/data/forge-progression.ts";
import {
  FORGE_RARITY_WEIGHTS,
  getForgeBaseRarity,
  getForgeCraftCost,
  getForgeRecycleRewards,
  getForgeUpgradeCost,
} from "../../../shared/domain/forge-economy.ts";
export { FORGE_RARITY_WEIGHTS } from "../../../shared/domain/forge-economy.ts";
export { DEFAULT_NOVICE_ITEM_BLUEPRINTS } from "./forge-blueprints.ts";

export type ForgeRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type ForgeMaterialStack = CanonicalForgeMaterialStack;
type ItemInstance = CanonicalStoredItemInstance;
type Recipe = {
  itemId: string;
  itemType: "weapon" | "offhand" | "armor" | "accessory";
  minimumRarity: ForgeRarity;
  levelRange: { min: number; max: number };
  equipLevel?: number;
  powerModelId: 'legacy-fixed-v1' | 'level-bands-v1';
};

export type ForgeCommand =
  | { type: "forge.start"; recipeId: string; heroId?: string; commandId?: string }
  | { type: "forge.finalize"; previewId: string; acceptUpgrade?: boolean; chosenModifierStat?: string }
  | { type: "forge.cancel"; previewId: string }
  | { type: "inventory.recycle"; instanceId: string }
  | { type: "inventory.recycle_many"; instanceIds: string[] }
  | { type: "inventory.lock"; instanceIds: string[]; locked: boolean };

export class ForgeCommandError extends Error {
  constructor(public readonly code: string, message: string) { super(message); }
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const RARITIES = new Set<ForgeRarity>(["common", "uncommon", "rare", "epic", "legendary"]);
const isRatKingSignature = (itemId: string): itemId is RatKingSignatureId => RAT_KING_SIGNATURE_IDS.includes(itemId as RatKingSignatureId);

const ALL_RECIPES: Record<string, Recipe> = Object.fromEntries(
  ITEM_LIBRARY
    .filter((item) => item.blueprintAvailable && item.provenances.includes("forge"))
    .map((item) => [item.id, {
      itemId: item.id,
      itemType: item.itemType,
      minimumRarity: item.minimumRarity,
      levelRange: { ...item.levelRange },
      equipLevel: item.equipLevel,
      powerModelId: item.powerModelId,
    }]),
);
const RECIPES: Record<string, Recipe> = Object.fromEntries(
  Object.entries(ALL_RECIPES).filter(([itemId]) => {
    const item = getItemById(itemId);
    return item?.catalogStatus === "active" && (item.powerModelId === "level-bands-v1" || RAT_KING_SIGNATURE_IDS.includes(itemId as RatKingSignatureId));
  }),
);

const WEAPON_MODIFIERS = new Set(["physicalDamage", "magicDamage", "criticalChance", "speed"]);
const ARMOR_MODIFIERS = new Set([
  "maxHp", "maxMana", "physicalDefense", "magicDefense", "dodgeChance",
  "fireResistance", "iceResistance", "waterResistance", "earthResistance", "windResistance",
  "lightningResistance", "holyResistance", "darkResistance", "natureResistance", "arcaneResistance",
  "poisonResistance", "bloodResistance", "soundResistance", "radiantResistance",
]);

const MODIFIER_VALUES: Record<string, CanonicalStatModifier> = {
  physicalDamage: { stat: "physicalDamage", type: "flat", value: 1 },
  magicDamage: { stat: "magicDamage", type: "flat", value: 1 },
  criticalChance: { stat: "criticalChance", type: "flat", value: 1 },
  speed: { stat: "speed", type: "percent", value: 2 },
  maxHp: { stat: "maxHp", type: "percent", value: 3 },
  maxMana: { stat: "maxMana", type: "percent", value: 3 },
  physicalDefense: { stat: "physicalDefense", type: "flat", value: 1 },
  magicDefense: { stat: "magicDefense", type: "flat", value: 1 },
  dodgeChance: { stat: "dodgeChance", type: "flat", value: 1 },
  fireResistance: { stat: "fireResistance", type: "flat", value: 2 },
  iceResistance: { stat: "iceResistance", type: "flat", value: 2 },
  waterResistance: { stat: "waterResistance", type: "flat", value: 2 },
  earthResistance: { stat: "earthResistance", type: "flat", value: 2 },
  windResistance: { stat: "windResistance", type: "flat", value: 2 },
  lightningResistance: { stat: "lightningResistance", type: "flat", value: 2 },
  holyResistance: { stat: "holyResistance", type: "flat", value: 2 },
  darkResistance: { stat: "darkResistance", type: "flat", value: 2 },
  natureResistance: { stat: "natureResistance", type: "flat", value: 2 },
  arcaneResistance: { stat: "arcaneResistance", type: "flat", value: 2 },
  poisonResistance: { stat: "poisonResistance", type: "flat", value: 2 },
  bloodResistance: { stat: "bloodResistance", type: "flat", value: 2 },
  soundResistance: { stat: "soundResistance", type: "flat", value: 2 },
  radiantResistance: { stat: "radiantResistance", type: "flat", value: 2 },
};

const consume = (source: ForgeMaterialStack[], cost: readonly ForgeMaterialStack[]) => {
  const next = clone(source);
  for (const entry of cost) {
    const stack = next.find((candidate) => candidate.materialId === entry.materialId && candidate.rarity === entry.rarity);
    if (!stack || stack.count < entry.count) throw new ForgeCommandError("INSUFFICIENT_MATERIALS", "insufficient forge materials");
    stack.count -= entry.count;
  }
  return next.filter((entry) => entry.count > 0);
};

const addMaterial = (target: ForgeMaterialStack[], reward: ForgeMaterialStack) => {
  const existing = target.find((entry) => entry.materialId === reward.materialId && entry.rarity === reward.rarity);
  if (existing) existing.count += reward.count;
  else target.push({ ...reward });
};

export const rollOfferedRarity = (rng: CanonicalRng, forgeLevel: number): ForgeRarity => {
  const roll = rng.next() * 100;
  let ceiling = 0;
  for (const [rarity, weight] of FORGE_RARITY_WEIGHTS[forgeLevel] ?? FORGE_RARITY_WEIGHTS[1]) {
    ceiling += weight;
    if (roll < ceiling) return rarity;
  }
  return "legendary";
};

const ensureRarity = (rarity: unknown): ForgeRarity => {
  if (!RARITIES.has(rarity as ForgeRarity)) throw new ForgeCommandError("INVALID_COMMAND", "rarity is invalid");
  return rarity as ForgeRarity;
};

/** The item is made for one hero, at their level or at the highest the forge can reach. */
function resolveForgeItemLevel(state: CanonicalGameState, recipe: Recipe, heroId: string | undefined, forgeLevel: number): number {
  if (recipe.powerModelId === "legacy-fixed-v1") {
    if (forgeLevel < getForgeLevelForItemLevel(recipe.equipLevel ?? recipe.levelRange.min)) {
      throw new ForgeCommandError("ITEM_LEVEL_LOCKED", "forge level is too low for this item");
    }
    return recipe.levelRange.min;
  }
  const hero = heroId === undefined
    ? [...state.heroes].sort((left, right) => left.level - right.level)[0]
    : state.heroes.find((entry) => entry.id === heroId);
  if (!hero) throw new ForgeCommandError("HERO_NOT_FOUND", "forge needs a hero to work for");
  const highest = FORGE_PROGRESSION_LEVELS[Math.min(forgeLevel, FORGE_PROGRESSION_LEVELS.length) - 1]!.itemLevelRange.max;
  return Math.max(recipe.levelRange.min, Math.min(recipe.levelRange.max, highest, hero.level));
}

export function applyForgeCommand(
  current: CanonicalGameState,
  command: Record<string, unknown>,
  rng?: CanonicalRng,
): CanonicalStateTransition {
  const materials = clone(current.forgeMaterials);
  const items = clone(current.storedItems);
  const pending: CanonicalPendingForge | null = clone(current.pendingForge ?? null);
  const typed = command as ForgeCommand;
  const forgeLevel = Number(current.buildings.forge ?? 0);
  const forgeUnlocked = forgeLevel >= 1;
  if (!forgeUnlocked) throw new ForgeCommandError("FORGE_LOCKED", "forge building is required");

  if (typed.type === "forge.start") {
    const recipe = RECIPES[typed.recipeId];
    const blueprints = current.itemBlueprints;
    if (!recipe || !blueprints.some((entry) => entry.itemId === typed.recipeId && entry.unlocked === true)) {
      throw new ForgeCommandError("BLUEPRINT_LOCKED", "forge blueprint is locked");
    }
    if (pending) throw new ForgeCommandError("FORGE_PENDING", "a forge preview is already pending");
    if (!rng) throw new ForgeCommandError("RNG_REQUIRED", "canonical RNG is required");
    const previewId = `preview-${typed.commandId ?? "command"}`;
    const itemLevel = resolveForgeItemLevel(current, recipe, typed.heroId, forgeLevel);
    const signatureRecipe = isRatKingSignature(recipe.itemId);
    const cost = signatureRecipe
      ? { gold: 0, materials: RAT_KING_SIGNATURE_PARAMETERS.recipeCosts }
      : getForgeCraftCost(itemLevel);
    if (current.resources.gold < cost.gold) throw new ForgeCommandError("INSUFFICIENT_GOLD", "insufficient gold");
    const craftCost = cost.materials;
    const nextMaterials = consume(materials, craftCost);
    const rolledRarity = signatureRecipe
      ? (rng.next() < RAT_KING_SIGNATURE_PARAMETERS.legendaryCraftChance ? "legendary" : "epic")
      : rollOfferedRarity(rng, getForgeLevelForItemLevel(itemLevel));
    const baseRarity = getForgeBaseRarity(recipe.minimumRarity, itemLevel);
    const offeredRarity = rarityRank(rolledRarity) > rarityRank(baseRarity) ? rolledRarity : baseRarity;
    return {
      state: {
        ...current,
        resources: { ...current.resources, gold: current.resources.gold - cost.gold },
        forgeMaterials: nextMaterials,
        pendingForge: {
          previewId,
          recipeId: typed.recipeId,
          itemId: recipe.itemId,
          itemType: recipe.itemType,
          itemLevel,
          powerModelId: recipe.powerModelId,
          offeredRarity,
        },
      },
      events: [{ type: 'forge.preview_created', previewId, itemId: recipe.itemId, itemLevel, powerModelId: recipe.powerModelId, offeredRarity, craftCost, goldCost: cost.gold }],
    };
  }

  if (typed.type === "forge.cancel") {
    if (!pending || pending.previewId !== typed.previewId) throw new ForgeCommandError("PREVIEW_NOT_FOUND", "forge preview not found");
    return { state: { ...current, pendingForge: null }, events: [{ type: "forge.preview_cancelled", previewId: typed.previewId }] };
  }

  if (typed.type === "forge.finalize") {
    if (!pending || pending.previewId !== typed.previewId) throw new ForgeCommandError("PREVIEW_NOT_FOUND", "forge preview not found");
    const recipe = ALL_RECIPES[String(pending.recipeId)];
    if (!recipe) throw new ForgeCommandError("BLUEPRINT_LOCKED", "unknown forge blueprint");
    const itemDefinition = getItemById(recipe.itemId);
    if (!itemDefinition) throw new ForgeCommandError('BLUEPRINT_LOCKED', 'unknown forge item');
    const itemLevel = pending.itemLevel ?? itemDefinition.requiredLevel;
    const powerModelId = pending.powerModelId ?? itemDefinition.powerModelId;
    const offeredRarity = ensureRarity(pending.offeredRarity);
    const signatureRecipe = isRatKingSignature(recipe.itemId);

    const baseRarity = powerModelId === "level-bands-v1"
      ? getForgeBaseRarity(recipe.minimumRarity, itemLevel)
      : recipe.minimumRarity;
    let rarity: ForgeRarity = signatureRecipe ? offeredRarity : baseRarity;
    let modifier: CanonicalStatModifier | undefined;
    let nextMaterials = materials;
    if (!signatureRecipe && typed.acceptUpgrade) {
      if (rarityRank(offeredRarity) <= rarityRank(baseRarity)) throw new ForgeCommandError("UPGRADE_UNAVAILABLE", "forge upgrade is unavailable");
      if (!typed.chosenModifierStat) throw new ForgeCommandError("INVALID_MODIFIER", "an upgrade modifier is required");
      const allowed = recipe.itemType === "weapon" ? WEAPON_MODIFIERS : ARMOR_MODIFIERS;
      if (!allowed.has(typed.chosenModifierStat) || !MODIFIER_VALUES[typed.chosenModifierStat]) {
        throw new ForgeCommandError("INVALID_MODIFIER", "modifier is incompatible with the crafted item");
      }
      const upgradeCost = powerModelId === 'level-bands-v1'
        ? getForgeUpgradeCost(offeredRarity, itemLevel)
        : getForgeUpgradeCost(offeredRarity, 1);
      nextMaterials = consume(materials, upgradeCost);
      rarity = offeredRarity;
      modifier = powerModelId === 'level-bands-v1'
        ? scaleModifierByRarity(
            scaleModifierByItemLevel(MODIFIER_VALUES[typed.chosenModifierStat], itemLevel),
            rarity,
          )
        : MODIFIER_VALUES[typed.chosenModifierStat];
    } else if (!signatureRecipe && typed.chosenModifierStat) {
      throw new ForgeCommandError("INVALID_MODIFIER", "modifier requires an accepted upgrade");
    }

    const instanceId = `item:forge:${typed.previewId}`;
    const signatureInstance = signatureRecipe
      ? createRatKingSignatureInstance(recipe.itemId as RatKingSignatureId, rarity as "epic" | "legendary", instanceId)
      : null;
    const modifiers = signatureInstance?.modifiers ?? (modifier
      ? [...resolveAuthoritativeNoviceItemModifiers(
          recipe.itemId,
          rarity,
          undefined,
          itemLevel,
          powerModelId,
          instanceId,
        ), modifier]
      : undefined);
    const equippedInstances = current.heroes
      .flatMap((hero) => Object.values(hero.equipment ?? {}))
      .filter((entry): entry is ItemInstance => Boolean(entry));
    if ([...items, ...equippedInstances].some((entry) => entry.instanceId === instanceId)) {
      throw new ForgeCommandError("INVALID_GAME_STATE", "forged item instance already exists");
    }
    const instance = signatureInstance ?? { instanceId, itemId: recipe.itemId, itemLevel, powerModelId, rarity, modifiers };
    items.push(instance);
    const itemName = nameItem(itemDefinition, instance).name;
    return {
      state: { ...current, storedItems: items, forgeMaterials: nextMaterials, pendingForge: null },
      events: [{ type: 'forge.finalized', previewId: typed.previewId, instanceId, itemId: recipe.itemId, itemName, itemLevel, powerModelId, rarity, modifier: typed.chosenModifierStat ?? null }],
    };
  }

  if (typed.type === "inventory.recycle" || typed.type === "inventory.recycle_many") {
    const ids = typed.type === "inventory.recycle" ? [typed.instanceId] : typed.instanceIds;
    const nextMaterials = clone(materials);
    const gained: ForgeMaterialStack[] = [];
    let event: Record<string, unknown> = {};
    // All or nothing: one missing or protected item cancels the whole order.
    for (const id of ids) {
      const index = items.findIndex((entry) => entry.instanceId === id);
      if (index === -1) throw new ForgeCommandError("ITEM_NOT_FOUND", "item instance is unavailable");
      if (items[index].locked) throw new ForgeCommandError("ITEM_LOCKED", "item is protected by the player");
      const [instance] = items.splice(index, 1);
      const rarity = ensureRarity(instance.rarity);
      const definition = getItemById(instance.itemId);
      const itemLevel = instance.itemLevel ?? definition?.requiredLevel ?? 1;
      const rewards = getForgeRecycleRewards(rarity, itemLevel, instance.powerModelId);
      for (const reward of rewards) {
        addMaterial(nextMaterials, reward);
        addMaterial(gained, reward);
      }
      event = { type: 'inventory.recycled', instanceId: instance.instanceId, itemId: instance.itemId, itemName: nameItem(definition, instance).name, itemLevel, rarity, rewards };
    }
    return {
      state: { ...current, storedItems: items, forgeMaterials: nextMaterials },
      events: [typed.type === "inventory.recycle" ? event : { type: 'inventory.recycled_many', instanceIds: ids, count: ids.length, rewards: gained }],
    };
  }

  if (typed.type === "inventory.lock") {
    const ids = new Set(typed.instanceIds);
    if (items.filter((entry) => ids.has(entry.instanceId)).length !== ids.size) {
      throw new ForgeCommandError("ITEM_NOT_FOUND", "item instance is unavailable");
    }
    const storedItems = items.map((entry) => {
      if (!ids.has(entry.instanceId)) return entry;
      const { locked: _previous, ...instance } = entry;
      return typed.locked ? { ...instance, locked: true } : instance;
    });
    return { state: { ...current, storedItems }, events: [{ type: 'inventory.lock_changed', instanceIds: typed.instanceIds, locked: typed.locked }] };
  }

  throw new ForgeCommandError("INVALID_COMMAND", "unsupported forge command");
}
