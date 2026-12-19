import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import { elementalRecord } from "./elementalRecord";

/**
 * CDI-120 review: each creature of a pack hits once, then one attack is dodged, one
 * hits and one is lethal, in the event shape of the authoritative resolver.
 * Enemies never land critical hits.
 */
interface CreaturePack { id: string; label: string; members: ReadonlyArray<readonly [key: string, name: string]> }
export const CREATURE_PACKS: readonly CreaturePack[] = [
  { id: "water-parasites", label: "Lamproie, crabe et anguille", members: [["a", "Lamproie de vase"], ["b", "Crabe des vannes"], ["c", "Anguille des fosses noires"]] },
  { id: "rat-pack", label: "Rats", members: [["a", "Rat des canaux"], ["b", "Rat galeux"], ["c", "Rat pestiféré"]] },
  { id: "beetle-swarm", label: "Cafards", members: [["a", "Cafard charognard"], ["b", "Cafard noir des égouts"], ["c", "Cafard des conduits"]] },
  { id: "colossal-rat", label: "Rat colossal", members: [["a", "Rat colossal"]] },
  { id: "hound-handler", label: "Molosse", members: [["a", "Molosse brise-chaîne"]] },
  { id: "cistern-leeches", label: "Sangsues", members: [["a", "Sangsue blême"], ["b", "Sangsue cuirassée"]] },
  { id: "vermin-mother", label: "Mère des nuisibles", members: [["a", "La Mère des nuisibles"]] },
  { id: "court-vermin", label: "Vermine de la Cour", members: [["a", "Rat de la Cour"], ["b", "Dévoreur des oubliettes"]] },
  { id: "pipe-slime", label: "Slime vert", members: [["a", "Slime des égouts"]] },
  { id: "reservoir-slime", label: "Slime bleu", members: [["a", "Slime des eaux mortes"]] },
];

const HEROES = [["creature-warrior", "Borin"], ["creature-archer", "Céleste"], ["creature-mage", "Maëlle"]] as const;

export function createCreatureRecord(packId: string | null): CanonicalDungeonEncounterRecord {
  const pack = CREATURE_PACKS.find(({ id }) => id === packId) ?? CREATURE_PACKS[0];
  const hp = [60, 50, 40];
  const steps = [...pack.members.map((_, index) => ({ member: index, hero: index % 3, kind: "hit" as const })),
    { member: 0, hero: 1, kind: "dodged" as const }, { member: pack.members.length - 1, hero: 0, kind: "hit" as const },
    { member: 0, hero: 2, kind: "lethal" as const }];
  return {
    ...elementalRecord,
    encounterId: `creature-${pack.id}-harness`,
    roundCount: 2,
    enemy: { id: pack.id, name: pack.label, hp: 60, maxHp: 60 },
    enemies: pack.members.map(([key, name]) => ({ id: key, name, hp: 60, maxHp: 60, role: "ordinary" as const })),
    initialActors: {
      v: 1,
      h: [["creature-warrior", "Guerrier_Male_1", 60, 60, 20, 20, 0], ["creature-archer", "Archer_Female_0", 50, 50, 20, 20, 0], ["creature-mage", "Mage_Female_1", 40, 40, 60, 60, 0]],
      b: pack.id,
      e: pack.members.map(([key]) => [key, 60, 60]),
    },
    transcript: [
      { sequence: 0, type: "encounter.started", message: `${pack.label} : combat.` },
      ...steps.map(({ member, hero, kind }, index) => {
        const [monsterId, monsterName] = pack.members[member];
        const [heroId, heroName] = HEROES[hero];
        const before = hp[hero];
        const damage = kind === "dodged" ? 0 : kind === "lethal" ? before : 7;
        hp[hero] = before - damage;
        return {
          sequence: index + 1,
          type: kind === "dodged" ? "enemy.dodged" as const : kind === "lethal" ? "hero.defeated" as const : "enemy.hit" as const,
          category: "combat-enemy" as const, round: index < pack.members.length ? 1 : 2,
          heroId, heroName, monsterId, monsterName, damageType: "physical" as const, damage,
          heroHpBefore: before, heroHp: hp[hero], heroMaxHp: [60, 50, 40][hero],
          message: kind === "dodged" ? `${heroName} esquive ${monsterName}.` : `${monsterName} touche ${heroName}.`,
        };
      }),
    ],
  };
}
