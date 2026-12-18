import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import type { Hero } from "../../../shared/contracts/game";
import {
  resolveAuthoritativeDungeonEncounter,
  type AuthoritativeDungeonState,
} from "../../../shared/domain/authoritative-dungeon";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../../src/domain/encounterSceneProjection";
import { seededRng } from "../../../src/domain/random";
import { initialTownState } from "../../../supabase/functions/game-api/town-authority";
import { makeHero, makeResources } from "../../fixtures/game";

/**
 * CDI-114 review on a real server combat: the authoritative resolver (same code,
 * tactics and seeded RNG as game-api) produces the trace; only transport and
 * persistence are skipped. At floor 35 the resolver draws a single enemy; heroes
 * are sturdy so the fight lasts long enough to
 * show buffs and debuffs starting, expiring and being cast again.
 */
export interface ServerStatusEffectsOptions {
  seed: number;
  floor: number;
  room: number;
  damage: number;
  defense: number;
}

export const SERVER_STATUS_EFFECTS_OPTIONS: ServerStatusEffectsOptions = {
  seed: 9,
  floor: 35,
  room: 1,
  damage: 25,
  defense: 40,
};

function reviewHero(
  options: ServerStatusEffectsOptions,
  overrides: Partial<Hero> & Pick<Hero, "id" | "name" | "classType" | "activeSkills">,
): Hero {
  const base = makeHero();
  return makeHero({
    currentHp: 5_000,
    currentMana: 400,
    ...overrides,
    calculatedStats: {
      ...base.calculatedStats,
      maxHp: 5_000,
      hp: 5_000,
      maxMana: 400,
      mana: 400,
      physicalDamage: options.damage,
      magicDamage: options.damage,
      physicalDefense: options.defense,
      magicDefense: options.defense,
      speed: 5,
      criticalChance: 0,
      dodgeChance: 0,
    },
  });
}

export function createServerStatusEffectsRecord(
  options: ServerStatusEffectsOptions = SERVER_STATUS_EFFECTS_OPTIONS,
): CanonicalDungeonEncounterRecord {
  const heroes = [
    reviewHero(options, { id: "server-novice", name: "Ariane", classType: "Novice", activeSkills: ["guard_stance"] }),
    reviewHero(options, { id: "server-warrior", name: "Borin", classType: "Guerrier", activeSkills: ["weakening_shout"] }),
    reviewHero(options, { id: "server-aede", name: "Lyra", classType: "Aède", activeSkills: ["inspiring_song"] }),
    reviewHero(options, { id: "server-acolyte", name: "Abel", classType: "Acolyte", activeSkills: [] }),
  ];
  const state: AuthoritativeDungeonState = {
    ...initialTownState(42),
    activeDungeonFloor: options.floor,
    activeDungeonRoom: options.room,
    highestFloorReached: options.floor,
    resources: { ...makeResources({ gold: 0 }) },
    buildings: { maison_chef: 0 },
    heroes,
    storedItems: [],
    forgeMaterials: [],
    autoExplore: true,
    currentEncounter: {
      encounterId: "server-status-effects",
      kind: "pending",
      status: "active",
      dungeonId: "undercity",
      floor: options.floor,
      room: options.room,
      participantHeroIds: heroes.map((hero) => hero.id),
    },
  };
  const result = resolveAuthoritativeDungeonEncounter(state, "server-status-effects", seededRng(options.seed));
  return result.encounter as unknown as CanonicalDungeonEncounterRecord;
}

export interface ServerStatusEffectsReview {
  record: CanonicalDungeonEncounterRecord;
  /** One label per playback step, from the projected step summary. */
  labels: string[];
  /** 1-based steps where the projected set of active effects changes. */
  effectChangeSteps: number[];
}

/** Playback labels and effect-change steps for the harness review controls. */
export function createServerStatusEffectsReview(
  options: ServerStatusEffectsOptions = SERVER_STATUS_EFFECTS_OPTIONS,
): ServerStatusEffectsReview {
  return createReaderReview(createServerStatusEffectsRecord(options));
}

/** Reader review of any encounter record (labels and effect-change steps). */
export function createReaderReview(record: CanonicalDungeonEncounterRecord): ServerStatusEffectsReview {
  const timeline = createEncounterSceneTimeline(record);
  const signature = (visibleCount: number) => projectEncounterScene(timeline, { visibleCount, complete: false })
    .activeEffects
    .map((effect) => `${effect.targetId}:${effect.sourceSkillId}:${effect.remainingRounds}`)
    .sort()
    .join("|");
  const effectChangeSteps = timeline.steps.flatMap((_, index) => (
    signature(index + 1) !== signature(index) ? [index + 1] : []
  ));
  return {
    record,
    labels: timeline.steps.map((step) => `${step.round ? `Round ${step.round} · ` : ""}${step.summary}`),
    effectChangeSteps,
  };
}
