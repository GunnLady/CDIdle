import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import type { Hero } from "../../../shared/contracts/game";
import { resolveAuthoritativeDungeonEncounter, type AuthoritativeDungeonState } from "../../../shared/domain/authoritative-dungeon";
import { getDungeonRoomCount } from "../../../shared/domain/dungeon-progression";
import { createUndercityProgress } from "../../../shared/domain/undercity-progression";
import { seededRng } from "../../../src/domain/random";
import { initialTownState } from "../../../supabase/functions/game-api/town-authority";
import { makeHero, makeResources } from "../../fixtures/game";

/**
 * Real fights for the combat reviews (CDI-159). The authoritative resolver
 * plays the fight; a review only chooses who takes part, where, and the seed.
 * The trace is never edited afterwards.
 */
export interface ReviewHero {
  id: string;
  name: string;
  classType: Hero["classType"];
  gender?: Hero["gender"];
  portrait?: number;
  skills?: string[];
  /** Item id of the weapon in the main hand; bare hands by default. */
  weapon?: string;
  /** 0: the hero fell earlier in the expedition, which a rest can heal. */
  hp: number;
  maxHp?: number;
  /** Experience before the fight: the first level comes at 100. */
  xp?: number;
  mana?: number;
  maxMana?: number;
  power: number;
  defense?: number;
  critical?: number;
  dodge?: number;
  /** Base statistics, which decide the challenges. */
  stats?: Partial<Hero["baseStats"]>;
}
export interface ReviewFight {
  floor: number;
  /** `last` is the fixed elite or boss room. */
  room?: number | "last";
  seed: number;
  /** Gold of the town, which a failed negotiation can cost. */
  gold?: number;
  heroes: readonly ReviewHero[];
}

function reviewHero(hero: ReviewHero): Hero {
  const maxHp = hero.maxHp ?? hero.hp;
  const mana = hero.mana ?? 400;
  return makeHero({
    id: hero.id, name: hero.name, classType: hero.classType, gender: hero.gender ?? "Male", spriteIndex: hero.portrait ?? 1,
    ...(hero.stats ? { baseStats: { ...makeHero().baseStats, ...hero.stats } } : {}),
    ...(hero.weapon ? { equipment: { ...makeHero().equipment, mainHand: { instanceId: `${hero.id}-weapon`, itemId: hero.weapon, itemLevel: 10, powerModelId: "legacy-fixed-v1", rarity: "common" } } } : {}),
    xp: hero.xp ?? 0, activeSkills: hero.skills ?? [], currentHp: hero.hp, currentMana: mana,
    calculatedStats: {
      ...makeHero().calculatedStats, maxHp, hp: maxHp, maxMana: hero.maxMana ?? mana, mana,
      physicalDamage: hero.power, magicDamage: hero.power, physicalDefense: hero.defense ?? 5, magicDefense: hero.defense ?? 5,
      speed: 0, criticalChance: hero.critical ?? 0, dodgeChance: hero.dodge ?? 0,
    },
  });
}

export function resolveReviewFight(id: string, fight: ReviewFight): CanonicalDungeonEncounterRecord {
  const heroes = fight.heroes.map(reviewHero);
  const room = fight.room === "last" ? getDungeonRoomCount(fight.floor) : fight.room ?? 1;
  const heroIds = heroes.map((hero) => hero.id);
  const fallenIds = heroes.filter((hero) => hero.currentHp <= 0).map((hero) => hero.id);
  const progress = createUndercityProgress(heroIds);
  const state: AuthoritativeDungeonState = {
    ...initialTownState(42),
    activeDungeonFloor: fight.floor,
    activeDungeonRoom: room,
    highestFloorReached: fight.floor,
    resources: { ...makeResources({ gold: fight.gold ?? 0 }) },
    buildings: { maison_chef: 0 },
    heroes,
    storedItems: [],
    forgeMaterials: [],
    autoExplore: true,
    ...(fallenIds.length > 0 ? { dungeonProgress: {
      ...progress, expedition: { ...progress.expedition, phase: "running" as const, segmentHeroIds: heroIds, knockedOutHeroIds: fallenIds },
    } } : {}),
    currentEncounter: {
      encounterId: id, kind: "pending", status: "active", dungeonId: "undercity",
      floor: fight.floor, room, participantHeroIds: heroIds,
    },
  };
  // The server names the dungeon once the room is resolved (dungeon-authority.ts).
  return { ...resolveAuthoritativeDungeonEncounter(state, id, seededRng(fight.seed)).encounter, dungeonId: "undercity" } as unknown as CanonicalDungeonEncounterRecord;
}
