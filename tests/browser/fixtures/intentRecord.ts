import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import { resolveAuthoritativeDungeonEncounter, type AuthoritativeDungeonState } from "../../../shared/domain/authoritative-dungeon";
import { getDungeonRoomCount } from "../../../shared/domain/dungeon-progression";
import { seededRng } from "../../../src/domain/random";
import { initialTownState } from "../../../supabase/functions/game-api/town-authority";
import { makeHero, makeResources } from "../../fixtures/game";

/**
 * CDI-126 review on real fights: the authoritative resolver produces the whole
 * trace, so intentions, protections and damage follow the rules of the game.
 * Seeds only choose which fight of the zone is drawn; bosses need none.
 */
interface IntentFight { id: string; label: string; floor: number; room: "last" | number; seed: number; damage: number }
export const INTENT_FIGHTS: readonly IntentFight[] = [
  { id: "vermin-mother", label: "Mère des nuisibles", floor: 10, room: "last", seed: 3, damage: 25 },
  { id: "tribute-collector", label: "Escorte du Collecteur", floor: 20, room: "last", seed: 2, damage: 90 },
  { id: "pipe-slime", label: "Slime des égouts", floor: 8, room: 1, seed: 10, damage: 12 },
  { id: "court-champion", label: "Champion de la Cour", floor: 45, room: 1, seed: 5, damage: 120 },
  { id: "banished-sentinel", label: "Veilleur sans-bannière", floor: 35, room: 1, seed: 21, damage: 70 },
];

export function createIntentRecord(fightId: string | null): CanonicalDungeonEncounterRecord {
  const fight = INTENT_FIGHTS.find(({ id }) => id === fightId) ?? INTENT_FIGHTS[0];
  const base = makeHero();
  const heroes = ([["intent-warrior", "Borin", "Guerrier"], ["intent-archer", "Céleste", "Archer"]] as const).map(([id, name, classType]) => makeHero({
    id, name, classType, activeSkills: [], currentHp: 900, currentMana: 0,
    calculatedStats: {
      ...base.calculatedStats, maxHp: 900, hp: 900, physicalDamage: fight.damage, physicalDefense: 5, magicDefense: 5,
      speed: 0, criticalChance: 0, dodgeChance: 0,
    },
  }));
  const room = fight.room === "last" ? getDungeonRoomCount(fight.floor) : fight.room;
  const state: AuthoritativeDungeonState = {
    ...initialTownState(42),
    activeDungeonFloor: fight.floor,
    activeDungeonRoom: room,
    highestFloorReached: fight.floor,
    resources: { ...makeResources({ gold: 0 }) },
    buildings: { maison_chef: 0 },
    heroes,
    storedItems: [],
    forgeMaterials: [],
    autoExplore: true,
    currentEncounter: {
      encounterId: `intent-${fight.id}`, kind: "pending", status: "active", dungeonId: "undercity",
      floor: fight.floor, room, participantHeroIds: heroes.map((hero) => hero.id),
    },
  };
  const { encounter } = resolveAuthoritativeDungeonEncounter(state, `intent-${fight.id}`, seededRng(fight.seed));
  return encounter as unknown as CanonicalDungeonEncounterRecord;
}
