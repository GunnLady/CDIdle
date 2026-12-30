import type { CanonicalDungeonProgress } from "../../shared/contracts/authoritative";
import type { Hero } from "../../shared/contracts/game";
import { getBuildingUpgradeCost } from "../../shared/data/building-registry";
import { BOSS_ROOM_REQUIRED_HEROES, getBossRoomRequirement, isBossRoomClosed } from "../../shared/domain/dungeon-progression";
import { recruitmentCapacity, recruitmentCost } from "../../shared/domain/hero";

export interface BossRoomView {
  floor: number;
  required: number;
  present: number;
  /** The expedition stands before the closed door. */
  closed: boolean;
  /** What brings the next missing hero. */
  advice: string;
}

/** The next boss room this party is too small to open, announced from the first floor. */
export function createBossRoomView(input: {
  heroes: Hero[];
  dungeonProgress: CanonicalDungeonProgress;
  highestFloorReached: number;
  campLevel: number;
}): BossRoomView | null {
  const { expedition } = input.dungeonProgress;
  const preparing = expedition.phase === "preparing";
  const present = preparing
    ? input.heroes.filter((hero) => hero.isActive && hero.currentHp > 0).length
    : expedition.segmentHeroIds.length;
  const floor = Object.keys(BOSS_ROOM_REQUIRED_HEROES).map(Number).sort((left, right) => left - right)
    .find((entry) => entry >= expedition.floor && present < getBossRoomRequirement(entry, input.highestFloorReached));
  if (floor === undefined) return null;
  const closed = isBossRoomClosed({ ...expedition, highestFloorReached: input.highestFloorReached, heroCount: present });
  return { floor, required: BOSS_ROOM_REQUIRED_HEROES[floor]!, present, closed, advice: describeNextHero(input, present) };
}

function describeNextHero(input: { heroes: Hero[]; campLevel: number }, present: number): string {
  const owned = input.heroes.length;
  if (owned > present) return "Un héros attend au campement : ajoutez-le à l’équipe.";
  const recruit = `recrutez un héros (${recruitmentCost(owned)} or)`;
  if (input.campLevel >= 1 && owned < recruitmentCapacity(input.campLevel)) return `En ville, ${recruit}.`;
  const { gold } = getBuildingUpgradeCost("guilde", input.campLevel);
  return `En ville, améliorez le Campement au niveau ${input.campLevel + 1} (${gold} or et des matériaux), puis ${recruit}.`;
}
