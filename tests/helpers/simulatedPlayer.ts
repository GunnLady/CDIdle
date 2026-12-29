import type { AuthoritativeDungeonState } from "../../shared/domain/authoritative-dungeon";
import type { CanonicalDungeonEncounterRecord, CanonicalGameCommand } from "../../shared/contracts/authoritative";
import type { ClassType } from "../../shared/contracts/game";
import { checkBuildingUnlocked, getBuildingMaxLevel, getBuildingUpgradeCost } from "../../shared/data/building-registry";
import { MAX_INVENTORY_BATCH } from "../../shared/contracts/authoritative";
import { getItemById, rarityRank } from "../../shared/domain/items/items";
import { ACTIVE_HERO_LIMIT, recruitmentCapacity, recruitmentCost } from "../../shared/domain/hero";
import { recoverRestingGauge } from "../../shared/domain/rest-recovery";
import { UNDERCITY_DUNGEON_ID, UNDERCITY_MAX_FLOOR } from "../../shared/domain/undercity";
import { isUndercityProgressionComplete } from "../../shared/domain/undercity-progression";
import { createEncounterSceneTimeline } from "../../src/domain/encounterSceneProjection";
import { DUNGEON_AUTO_EXPLORE_DELAY_MS, getEncounterPlaybackDurationMs } from "../../src/domain/encounterPlayback";
import { applyIdleAuthority } from "../../supabase/functions/game-api/idle-authority";
import { applyTownCommand, initialTownState } from "../../supabase/functions/game-api/town-authority";

type State = AuthoritativeDungeonState;
export type PlayerClock = { nowMs: number; lastProcessedAt: string };
export type CheckpointChoice = "continue" | "return_to_town";

/** Every change goes through the order the game itself sends: a refused order fails the simulation. */
export function play(state: State, command: CanonicalGameCommand & { commandId?: string }): State {
  return applyTownCommand(state, command).state as State;
}

export const createPlayerClock = (): PlayerClock => {
  const nowMs = Date.UTC(2026, 0, 1);
  return { nowMs, lastProcessedAt: new Date(nowMs).toISOString() };
};

/** City production, arrivals, rest and recruit pulls over the time that passes. */
export function passTime(state: State, clock: PlayerClock, elapsedMs: number): State {
  clock.nowMs += elapsedMs;
  const idle = applyIdleAuthority(state, clock.lastProcessedAt, new Date(clock.nowMs));
  clock.lastProcessedAt = idle.lastProcessedAt;
  return idle.state as State;
}

/** What the player waits for one room on screen, at normal speed. */
export function roomDurationMs(encounter: CanonicalDungeonEncounterRecord): number {
  return getEncounterPlaybackDurationMs(createEncounterSceneTimeline(encounter)) + DUNGEON_AUTO_EXPLORE_DELAY_MS;
}

/** A new game: the city is named and two of the five candidates are kept. */
export function startNewGame(seed: number): State {
  const commandId = `player-${seed}`;
  const offered = play(initialTownState(seed) as State, { type: "onboarding.offer", cityName: "Simulation", commandId });
  return play(offered, {
    type: "onboarding.start",
    cityName: "Simulation",
    commandId,
    starterHeroes: offered.onboardingCandidates!.slice(0, 2).map((hero) => ({ id: hero.id, name: hero.name })),
  });
}

type Purchase = { building: string } | { recruit: true };
type Cost = Partial<Record<"gold" | "food" | "wood" | "stone" | "ore", number>>;
const WORKERS = [
  { role: "farmers", resource: "food", building: "ferme" },
  { role: "woodcutters", resource: "wood", building: "scierie" },
  { role: "quarrymen", resource: "stone", building: "carriere" },
  { role: "miners", resource: "ore", building: "mine" },
] as const;

