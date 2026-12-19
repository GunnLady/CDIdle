import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import { elementalRecord } from "./elementalRecord";

/**
 * CDI-123 review: water, stone and wind by a mage, then the four artificer
 * skills, in the event shape of the authoritative resolver (one flame thrower
 * event per reached enemy, targets declared on the first one). The last jet
 * is lethal for two enemies and does not reach the one already down.
 */
const mage = { category: "combat-hero", heroId: "mage-a", heroName: "Maëlle" } as const;
const gunner = { category: "combat-hero", heroId: "artificer-a", heroName: "Roxane" } as const;
const trapper = { category: "combat-hero", heroId: "artificer-b", heroName: "Anselme" } as const;
const guard = { monsterId: "guard", monsterName: "Brise-lames des passeurs", enemyMaxHp: 70 } as const;
const crossbow = { monsterId: "crossbow", monsterName: "Arbalétrier des passeurs", enemyMaxHp: 55 } as const;
const medic = { monsterId: "medic", monsterName: "Médecin des tunnels", enemyMaxHp: 55 } as const;
const damage = "hero.skill.damage" as const;
const flames = { type: damage, ...gunner, skillId: "flame_thrower", skillName: "Lance-flammes", damageType: "fire", hit: 1, hitCount: 1 } as const;

export const deviceRecord = {
  ...elementalRecord,
  encounterId: "device-harness",
  roundCount: 4,
  initialActors: {
    ...elementalRecord.initialActors,
    h: [
      ["artificer-a", "Artificier_Female_1", 50, 50, 120, 120, 0],
      ["mage-a", "Mage_Female_1", 44, 44, 120, 120, 0],
      ["artificer-b", "Artificier_Male_3", 52, 52, 120, 120, 0],
    ],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "L'escorte barre le passage." },
    { sequence: 1, type: damage, ...mage, round: 1, ...guard, skillId: "water_lance", skillName: "Lance d’eau", damageType: "water",
      damage: 20, enemyHp: 50, sourceMana: [120, 86, 120], message: "Maëlle lance Lance d’eau." },
    { sequence: 2, ...flames, round: 1, ...guard, damage: 12, enemyHp: 38, targets: ["e", 0, 1, 2], sourceMana: [120, 82, 120],
      message: "Roxane enflamme le Brise-lames." },
    { sequence: 3, ...flames, round: 1, ...crossbow, damage: 14, enemyHp: 41, message: "Roxane enflamme l'Arbalétrier." },
    { sequence: 4, ...flames, round: 1, ...medic, damage: 15, enemyHp: 40, message: "Roxane enflamme le Médecin." },
    { sequence: 5, type: "hero.skill.debuff", ...trapper, round: 1, monsterId: "medic", monsterName: medic.monsterName,
      skillId: "static_trap", skillName: "Piège statique", durationRounds: 2, targets: ["e", 2], sourceMana: [120, 82, 120],
      message: "Anselme déclenche un piège statique." },
    { sequence: 6, type: damage, ...mage, round: 2, ...crossbow, skillId: "stone_spike", skillName: "Pointe de pierre", damageType: "earth",
      damage: 21, enemyHp: 20, sourceMana: [86, 50, 120], message: "Maëlle lance Pointe de pierre." },
    { sequence: 7, type: damage, ...trapper, round: 2, ...guard, skillId: "lightning_arc", skillName: "Arc électrique", damageType: "lightning",
      damage: 18, enemyHp: 20, sourceMana: [82, 48, 120], message: "Anselme libère un arc électrique." },
    { sequence: 8, type: "hero.skill.buff", ...gunner, round: 2, monsterId: "guard", monsterName: guard.monsterName,
      skillId: "overcharged_core", skillName: "Noyau surchargé", durationRounds: 2, targets: ["h", 2], sourceMana: [82, 42, 120],
      message: "Roxane surcharge l'arme d'Anselme." },
    { sequence: 9, type: damage, ...mage, round: 3, ...medic, skillId: "wind_blade", skillName: "Lame de vent", damageType: "wind",
      damage: 18, enemyHp: 22, sourceMana: [50, 20, 120], message: "Maëlle lance Lame de vent." },
    { sequence: 10, type: damage, ...trapper, round: 3, ...crossbow, skillId: "lightning_arc", skillName: "Arc électrique", damageType: "lightning",
      damage: 20, enemyHp: 0, sourceMana: [48, 14, 120], message: "Anselme libère un arc électrique." },
    { sequence: 11, ...flames, round: 4, ...guard, damage: 20, enemyHp: 0, targets: ["e", 0, 2], sourceMana: [42, 2, 120],
      message: "Roxane enflamme le Brise-lames." },
    { sequence: 12, ...flames, round: 4, ...medic, damage: 22, enemyHp: 0, message: "Roxane enflamme le Médecin." },
    { sequence: 13, type: "encounter.victory", message: "L'escorte est vaincue." },
  ],
} satisfies CanonicalDungeonEncounterRecord;
