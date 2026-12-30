import type { AuthoritativeDungeonState } from "../../shared/domain/authoritative-dungeon";
import type { CanonicalDungeonEncounterRecord } from "../../shared/contracts/authoritative";
import { isBossRoomClosed, isMajorBossFloor } from "../../shared/domain/dungeon-progression";
import {
  type DungeonXpRewardSource,
} from "../../shared/domain/dungeon-xp-rewards";
import { refreshHeroCombatStats } from "../../shared/domain/game-calculations";
import { DUNGEON_PARTY_LOCK_CODE } from "../../shared/domain/dungeon-segment";
import { ACTIVE_HERO_LIMIT } from "../../shared/domain/hero";
import { getItemById } from "../../shared/domain/items/items";
import type { DungeonEncounterType, Hero } from "../../shared/contracts/game";
import {
  initialCanonicalRngState,
  restoreCanonicalRng,
} from "../../supabase/functions/game-api/authoritative-rng";
import { applyInventoryCommand } from "../../supabase/functions/game-api/inventory-authority";
import {
  chooseCheckpoint,
  chooseVocations,
  createPlayerClock,
  decideCheckpoint,
  departForDungeon,
  isInTown,
  manageCity,
  passTime,
  play,
  recycleLeftovers,
  roomDurationMs,
  secondsUntilRested,
  startNewGame,
} from "./simulatedPlayer";
import { UNDERCITY_DUNGEON_ID, UNDERCITY_MAX_FLOOR } from "../../shared/domain/undercity";
import {
  FORGE_CANDIDATE_ENABLED,
  createForgeCandidateContext,
  finalizeForgeCandidateReport,
  visitForge,
  recordForgeLoot,
  trackForgeCandidateHeroBand,
  type ForgeCandidateReport,
} from "./forgeProgressionCandidate";

/** Levels tracked by the report: the king falls well before the last one. */
export const TRACKED_LEVELS = 40;
export const MAX_EXPLORATIONS = Math.max(
  1,
  Number.parseInt(process.env.XP_MAX_EXPLORATIONS ?? "100000", 10),
);
export const SEED_COUNT = Math.max(1, Number.parseInt(process.env.XP_SEED_COUNT ?? "1", 10));
const SEED_OFFSET = Math.max(0, Number.parseInt(process.env.XP_SEED_OFFSET ?? "0", 10));
const SEED_STRIDE = Math.max(1, Number.parseInt(process.env.XP_SEED_STRIDE ?? "1", 10));
export const SEEDS = Array.from(
  { length: SEED_COUNT },
  (_, index) => 0x515050 + (SEED_OFFSET + index) * SEED_STRIDE,
);
export const MILESTONES = [10, 15, 20] as const;
export const CHALLENGE_LEVEL_BANDS = ["1-9", "10-14", "15-19", "20-40"] as const;
export type ChallengeLevelBand = (typeof CHALLENGE_LEVEL_BANDS)[number];
export const ITEM_LEVEL_BANDS = ["1-5", "6-10", "11-15", "16-20", "21-25"] as const;
export type ItemLevelBand = (typeof ITEM_LEVEL_BANDS)[number];
export type ChallengeBandResult = { attempts: number; successes: number; zeroChance: number };
export type ChallengeCalibrationResult = ChallengeBandResult & {
  partyLevelSum: number;
  difficultySum: number;
  probabilitySum: number;
};
export type XpLevelResult = { xp: number; exposures: number };
export type ItemProgressionBandResult = {
  drops: number;
  immediatelyLevelUsable: number;
  futureLevelLocked: number;
  requiredLevelSum: number;
  rarity: Record<"common" | "uncommon" | "rare" | "epic" | "legendary", number>;
};
type ItemRarity = keyof ItemProgressionBandResult["rarity"];
export type EquipmentProgressionBandResult = {
  changes: number;
  absoluteGain: number;
  relativeGain: number;
  maxRelativeGain: number;
  maxRareOrBetterRelativeGain: number;
  partyEquipmentScoreSum: number;
  exposures: number;
};
export const CHALLENGE_KINDS = ["trap", "enigma", "ambush", "ritual", "obstacle", "negotiation"] as const;
export type ChallengeKind = (typeof CHALLENGE_KINDS)[number];

