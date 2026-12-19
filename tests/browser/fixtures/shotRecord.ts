import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import { elementalRecord } from "./elementalRecord";

/**
 * CDI-121 review: basic, precise, piercing and crippling shots by two archers,
 * then the crossbowman of the escort (hit and dodged bolt), in the event shape
 * of the authoritative resolver. One archer holds a lowered bow on purpose:
 * the shots never depend on the sprite.
 */
const celeste = { category: "combat-hero", heroId: "archer-a", heroName: "Céleste" } as const;
const orel = { category: "combat-hero", heroId: "archer-b", heroName: "Orel" } as const;
const guard = { monsterId: "guard", monsterName: "Brise-lames des passeurs", enemyMaxHp: 70 } as const;
const crossbow = { monsterId: "crossbow", monsterName: "Arbalétrier des passeurs", enemyMaxHp: 55 } as const;
const medic = { monsterId: "medic", monsterName: "Médecin des tunnels", enemyMaxHp: 55 } as const;
const damage = "hero.skill.damage" as const;
const precise = { type: damage, skillId: "precise_shot", skillName: "Tir précis", damageType: "physical" } as const;
const piercing = { type: damage, skillId: "piercing_arrow", skillName: "Flèche perforante", damageType: "physical" } as const;

export const shotRecord = {
  ...elementalRecord,
  encounterId: "shot-harness",
  roundCount: 3,
  initialActors: {
    ...elementalRecord.initialActors,
    h: [
      ["archer-a", "Archer_Female_0", 50, 50, 120, 120, 0],
      ["archer-b", "Archer_Male_2", 52, 52, 120, 120, 0],
    ],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "L'escorte barre le passage." },
    { sequence: 1, type: "hero.hit", ...celeste, round: 1, ...guard, damage: 10, enemyHp: 60, message: "Céleste touche le Brise-lames." },
    { sequence: 2, ...precise, ...orel, round: 1, ...crossbow, damage: 14, enemyHp: 41, sourceMana: [120, 102, 120], message: "Orel décoche un tir précis." },
    { sequence: 3, type: "enemy.hit", category: "combat-enemy", round: 1, heroId: "archer-a", heroName: "Céleste", monsterId: "crossbow", monsterName: crossbow.monsterName,
      damageType: "physical", damage: 8, heroHpBefore: 50, heroHp: 42, heroMaxHp: 50, message: "L'Arbalétrier touche Céleste." },
    { sequence: 4, type: "hero.skill.debuff", ...celeste, round: 2, monsterId: "guard", monsterName: guard.monsterName, skillId: "crippling_shot",
      skillName: "Tir handicapant", durationRounds: 2, targets: ["e", 0], sourceMana: [120, 94, 120], message: "Céleste handicape le Brise-lames." },
    { sequence: 5, ...piercing, ...orel, round: 2, ...guard, damage: 28, enemyHp: 32, sourceMana: [102, 68, 120], message: "Orel décoche une flèche perforante." },
    { sequence: 6, type: "enemy.dodged", category: "combat-enemy", round: 2, heroId: "archer-b", heroName: "Orel", monsterId: "crossbow", monsterName: crossbow.monsterName,
      damageType: "physical", damage: 0, heroHpBefore: 52, heroHp: 52, heroMaxHp: 52, message: "Orel esquive le carreau." },
    { sequence: 7, type: "hero.hit.critical", ...orel, round: 3, ...medic, damage: 22, enemyHp: 33, message: "Orel touche le Médecin en plein coeur." },
    { sequence: 8, ...piercing, ...celeste, round: 3, ...crossbow, damage: 41, enemyHp: 0, sourceMana: [94, 60, 120], message: "Céleste abat l'Arbalétrier." },
    { sequence: 9, type: "encounter.victory", message: "L'escorte est vaincue." },
  ],
} satisfies CanonicalDungeonEncounterRecord;
