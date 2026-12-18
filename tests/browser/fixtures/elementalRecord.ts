import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import { sacredNatureRecord } from "./sacredNatureRecord";

/**
 * CDI-122 review: fire, ice and lightning by three different mages on three
 * targets, then a lethal hit with each by another mage, in the event shape of
 * the authoritative resolver.
 */
const MAGES = [
  { heroId: "mage-a", heroName: "Maëlle" },
  { heroId: "mage-b", heroName: "Orin" },
  { heroId: "mage-c", heroName: "Isaure" },
] as const;
const SPELLS = [
  { skillId: "fire_bolt", skillName: "Trait de feu", damageType: "fire" },
  { skillId: "ice_shard", skillName: "Éclat de glace", damageType: "ice" },
  { skillId: "lightning_bolt", skillName: "Trait de foudre", damageType: "lightning" },
] as const;
const ENEMIES = [
  { monsterId: "guard", monsterName: "Brise-lames des passeurs", hp: 70 },
  { monsterId: "crossbow", monsterName: "Arbalétrier des passeurs", hp: 55 },
  { monsterId: "medic", monsterName: "Médecin des tunnels", hp: 55 },
] as const;
const COSTS = [38, 36, 42];

const casts = [0, 1, 2, 3, 4, 5].map((index) => {
  const { hp, ...enemy } = ENEMIES[index % 3];
  const lethal = index > 2;
  const spell = index % 3;
  const mage = MAGES[lethal ? (spell + 1) % 3 : spell];
  // Second casts start from what the first spell of the same mage left.
  const before = 120 - (lethal ? COSTS[(spell + 1) % 3] : 0);
  return {
    sequence: index + 1, type: "hero.skill.damage" as const, category: "combat-hero" as const, ...mage, round: lethal ? 2 : 1, ...enemy, ...SPELLS[spell],
    damage: lethal ? hp - 30 : 30, enemyHp: lethal ? 0 : hp - 30, enemyMaxHp: hp,
    sourceMana: [before, before - COSTS[spell], 120] as [number, number, number],
    message: `${mage.heroName} lance ${SPELLS[spell].skillName}.`,
  };
});

export const elementalRecord = {
  ...sacredNatureRecord,
  encounterId: "elemental-harness",
  roundCount: 2,
  initialActors: {
    ...sacredNatureRecord.initialActors,
    h: [
      ["mage-a", "Mage_Female_1", 44, 44, 120, 120, 0],
      ["mage-b", "Mage_Male_1", 46, 46, 120, 120, 0],
      ["mage-c", "Mage_Female_2", 42, 42, 120, 120, 0],
    ],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "L'escorte barre le passage." },
    ...casts,
    { sequence: 7, type: "encounter.victory", message: "L'escorte est vaincue." },
  ],
} satisfies CanonicalDungeonEncounterRecord;