/** The next thing wanted: a party of four with different vocations, the forge, then the city by level. */
function nextPurchase(state: State): Purchase | null {
  const level = (id: string) => state.buildings[id] ?? 0;
  const band = Math.min(8, Math.floor((Math.min(...state.heroes.map((hero) => hero.level)) - 1) / 5) + 1);
  const wanted: Array<[string, number]> = [
    ["ferme", 1], ["scierie", 1], ["habitation", 3], ["carriere", 1], ["mine", 1], ["guilde", 1],
    ["recruit", 3], ["caserne", 1], ["temple", 1], ["guilde", 2], ["recruit", 4], ["academie", 1], ["lair", 1], ["forge", 1],
    ["forge", band], ["habitation", Math.min(10, band + 2)], ["ferme", band], ["scierie", band], ["carriere", band], ["mine", band],
    ["maison_chef", Math.ceil(band / 2)],
  ];
  for (const [id, target] of wanted) {
    if (id === "recruit") {
      if (state.heroes.length < Math.min(target, recruitmentCapacity(level("guilde")))) return { recruit: true };
    } else if (level(id) < Math.min(target, getBuildingMaxLevel(id))
      && checkBuildingUnlocked(id, state.buildings, state.highestFloorReached, level(id) + 1)) return { building: id };
  }
  return null;
}

const costOf = (state: State, purchase: Purchase | null): Cost => !purchase ? {}
  : "recruit" in purchase ? { gold: recruitmentCost(state.heroes.length) }
  : getBuildingUpgradeCost(purchase.building, state.buildings[purchase.building] ?? 0);

/** Sends the villagers where the next purchase lacks the most. */
function assignWorkers(source: State, cost: Cost): State {
  const jobs = WORKERS.filter(({ building }) => (source.buildings[building] ?? 0) > 0);
  if (jobs.length === 0) return source;
  const missing = (resource: (typeof WORKERS)[number]["resource"]) => Math.max(0, (cost[resource] ?? 0) - source.resources[resource]);
  const wanted = new Map(jobs.map(({ role }) => [role, 0]));
  for (let index = 0; index < source.totalCitizensCount; index += 1) {
    // One farmer always stays: newcomers eat.
    const job = index === 0 ? jobs[0]! : [...jobs].sort((left, right) => (
      missing(right.resource) / (wanted.get(right.role)! + 1) - missing(left.resource) / (wanted.get(left.role)! + 1)
    ))[0]!;
    wanted.set(job.role, wanted.get(job.role)! + 1);
  }
  const changes = jobs.map(({ role }) => ({ role, amount: wanted.get(role)! - source.citizens[role] }))
    .filter(({ amount }) => amount !== 0)
    .sort((left, right) => left.amount - right.amount);
  return changes.reduce((state, { role, amount }) => play(state, { type: "citizens.allocate", role, amount }), source);
}

/** Buys the city and the recruits with what was really earned, one wish at a time. */
export function manageCity(source: State): State {
  let state = source;
  for (;;) {
    const purchase = nextPurchase(state);
    const cost = costOf(state, purchase);
    const affordable = (Object.keys(cost) as Array<keyof Cost>).every((key) => state.resources[key] >= cost[key]!);
    if (!purchase || !affordable) return assignWorkers(state, cost);
    state = "building" in purchase
      ? play(state, { type: "building.upgrade", buildingId: purchase.building })
      : play(
          play(state, { type: "hero.recruit_offer", commandId: `recruit-${state.heroes.length}` }),
          { type: "hero.recruit_confirm" },
        );
  }
}

export const isInTown = (state: State): boolean => state.dungeonProgress.expedition.phase === "preparing";

/**
 * Both players go home for a fallen hero, a vocation to choose or the last floor.
 * The careful one also goes home as soon as there is something new to wear,
 * the casual one after each boss.
 */
export function chooseCheckpoint(strategy: "optimized" | "average", at: {
  floor: number; heroesDown: number; vocationsPending: number; newItems: number;
}): CheckpointChoice {
  if (at.floor >= UNDERCITY_MAX_FLOOR || at.heroesDown > 0 || at.vocationsPending > 0) return "return_to_town";
  return (strategy === "optimized" ? at.newItems > 0 : at.floor % 10 === 0) ? "return_to_town" : "continue";
}

