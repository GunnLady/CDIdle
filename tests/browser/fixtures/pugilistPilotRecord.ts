import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";

/**
 * Measuring bench, not a review (CDI-159): one action per step at a known time,
 * for the browser tests that read exact animation delays. The turns do not follow
 * the rules of the game; the reviewed fights are in `reviewFights.ts`.
 */
// The resolver's per-target cleave and single-event
// hitResults formats, with mixed criticals and one early area casualty.
export const pugilistPilotRecord: CanonicalDungeonEncounterRecord = {
  encounterId: "cdi-119-pugilist-pilot", dungeonId: "undercity",
  kind: "fight", floor: 3, room: 3, outcome: "victory", roundCount: 1,
  enemy: { id: "rat-pack", name: "Meute des cryptes", hp: 0, maxHp: 93 },
  enemies: [
    { id: "rat-a", name: "Rat des canaux", hp: 0, maxHp: 8, role: "ordinary" },
    { id: "rat-b", name: "Rat galeux", hp: 0, maxHp: 45, role: "protector" },
    { id: "rat-c", name: "Rat pestiféré", hp: 0, maxHp: 40, role: "support" },
  ],
  initialActors: {
    v: 1, b: "rat-pack",
    h: [
      ["sweeper", "Guerrier_Male_2", 100, 100, 100, 100, 0],
      ["earth", "Pugiliste_Male_0", 100, 100, 100, 100, 0],
      ["wind", "Pugiliste_Female_0", 100, 100, 100, 100, 0],
      ["combo", "Pugiliste_Male_2", 100, 100, 100, 100, 0],
    ],
    e: [["a", 8, 8], ["b", 45, 45], ["c", 40, 40]],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "L’escouade prend sa garde." },
    { sequence: 1, type: "hero.skill.damage", round: 1, heroId: "sweeper", heroName: "Milo", monsterId: "rat-a", skillId: "cleaving_strike", skillName: "Frappe circulaire", damageType: "physical", hit: 1, hitCount: 1, damage: 8, announcedDamage: 10, enemyHp: 0, enemyMaxHp: 8, targets: ["e", 0, 1, 2], sourceMana: [100, 76, 100], message: "Milo balaie la meute : le premier rat tombe." },
    { sequence: 2, type: "hero.skill.damage", round: 1, heroId: "sweeper", monsterId: "rat-b", skillId: "cleaving_strike", skillName: "Frappe circulaire", damageType: "physical", hit: 1, hitCount: 1, damage: 10, enemyHp: 35, enemyMaxHp: 45, message: "Le rat galeux reçoit la même frappe." },
    { sequence: 3, type: "hero.skill.damage", round: 1, heroId: "sweeper", monsterId: "rat-c", skillId: "cleaving_strike", skillName: "Frappe circulaire", damageType: "physical", hit: 1, hitCount: 1, damage: 10, enemyHp: 30, enemyMaxHp: 40, message: "Le rat pestiféré reçoit la même frappe." },
    { sequence: 4, type: "hero.skill.damage", round: 1, heroId: "earth", heroName: "Abel", monsterId: "rat-b", skillId: "earthen_fist", skillName: "Poing tellurique", damageType: "earth", damage: 9, enemyHp: 26, enemyMaxHp: 45, sourceMana: [100, 72, 100], message: "Abel frappe au contact." },
    { sequence: 5, type: "hero.skill.damage", round: 1, heroId: "wind", heroName: "Ariane", monsterId: "rat-c", skillId: "zephyr_strike", skillName: "Frappe du zéphyr", damageType: "wind", damage: 30, enemyHp: 0, enemyMaxHp: 40, sourceMana: [100, 70, 100], message: "Ariane élimine le rat pestiféré." },
    { sequence: 6, type: "hero.skill.damage", round: 1, heroId: "combo", heroName: "Nolan", monsterId: "rat-b", skillId: "rapid_combo", skillName: "Combo rapide", damageType: "physical", damage: 26, hitCount: 5, hitResults: [{ hit: 1, damage: 4, critical: false }, { hit: 2, damage: 6, critical: true }, { hit: 3, damage: 4, critical: false }, { hit: 4, damage: 7, critical: true }, { hit: 5, damage: 5, critical: false }], enemyHp: 0, enemyMaxHp: 45, sourceMana: [100, 64, 100], message: "Nolan enchaîne cinq impacts ; le dernier achève la meute." },
    { sequence: 7, type: "encounter.victory", message: "La meute est vaincue." },
  ],
  rewards: { gold: 0, loot: [] },
};

// Same five rolled hits, but only the first two can hit the weakened target.
export const pugilistLethalRecord: CanonicalDungeonEncounterRecord = {
  ...pugilistPilotRecord,
  enemy: { ...pugilistPilotRecord.enemy!, maxHp: 75 },
  enemies: pugilistPilotRecord.enemies!.map((enemy) => enemy.id === "rat-b" ? { ...enemy, maxHp: 27 } : enemy),
  initialActors: { ...pugilistPilotRecord.initialActors!, e: [["a", 8, 8], ["b", 27, 27], ["c", 40, 40]] },
  transcript: pugilistPilotRecord.transcript.map((event) => event.monsterId === "rat-b" ? {
    ...event, enemyMaxHp: 27,
    enemyHp: event.sequence === 2 ? 17 : event.sequence === 4 ? 8 : 0,
    ...(event.sequence === 6 ? { message: "Nolan achève la cible au deuxième impact." } : {}),
  } : event),
};