export type EquipmentStrategy = "optimized" | "average";
export type RewardProfile = {
  id: EquipmentStrategy;
  label: string;
  equipmentStrategy: EquipmentStrategy;
};
export const CANONICAL_PROFILE: RewardProfile = {
  id: "optimized",
  label: "Optimisé",
  equipmentStrategy: "optimized",
};
export const AVERAGE_PROFILE: RewardProfile = {
  id: "average",
  label: "Moyen",
  equipmentStrategy: "average",
};
const REQUESTED_EQUIPMENT_PROFILE = process.env.XP_EQUIPMENT_PROFILE;
export const ACTIVE_REWARD_PROFILES: readonly RewardProfile[] = FORGE_CANDIDATE_ENABLED
  ? [CANONICAL_PROFILE]
  : [CANONICAL_PROFILE, AVERAGE_PROFILE].filter((profile) => (
      REQUESTED_EQUIPMENT_PROFILE === undefined || profile.id === REQUESTED_EQUIPMENT_PROFILE
    ));

export type LongCampaignReport = {
  profile: RewardProfile["id"];
  seed: number;
  explorations: number;
  fights: number;
  nonCombat: number;
  elites: number;
  majorBosses: number;
  firstClears: number;
  defeats: number;
  wipes: number;
  grindRuns: number;
  recoveryWaitSeconds: number;
  encounterSeconds: number;
  simulatedSeconds: number;
  highestFloor: number;
  transcriptEvents: number;
  itemLoots: number;
  equipmentChanges: number;
  combatLimitRetreats: number;
  /** Floors won while a hero lay fallen: the party still goes on. */
  floorsWithFallenHero: number;
  townStops: number;
  roster: number;
  partyOfFourSeconds?: number;
  vocationChoices: number;
  closedBossRooms: number;
  automaticClassTransitions: number;
  finalLevels: number[];
  finalClasses: Hero["classType"][];
  milestoneExplorations: Partial<Record<(typeof MILESTONES)[number], number>>;
  milestoneSeconds: Partial<Record<(typeof MILESTONES)[number], number>>;
  personalFirstRewards: number;
  personalFirstRewardsByFloor: Record<number, number>;
  personalXp: number;
  /** Hours and average level when each major boss first falls. */
  majorBossFirstWins: Record<number, { seconds: number; level: number }>;
  kinds: Record<DungeonEncounterType, number>;
  xpBySource: Record<DungeonXpRewardSource, number>;
  xpByHero: Record<string, number>;
  challengeAttempts: number;
  challengeSuccesses: number;
  challengeZeroChance: number;
  challengeProbabilitySum: number;
  challengeByLevelBand: Record<ChallengeLevelBand, ChallengeBandResult>;
  challengeByKindAndLevelBand: Record<ChallengeKind, Record<ChallengeLevelBand, ChallengeBandResult>>;
  challengeByFloorAndKind: Record<string, ChallengeCalibrationResult>;
  challengeCandidateHistogram: Record<string, number>;
  xpByHeroLevel: Record<number, XpLevelResult>;
  itemByLevelBand: Record<ItemLevelBand, ItemProgressionBandResult>;
  equipmentByLevelBand: Record<ItemLevelBand, EquipmentProgressionBandResult>;
  forgeCandidate?: ForgeCandidateReport;
  blockedReason?: string;
};

function challengeLevelBand(level: number): ChallengeLevelBand {
  if (level < 10) return "1-9";
  if (level < 15) return "10-14";
  if (level < 20) return "15-19";
  return "20-40";
}

/** The last band also holds the few levels above it. */
function itemLevelBand(level: number): ItemLevelBand {
  const boundedLevel = Math.max(1, Math.min(25, Math.floor(level)));
  const firstLevel = Math.floor((boundedLevel - 1) / 5) * 5 + 1;
  return `${firstLevel}-${firstLevel + 4}` as ItemLevelBand;
}

