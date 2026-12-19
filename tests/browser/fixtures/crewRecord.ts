import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import { UNDERCITY_ZONES, type UndercityEncounterBlueprint } from "../../../shared/domain/undercity";

/** Every formation of the Undercity, to judge one effect on small, large, low or tall enemies. */
export const CREWS: readonly UndercityEncounterBlueprint[] = UNDERCITY_ZONES.flatMap((zone) => [...zone.encounters, zone.elite, zone.boss]);

const ATTACKS = [
  ["mage", "fire_bolt", "fire"], ["mage", "ice_shard", "ice"], ["mage", "lightning_bolt", "lightning"], ["mage", "water_lance", "water"],
  ["mage", "stone_spike", "earth"], ["mage", "wind_blade", "wind"], ["gunner", "lightning_arc", "lightning"],
  ["archer", "precise_shot", "physical"], ["archer", "piercing_arrow", "physical"],
] as const;

/**
 * Not a fight: a bench that shows one attack at a time on any formation, by the
 * given portraits. Who acts and when is reviewed on `reviewFights.ts`.
 */
export function createCrewRecord(crew: UndercityEncounterBlueprint, mage: string, gunner: string, archer: string): CanonicalDungeonEncounterRecord {
  const enemies = crew.members.map((member) => ({ id: `crew-${member.key}`, name: member.name, hp: 900, maxHp: 900 }));
  const hit = { type: "hero.skill.damage" as const, category: "combat-hero" as const, round: 1, damage: 10 };
  const life = enemies.map((enemy) => enemy.maxHp);
  const strike = (index: number) => ({ monsterId: enemies[index].id, monsterName: enemies[index].name, enemyMaxHp: 900, enemyHp: (life[index] -= 10) });
  const transcript: CanonicalDungeonEncounterRecord["transcript"] = [
    { sequence: 0, type: "encounter.started", message: crew.name },
    ...ATTACKS.map(([hero, skillId, damageType], index) => ({
      sequence: index + 1, ...hit, heroId: hero, heroName: hero, skillId, skillName: skillId, damageType, ...strike(index % enemies.length), message: skillId,
    })),
    ...enemies.map((_, index) => ({
      sequence: ATTACKS.length + 1 + index, ...hit, heroId: "gunner", heroName: "gunner", skillId: "flame_thrower", skillName: "flame_thrower", damageType: "fire" as const,
      hit: 1, hitCount: 1, ...strike(index), ...(index === 0 ? { targets: ["e", ...enemies.map((__, slot) => slot)] as ["e", ...number[]] } : {}), message: "flame_thrower",
    })),
  ];
  return {
    encounterId: `crew-${crew.id}`, dungeonId: "undercity", kind: "fight", floor: 1, room: 1, outcome: "victory", roundCount: 1,
    enemy: { id: crew.id, name: crew.name, hp: 900, maxHp: 900 }, enemies, transcript, rewards: { gold: 0, loot: [] },
    initialActors: {
      v: 1, b: crew.id, e: crew.members.map((member) => [member.key, 900, 900] as [string, number, number]),
      h: [["gunner", gunner, 50, 50, 120, 120, 0], ["mage", mage, 44, 44, 120, 120, 0], ["archer", archer, 50, 50, 120, 120, 0]],
    },
  };
}
