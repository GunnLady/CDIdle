import type {
  CanonicalDungeonEncounterRecord,
  CanonicalGameState,
  CanonicalRarity,
  CanonicalStoredItemInstance,
} from "../../shared/contracts/authoritative";
import {
  ITEM_LIBRARY,
  getItemById,
  rarityRank,
} from "../../shared/domain/items/items";
import { FORGE_PROGRESSION_LEVELS, getForgeLevelForItemLevel } from "../../shared/data/forge-progression";
import { UNDERCITY_MAX_FLOOR } from "../../shared/domain/undercity";
import { resolveAuthoritativeNoviceItemModifiers } from "../../supabase/functions/game-api/novice-stats-authority";
import type { CanonicalRng } from "../../supabase/functions/game-api/authoritative-rng";
import { applyTownCommand } from "../../supabase/functions/game-api/town-authority";
import { getForgeBaseRarity } from "../../shared/domain/forge-economy";
import type { EquipmentStrategy } from "./heroXpTier1Campaign";

export const FORGE_CANDIDATE_ENABLED = process.env.FORGE_CANDIDATE === "1";
const MIN_RELATIVE_GAIN = 0.01;
const CRAFT_POLICY: Record<EquipmentStrategy, { craftsPerVisit: number; hopedRarity: CanonicalRarity }> = {
  optimized: { craftsPerVisit: 10, hopedRarity: "rare" },
  average: { craftsPerVisit: 2, hopedRarity: "uncommon" },
};
const isTooPoor = (error: unknown): boolean => (
  ["INSUFFICIENT_GOLD", "INSUFFICIENT_MATERIALS"].includes((error as { code?: string }).code ?? "")
);

/** Levels the normal mode opens; the others wait for the hard mode. */
export const FORGE_CANDIDATE_LEVELS = FORGE_PROGRESSION_LEVELS.filter((entry) => entry.requiredFloor <= UNDERCITY_MAX_FLOOR).map((entry) => ({
  level: entry.level,
  levelMin: entry.itemLevelRange.min,
  levelMax: entry.itemLevelRange.max,
  requiredFloor: entry.requiredFloor,
}));

/** Item levels one forge level opens, such as "11-15". */
export type ForgeBand = `${number}-${number}`;

export type ForgeCandidateBandResult = {
  buildingUpgradeExploration?: number;
  firstEquippedCraftExploration?: number;
  plansKnownAtUpgrade?: number;
  firstMaterialsAvailableExploration?: number;
  firstRecipeAvailableExploration?: number;
  materialBlockedChecks: number;
  recipeBlockedChecks: number;
  crafts: number;
  equippedCrafts: number;
  rarityOffers: Record<CanonicalRarity, number>;
  rarityAccepted: Record<CanonicalRarity, number>;
};

export type ForgeCandidateReport = {
  finalLevel: number;
  buildingUpgrades: number;
  bossPlans: number;
  treasurePlanRolls: number;
  treasurePlans: number;
  emptyPlanRolls: number;
  knownPlans: number;
  knownProgressionPlans: number;
  crafts: number;
  equippedCrafts: number;
  rejectedRarityOffers: number;
  recycledCrafts: number;
  bands: Record<ForgeBand, ForgeCandidateBandResult>;
};

export type ForgeCandidateContext = {
  rng: CanonicalRng;
  strategy: EquipmentStrategy;
  report: ForgeCandidateReport;
};

type OptimizeEquipment = (
  source: CanonicalGameState,
  candidateInstanceIds: readonly string[],
) => {
  state: CanonicalGameState;
  gains: Array<{ absolute: number; relative: number; rarity: CanonicalRarity }>;
};

const emptyRarityCounters = (): Record<CanonicalRarity, number> => ({
  common: 0,
  uncommon: 0,
  rare: 0,
  epic: 0,
  legendary: 0,
});