function allHeroesReached(state: AuthoritativeDungeonState, level: number): boolean {
  return (state.heroes?.length ?? 0) === 4
    && state.heroes!.every((hero) => hero.level >= level);
}

function combatScore(hero: Hero): number {
  const stats = hero.calculatedStats;
  const resistances = Object.values(stats.resistances).reduce((sum, value) => sum + value, 0);
  return stats.estimatedDps * 12
    + stats.maxHp * 1.5
    + stats.physicalDefense * 6
    + stats.magicDefense * 4
    + stats.speed * 2
    + stats.criticalChance * 3
    + stats.dodgeChance * 3
    + stats.maxMana * 0.25
    + resistances;
}

function equipmentContributionScore(hero: Hero): number {
  const nakedHero = refreshHeroCombatStats({ ...hero, equipment: {} });
  return Math.max(0, combatScore(hero) - combatScore(nakedHero));
}

export function optimizeEquipment(
  source: AuthoritativeDungeonState,
  candidateInstanceIds: readonly string[],
  preventDpsLoss = false,
): { state: AuthoritativeDungeonState; gains: Array<{ absolute: number; relative: number; rarity: ItemRarity }> } {
  let state = source;
  const gains: Array<{ absolute: number; relative: number; rarity: ItemRarity }> = [];
  const queue = [...new Set(candidateInstanceIds)];
  let attempts = 0;

  while (queue.length > 0 && attempts < 1_000) {
    attempts += 1;
    const instanceId = queue.shift()!;
    const candidate = state.storedItems?.find((item) => item.instanceId === instanceId);
    if (!candidate) continue;
    let best: { state: AuthoritativeDungeonState; gain: number; previousScore: number; rarity: ItemRarity } | null = null;

    for (const hero of state.heroes ?? []) {
      try {
        const transition = applyInventoryCommand(state, {
          type: "hero.equip",
          heroId: hero.id,
          instanceId,
        });
        const nextState = transition.state as AuthoritativeDungeonState;
        const equippedHero = nextState.heroes?.find((entry) => entry.id === hero.id);
        if (!equippedHero) continue;
        if (
          preventDpsLoss
          && equippedHero.calculatedStats.estimatedDps + 0.001 < hero.calculatedStats.estimatedDps
        ) continue;
        const previousScore = equipmentContributionScore(hero as Hero);
        const gain = equipmentContributionScore(equippedHero as Hero) - previousScore;
        if (gain > 0.01 && (!best || gain > best.gain)) {
          best = { state: nextState, gain, previousScore, rarity: candidate.rarity };
        }
      } catch (error) {
        // Level, slot and handedness conflicts are expected; trying gear on during an expedition is a mistake.
        if ((error as { code?: string }).code === DUNGEON_PARTY_LOCK_CODE) throw error;
      }
    }

    if (!best) continue;
    const storedBefore = new Set((state.storedItems ?? []).map((item) => item.instanceId));
    state = best.state;
    gains.push({
      absolute: best.gain,
      relative: best.previousScore > 0 ? best.gain / best.previousScore : 0,
      rarity: best.rarity,
    });
    for (const stored of state.storedItems ?? []) {
      if (!storedBefore.has(stored.instanceId)) queue.push(stored.instanceId);
    }
  }

  return { state, gains };
}

function recordEquipmentGains(
  report: LongCampaignReport,
  band: ItemLevelBand,
  gains: readonly { absolute: number; relative: number; rarity: ItemRarity }[],
) {
  report.equipmentChanges += gains.length;
  const equipmentBand = report.equipmentByLevelBand[band];
  for (const gain of gains) {
    equipmentBand.changes += 1;
    equipmentBand.absoluteGain += gain.absolute;
    equipmentBand.relativeGain += gain.relative;
    equipmentBand.maxRelativeGain = Math.max(equipmentBand.maxRelativeGain, gain.relative);
    if (gain.rarity === "rare" || gain.rarity === "epic" || gain.rarity === "legendary") {
      equipmentBand.maxRareOrBetterRelativeGain = Math.max(
        equipmentBand.maxRareOrBetterRelativeGain,
        gain.relative,
      );
    }
  }
}