export function decideCheckpoint(state: State, decision: CheckpointChoice): State {
  return play(state, { type: "dungeon.checkpoint_decide", dungeonId: UNDERCITY_DUNGEON_ID, decision });
}

/** Seconds until every resting hero is back to full health and mana. */
export function secondsUntilRested(state: State): number {
  const gauge = (current: number, max: number) => {
    let seconds = 0;
    for (let value = current; value < max; seconds += 1) value = recoverRestingGauge(value, max, 1);
    return seconds;
  };
  return Math.max(0, ...state.heroes.filter((hero) => hero.status === "resting").map((hero) => Math.max(
    gauge(hero.currentHp, hero.calculatedStats.maxHp),
    gauge(hero.currentMana, hero.calculatedStats.maxMana),
  )));
}

const ROLE_PRIORITY: ClassType[] = ["Acolyte", "Guerrier", "Mage", "Voleur", "Aède", "Druide", "Archer", "Pugiliste", "Artificier"];

/** One of each role first, then the priority list, then the best affinity. */
export function chooseVocations(source: State): { state: State; choices: number } {
  let state = source;
  let choices = 0;
  for (const pending of source.pendingClassTransitions) {
    const taken = new Set(state.heroes.filter((hero) => hero.id !== pending.heroId).map((hero) => hero.classType));
    const [choice] = [...pending.candidates].sort((left, right) => (
      Number(taken.has(left.classType)) - Number(taken.has(right.classType))
      || ROLE_PRIORITY.indexOf(left.classType as ClassType) - ROLE_PRIORITY.indexOf(right.classType as ClassType)
      || right.affinity - left.affinity
    ));
    if (!choice) continue;
    state = play(state, { type: "hero.choose_vocation", heroId: pending.heroId, classType: choice.classType });
    choices += 1;
  }
  return { state, choices };
}

/** Recycles what nobody wanted after the review; gear for a later level is kept. */
export function recycleLeftovers(state: State): State {
  if (!state.buildings.forge) return state;
  const lowestLevel = Math.min(...state.heroes.map((hero) => hero.level));
  const ids = state.storedItems
    .filter((item) => !item.locked && (item.itemLevel ?? getItemById(item.itemId)?.requiredLevel ?? 1) <= lowestLevel)
    .sort((left, right) => rarityRank(left.rarity) - rarityRank(right.rarity))
    .map((item) => item.instanceId);
  let next = state;
  for (let index = 0; index < ids.length; index += MAX_INVENTORY_BATCH) {
    next = play(next, { type: "inventory.recycle_many", instanceIds: ids.slice(index, index + MAX_INVENTORY_BATCH) });
  }
  return next;
}

/** Puts up to four heroes in the party and sends them where they can go next. */
export function departForDungeon(source: State): State {
  let state = source;
  for (const hero of source.heroes) {
    if (!hero.isActive && hero.currentHp > 0 && state.heroes.filter((entry) => entry.isActive).length < ACTIVE_HERO_LIMIT) {
      state = play(state, { type: "hero.activity", heroId: hero.id, active: true });
    }
  }
  const party = state.heroes.filter((hero) => hero.isActive && hero.currentHp > 0).map((hero) => hero.id);
  if (isUndercityProgressionComplete(state.dungeonProgress, party)) {
    return play(state, { type: "dungeon.select_farm_zone", dungeonId: UNDERCITY_DUNGEON_ID, zoneId: "court" });
  }
  if (state.dungeonProgress.expedition.halted) state = play(state, { type: "dungeon.resume", dungeonId: UNDERCITY_DUNGEON_ID });
  return state.autoExplore ? state : play(state, { type: "dungeon.auto_explore", dungeonId: UNDERCITY_DUNGEON_ID, enabled: true });
}