export function createForgeCandidateContext(rng: CanonicalRng, strategy: EquipmentStrategy): ForgeCandidateContext {
  return {
    rng,
    strategy,
    report: {
      finalLevel: 0,
      buildingUpgrades: 0,
      bossPlans: 0,
      treasurePlanRolls: 0,
      treasurePlans: 0,
      emptyPlanRolls: 0,
      knownPlans: 0,
      knownProgressionPlans: 0,
      crafts: 0,
      equippedCrafts: 0,
      rejectedRarityOffers: 0,
      recycledCrafts: 0,
      bands: Object.fromEntries(FORGE_CANDIDATE_LEVELS.map((entry) => [
        `${entry.levelMin}-${entry.levelMax}`,
        {
          crafts: 0,
          equippedCrafts: 0,
          materialBlockedChecks: 0,
          recipeBlockedChecks: 0,
          rarityOffers: emptyRarityCounters(),
          rarityAccepted: emptyRarityCounters(),
        },
      ])) as Record<ForgeBand, ForgeCandidateBandResult>,
    },
  };
}

function bandForForgeLevel(level: number): ForgeBand {
  const definition = FORGE_CANDIDATE_LEVELS[level - 1]!;
  return `${definition.levelMin}-${definition.levelMax}` as ForgeBand;
}

/** The city plan buys the forge: this only notes when each level came and what was known then. */
function recordForgeLevels(state: CanonicalGameState, context: ForgeCandidateContext, exploration: number): void {
  const level = Number(state.buildings.forge ?? 0);
  while (context.report.finalLevel < level) {
    context.report.finalLevel += 1;
    context.report.buildingUpgrades += 1;
    const band = context.report.bands[bandForForgeLevel(context.report.finalLevel)];
    band.buildingUpgradeExploration = exploration;
    band.plansKnownAtUpgrade = state.itemBlueprints.filter((entry) => entry.unlocked).length;
  }
}

function maxRarity(left: CanonicalRarity, right: CanonicalRarity): CanonicalRarity {
  return rarityRank(left) >= rarityRank(right) ? left : right;
}

function createCandidateItem(
  itemId: string,
  itemLevel: number,
  rarity: CanonicalRarity,
  instanceId: string,
): CanonicalStoredItemInstance {
  const model = getItemById(itemId);
  if (!model) throw new Error(`UNKNOWN_FORGE_CANDIDATE:${itemId}`);
  return {
    instanceId,
    itemId,
    itemLevel,
    powerModelId: model.powerModelId,
    rarity,
    modifiers: resolveAuthoritativeNoviceItemModifiers(
      itemId,
      rarity,
      undefined,
      itemLevel,
      model.powerModelId,
      instanceId,
    ),
  };
}

/** The best known plan for the party, judged at the quality the player hopes for. */
function chooseRecipe(
  state: CanonicalGameState,
  itemLevel: number,
  hopedRarity: CanonicalRarity,
  optimizeEquipment: OptimizeEquipment,
): string | null {
  const unlocked = new Set(state.itemBlueprints.filter((entry) => entry.unlocked).map((entry) => entry.itemId));
  let best: { itemId: string; gain: number } | null = null;
  for (const item of ITEM_LIBRARY) {
    if (!unlocked.has(item.id) || item.powerModelId !== "level-bands-v1" || !item.blueprintAvailable) continue;
    const instance = createCandidateItem(item.id, itemLevel, maxRarity(item.minimumRarity, hopedRarity), `candidate:preview:${item.id}`);
    const gain = optimizeEquipment({ ...state, storedItems: [...state.storedItems, instance] }, [instance.instanceId])
      .gains.reduce((sum, entry) => sum + entry.relative, 0);
    if (gain > MIN_RELATIVE_GAIN && (!best || gain > best.gain)) best = { itemId: item.id, gain };
  }
  return best?.itemId ?? null;
}

/** One craft with the real orders: null when gold or materials run out. */
function craftOnce(
  source: CanonicalGameState,
  recipeId: string,
  heroId: string,
  commandId: string,
): { state: CanonicalGameState; instanceId: string; offered: CanonicalRarity; accepted: CanonicalRarity } | null {
  let state: CanonicalGameState;
  try {
    state = applyTownCommand(source, { type: "forge.start", recipeId, heroId, commandId }).state;
  } catch (error) {
    if (isTooPoor(error)) return null;
    throw error;
  }
  const { previewId, offeredRarity: offered, itemLevel } = state.pendingForge!;
  const model = getItemById(recipeId)!;
  const base = getForgeBaseRarity(model.minimumRarity, itemLevel);
  const finalize = (acceptUpgrade: boolean) => applyTownCommand(state, {
    type: "forge.finalize",
    previewId,
    acceptUpgrade,
    ...(acceptUpgrade ? { chosenModifierStat: model.itemType === "weapon" ? "physicalDamage" : "maxHp" } : {}),
  }).state;
  const instanceId = `item:forge:${previewId}`;
  if (rarityRank(offered) > rarityRank(base)) {
    try {
      return { state: finalize(true), instanceId, offered, accepted: offered };
    } catch (error) {
      if (!isTooPoor(error)) throw error;
    }
  }
  return { state: finalize(false), instanceId, offered, accepted: base };
}