function rewardSource(
  encounter: CanonicalDungeonEncounterRecord,
  eventType: string,
): DungeonXpRewardSource {
  if (eventType === "reward.floor_first_clear_xp") return "floor_first_clear";
  if (encounter.kind === "fight") {
    if (!encounter.enemy?.isBoss) return "regular_combat";
    return isMajorBossFloor(encounter.floor) ? "major_boss" : "elite";
  }
  if (encounter.kind === "treasure" || encounter.kind === "rest") return encounter.kind;
  return "challenge";
}

/** Plays the normal mode from an empty city to the first victory over the Rat King. */
export function runNormalModeCampaign(profile: RewardProfile, seed: number): LongCampaignReport {
  const collectChallengeDiagnostics = process.env.XP_DIAGNOSTICS === "1";
  let state = startNewGame(seed);
  const forgeContext = createForgeCandidateContext(
    restoreCanonicalRng(initialCanonicalRngState((seed ^ 0x464f5247) >>> 0)),
  );
  const clock = createPlayerClock();
  let itemsSinceTown = 0;
  const report: LongCampaignReport = {
    profile: profile.id,
    seed,
    explorations: 0,
    fights: 0,
    nonCombat: 0,
    elites: 0,
    majorBosses: 0,
    firstClears: 0,
    defeats: 0,
    wipes: 0,
    grindRuns: 0,
    recoveryWaitSeconds: 0,
    encounterSeconds: 0,
    simulatedSeconds: 0,
    highestFloor: 1,
    transcriptEvents: 0,
    itemLoots: 0,
    equipmentChanges: 0,
    combatLimitRetreats: 0,
    floorsWithFallenHero: 0,
    townStops: 0,
    roster: 0,
    vocationChoices: 0,
    closedBossRooms: 0,
    automaticClassTransitions: 0,
    finalLevels: [],
    finalClasses: [],
    milestoneExplorations: {},
    milestoneSeconds: {},
    personalFirstRewards: 0,
    personalFirstRewardsByFloor: {},
    personalXp: 0,
    majorBossFirstWins: {},
    kinds: {
      fight: 0,
      trap: 0,
      enigma: 0,
      ambush: 0,
      ritual: 0,
      obstacle: 0,
      negotiation: 0,
      treasure: 0,
      rest: 0,
    },
    xpBySource: {
      regular_combat: 0,
      elite: 0,
      major_boss: 0,
      floor_first_clear: 0,
      treasure: 0,
      rest: 0,
      challenge: 0,
    },
    xpByHero: {},
    challengeAttempts: 0,
    challengeSuccesses: 0,
    challengeZeroChance: 0,
    challengeProbabilitySum: 0,
    challengeByLevelBand: Object.fromEntries(CHALLENGE_LEVEL_BANDS.map((band) => (
      [band, { attempts: 0, successes: 0, zeroChance: 0 }]
    ))) as Record<ChallengeLevelBand, ChallengeBandResult>,
    challengeByKindAndLevelBand: Object.fromEntries(CHALLENGE_KINDS.map((kind) => (
      [kind, Object.fromEntries(CHALLENGE_LEVEL_BANDS.map((band) => (
        [band, { attempts: 0, successes: 0, zeroChance: 0 }]
      )))]
    ))) as Record<ChallengeKind, Record<ChallengeLevelBand, ChallengeBandResult>>,
    challengeByFloorAndKind: {},
    challengeCandidateHistogram: {},
    xpByHeroLevel: Object.fromEntries(Array.from({ length: TRACKED_LEVELS - 1 }, (_, index) => (
      [index + 1, { xp: 0, exposures: 0 }]
    ))) as Record<number, XpLevelResult>,
    itemByLevelBand: Object.fromEntries(ITEM_LEVEL_BANDS.map((band) => (
      [band, {
        drops: 0,
        immediatelyLevelUsable: 0,
        futureLevelLocked: 0,
        requiredLevelSum: 0,
        rarity: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 },
      }]
    ))) as Record<ItemLevelBand, ItemProgressionBandResult>,
    equipmentByLevelBand: Object.fromEntries(ITEM_LEVEL_BANDS.map((band) => (
      [band, {
        changes: 0,
        absoluteGain: 0,
        relativeGain: 0,
        maxRelativeGain: 0,
        maxRareOrBetterRelativeGain: 0,
        partyEquipmentScoreSum: 0,
        exposures: 0,
      }]
    ))) as Record<ItemLevelBand, EquipmentProgressionBandResult>,
  };

  while (!report.majorBossFirstWins[UNDERCITY_MAX_FLOOR] && report.explorations < MAX_EXPLORATIONS) {
    trackForgeCandidateHeroBand(
      forgeContext,
      Math.min(...state.heroes.map((hero) => hero.level)),
      report.explorations,
    );
    // The careful player keeps the city open beside the dungeon, the casual one sees it between two expeditions.
    if (isInTown(state) || profile.equipmentStrategy === "optimized") {
      state = manageCity(state);
    }
    if (isInTown(state)) {
      const vocation = chooseVocations(state);
      state = vocation.state;
      report.vocationChoices += vocation.choices;
      const band = itemLevelBand(Math.min(...state.heroes.map((hero) => hero.level)));
      const optimized = optimizeEquipment(state, state.storedItems.map((item) => item.instanceId));
      state = optimized.state;
      recordEquipmentGains(report, band, optimized.gains);
      state = visitForge(state, forgeContext, report.explorations, (candidate, ids) => (
        optimizeEquipment(candidate as AuthoritativeDungeonState, ids, true)
      )) as AuthoritativeDungeonState;
      state = recycleLeftovers(state);
      const restSeconds = secondsUntilRested(state);
      state = passTime(state, clock, restSeconds * 1_000);
      report.recoveryWaitSeconds += restSeconds;
      report.simulatedSeconds += restSeconds;
      state = departForDungeon(state);
      itemsSinceTown = 0;
      report.townStops += 1;
    }

    const atDoor = state.dungeonProgress.expedition;
    if (atDoor.phase === "running" && isBossRoomClosed({
      ...atDoor, highestFloorReached: state.highestFloorReached, heroCount: atDoor.segmentHeroIds.length,
    })) {
      state = play(state, { type: "dungeon.retreat", dungeonId: UNDERCITY_DUNGEON_ID });
      report.closedBossRooms += 1;
      continue;
    }

    const floor = state.activeDungeonFloor;
    const partyLevelBefore = Math.min(...(state.heroes ?? []).map((hero) => hero.level));
    const heroLevelsBefore = new Map((state.heroes ?? []).map((hero) => [hero.id, hero.level]));
    for (const hero of state.heroes ?? []) {
      if (hero.level < TRACKED_LEVELS) report.xpByHeroLevel[hero.level]!.exposures += 1;
    }
    try {
      state = play(state, {
        type: "dungeon.auto_advance",
        dungeonId: UNDERCITY_DUNGEON_ID,
        floor,
        commandId: `xp-normal-${profile.id}-${seed}-${report.explorations}-${report.townStops}`,
      });
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code !== "COMBAT_LIMIT_REACHED") throw error;
      state = play(state, { type: "dungeon.retreat", dungeonId: UNDERCITY_DUNGEON_ID });
      report.combatLimitRetreats += 1;
      continue;
    }
    const encounter = state.encounterHistory.at(-1);
    if (!encounter) throw new Error("MISSING_RESOLVED_ENCOUNTER");
    const partyWiped = encounter.kind === "fight" && encounter.outcome === "defeat";
    if (partyWiped) report.wipes += 1;
    const encounterElapsedMs = roomDurationMs(encounter);
    state = passTime(state, clock, encounterElapsedMs);
    report.encounterSeconds += encounterElapsedMs / 1_000;
    report.simulatedSeconds += encounterElapsedMs / 1_000;
    report.automaticClassTransitions += encounter.transcript.filter(
      (event) => event.type === "hero.class_changed",
    ).length;
    const itemLootIds = encounter.rewards.loot.flatMap((loot) => (
      loot.type === "item" && loot.instanceId ? [loot.instanceId] : []
    ));
    report.itemLoots += itemLootIds.length;
    itemsSinceTown += itemLootIds.length;
    const equipmentProgressionBand = itemLevelBand(partyLevelBefore);
    const itemBand = report.itemByLevelBand[equipmentProgressionBand];
    const highestHeroLevel = Math.max(...(state.heroes ?? []).map((hero) => hero.level));
    for (const loot of encounter.rewards.loot) {
      if (loot.type !== "item") continue;
      const model = getItemById(loot.itemId);
      if (!model) throw new Error(`UNKNOWN_LOOT_ITEM:${loot.itemId}`);
      itemBand.drops += 1;
      const itemLevel = loot.itemLevel ?? model.requiredLevel;
      itemBand.requiredLevelSum += itemLevel;
      itemBand.rarity[loot.rarity] += 1;
      if (itemLevel <= highestHeroLevel) itemBand.immediatelyLevelUsable += 1;
      else itemBand.futureLevelLocked += 1;
    }
    recordForgeLoot(encounter, forgeContext);
    const equipmentBand = report.equipmentByLevelBand[equipmentProgressionBand];
    equipmentBand.partyEquipmentScoreSum += (state.heroes ?? [])
      .reduce((sum, hero) => sum + equipmentContributionScore(hero as Hero), 0);
    equipmentBand.exposures += 1;
    report.explorations += 1;
    report.kinds[encounter.kind] += 1;
    report.transcriptEvents += encounter.transcript.length;
    const personalFirstRewards = encounter.transcript.filter(
      (event) => event.type === "reward.personal_first",
    ).length;
    report.personalFirstRewards += personalFirstRewards;
    if (personalFirstRewards > 0) {
      report.personalFirstRewardsByFloor[floor] = (
        report.personalFirstRewardsByFloor[floor] ?? 0
      ) + personalFirstRewards;
    }
    const challengeAttempt = encounter.transcript.find((event) => event.type === "challenge.attempted");
    if (challengeAttempt) {
      const probability = typeof challengeAttempt.successProbability === "number"
        ? challengeAttempt.successProbability
        : 0;
      report.challengeAttempts += 1;
      report.challengeProbabilitySum += probability;
      if (probability === 0) report.challengeZeroChance += 1;
      const bandResult = report.challengeByLevelBand[challengeLevelBand(partyLevelBefore)];
      const kindResult = report.challengeByKindAndLevelBand[encounter.kind as ChallengeKind][
        challengeLevelBand(partyLevelBefore)
      ];
      bandResult.attempts += 1;
      kindResult.attempts += 1;
      if (probability === 0) bandResult.zeroChance += 1;
      if (probability === 0) kindResult.zeroChance += 1;
      const challengeSucceeded = encounter.transcript.some((event) => event.type === "challenge.succeeded");
      if (challengeSucceeded) {
        report.challengeSuccesses += 1;
        bandResult.successes += 1;
        kindResult.successes += 1;
      }
      if (collectChallengeDiagnostics) {
        const calibrationKey = `${floor}:${encounter.kind}`;
        const calibrationResult = report.challengeByFloorAndKind[calibrationKey] ??= {
          attempts: 0,
          successes: 0,
          zeroChance: 0,
          partyLevelSum: 0,
          difficultySum: 0,
          probabilitySum: 0,
        };
        calibrationResult.attempts += 1;
        calibrationResult.partyLevelSum += partyLevelBefore;
        calibrationResult.difficultySum += typeof challengeAttempt.difficulty === "number"
          ? challengeAttempt.difficulty
          : 0;
        calibrationResult.probabilitySum += probability;
        if (probability === 0) calibrationResult.zeroChance += 1;
        if (challengeSucceeded) calibrationResult.successes += 1;
        const score = typeof challengeAttempt.score === "number" ? challengeAttempt.score : 0;
        const luck = typeof challengeAttempt.luck === "number" ? challengeAttempt.luck : 1;
        const histogramKey = `${floor}:${encounter.kind}:${score}:${luck}`;
        report.challengeCandidateHistogram[histogramKey] = (
          report.challengeCandidateHistogram[histogramKey] ?? 0
        ) + 1;
      }
    }
    for (const event of encounter.transcript) {
      if (event.type === "reward.personal_first") {
        if (typeof event.xp !== "number" || typeof event.heroId !== "string") continue;
        report.personalXp += event.xp;
        report.xpByHero[event.heroId] = (report.xpByHero[event.heroId] ?? 0) + event.xp;
        const heroLevel = heroLevelsBefore.get(event.heroId);
        if (heroLevel !== undefined && heroLevel < TRACKED_LEVELS) {
          report.xpByHeroLevel[heroLevel]!.xp += event.xp;
        }
        continue;
      }
      if (event.type !== "reward.xp" && event.type !== "reward.floor_first_clear_xp") continue;
      if (typeof event.xp !== "number" || typeof event.heroId !== "string") continue;
      const source = rewardSource(encounter, event.type);
      if (event.source !== source) throw new Error("XP_SOURCE_MISMATCH:" + event.source + ":" + source);
      report.xpBySource[source] += event.xp;
      report.xpByHero[event.heroId] = (report.xpByHero[event.heroId] ?? 0) + event.xp;
      const heroLevel = heroLevelsBefore.get(event.heroId);
      if (heroLevel !== undefined && heroLevel < TRACKED_LEVELS) {
        report.xpByHeroLevel[heroLevel]!.xp += event.xp;
      }
    }
    report.highestFloor = Math.max(report.highestFloor, floor, state.highestFloorReached);
    if (encounter.kind === "fight") report.fights += 1;
    else report.nonCombat += 1;
    if (encounter.enemy?.isBoss) {
      if (isMajorBossFloor(floor)) {
        report.majorBosses += 1;
        if (encounter.outcome !== "defeat") {
          report.majorBossFirstWins[floor] ??= {
            seconds: report.simulatedSeconds,
            level: state.heroes.reduce((sum, hero) => sum + hero.level, 0) / state.heroes.length,
          };
        }
      }
      else report.elites += 1;
    }
    if (encounter.transcript.some((event) => event.type === "dungeon.floor_completed")) {
      report.firstClears += 1;
    }
    if (encounter.outcome === "defeat") report.defeats += 1;
    if (state.activeDungeonFloor === floor + 1 && state.dungeonProgress.expedition.knockedOutHeroIds.length > 0) {
      report.floorsWithFallenHero += 1;
    }

    for (const milestone of MILESTONES) {
      if (report.milestoneExplorations[milestone] === undefined && allHeroesReached(state, milestone)) {
        report.milestoneExplorations[milestone] = report.explorations;
        report.milestoneSeconds[milestone] = report.simulatedSeconds;
        if (SEED_COUNT <= 3) {
          console.info(
            `[XPT1] niveau ${milestone} atteint après ${report.explorations} explorations, étage ${floor}.`,
          );
        }
      }
    }
    report.roster = state.heroes.length;
    if (state.heroes.length === ACTIVE_HERO_LIMIT) report.partyOfFourSeconds ??= report.simulatedSeconds;

    const { expedition } = state.dungeonProgress;
    if (expedition.phase === "checkpoint_decision") {
      state = decideCheckpoint(state, chooseCheckpoint(profile.equipmentStrategy, {
        floor,
        heroesDown: expedition.knockedOutHeroIds.length,
        vocationsPending: state.pendingClassTransitions.length,
        newItems: itemsSinceTown,
      }));
    }
    if (report.explorations % 25_000 === 0) {
      console.info(
        `[XPT1] ${report.explorations} explorations, niveaux ${state.heroes?.map((hero) => hero.level).join("/")}, étage max ${report.highestFloor}.`,
      );
    }
  }

  report.finalLevels = (state.heroes ?? []).map((hero) => hero.level);
  report.finalClasses = (state.heroes ?? []).map((hero) => hero.classType);
  if (FORGE_CANDIDATE_ENABLED) {
    report.forgeCandidate = finalizeForgeCandidateReport(forgeContext, report.explorations);
  }
  return report;
}