/** The careful player crafts again for a better quality, the casual one stops after two. */
function craftInTown(
  source: CanonicalGameState,
  context: ForgeCandidateContext,
  exploration: number,
  optimizeEquipment: OptimizeEquipment,
): CanonicalGameState {
  const forgeLevel = Math.min(FORGE_CANDIDATE_LEVELS.length, Number(source.buildings.forge ?? 0));
  if (forgeLevel === 0) return source;
  const lowest = [...source.heroes].sort((left, right) => left.level - right.level)[0]!;
  const itemLevel = Math.min(FORGE_CANDIDATE_LEVELS[forgeLevel - 1]!.levelMax, lowest.level);
  const bandReport = context.report.bands[bandForForgeLevel(getForgeLevelForItemLevel(itemLevel))];
  const policy = CRAFT_POLICY[context.strategy];
  let state = source;
  for (let index = 0; index < policy.craftsPerVisit; index += 1) {
    const recipeId = chooseRecipe(state, itemLevel, policy.hopedRarity, optimizeEquipment);
    if (!recipeId) {
      bandReport.recipeBlockedChecks += 1;
      break;
    }
    bandReport.firstRecipeAvailableExploration ??= exploration;
    const commandId = `candidate-${context.rng.snapshot().seed}-${exploration}-${index}`;
    const crafted = craftOnce(state, recipeId, lowest.id, commandId);
    if (!crafted) {
      bandReport.materialBlockedChecks += 1;
      break;
    }
    bandReport.firstMaterialsAvailableExploration ??= exploration;
    bandReport.rarityOffers[crafted.offered] += 1;
    bandReport.rarityAccepted[crafted.accepted] += 1;
    context.report.crafts += 1;
    bandReport.crafts += 1;
    if (crafted.accepted !== crafted.offered) context.report.rejectedRarityOffers += 1;
    const worn = optimizeEquipment(crafted.state, [crafted.instanceId]);
    state = worn.state;
    if (worn.gains.length > 0) {
      context.report.equippedCrafts += 1;
      bandReport.equippedCrafts += 1;
      bandReport.firstEquippedCraftExploration ??= exploration;
    } else {
      state = applyTownCommand(state, { type: "inventory.recycle", instanceId: crafted.instanceId }).state;
      context.report.recycledCrafts += 1;
    }
  }
  return state;
}

export function recordForgeLoot(
  encounter: CanonicalDungeonEncounterRecord,
  context: ForgeCandidateContext,
): void {
  const plans = encounter.rewards.loot.filter((loot) => loot.type === "blueprint").length;
  if (encounter.kind === "treasure" && encounter.outcome === "victory") {
    const eligibleFloor = ITEM_LIBRARY.some((item) => (
      item.blueprintDiscovery.kind === "random-drop"
      && item.blueprintDiscovery.sources.includes("treasure")
      && encounter.floor >= item.blueprintDiscovery.floorMin
      && encounter.floor <= item.blueprintDiscovery.floorMax
    ));
    if (eligibleFloor) context.report.treasurePlanRolls += 1;
    context.report.treasurePlans += plans;
  } else {
    context.report.bossPlans += plans;
  }
}

/** In town only: a hero on an expedition can not try or wear what comes out of the forge. */
export function visitForge(
  source: CanonicalGameState,
  context: ForgeCandidateContext,
  exploration: number,
  optimizeEquipment: OptimizeEquipment,
): CanonicalGameState {
  recordForgeLevels(source, context, exploration);
  const state = craftInTown(source, context, exploration, optimizeEquipment);
  const unlocked = state.itemBlueprints.filter((entry) => entry.unlocked);
  context.report.knownPlans = unlocked.length;
  context.report.knownProgressionPlans = unlocked.filter((entry) => (
    getItemById(entry.itemId)?.powerModelId === "level-bands-v1"
  )).length;
  return state;
}
