import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";

/**
 * Measuring bench, not a review (CDI-159): one action per step at a known time,
 * for the browser tests that read exact animation delays. The turns do not follow
 * the rules of the game; the reviewed fights are in `reviewFights.ts`.
 */
export const contactFamiliesLethalRecord: CanonicalDungeonEncounterRecord = {
  encounterId: "cdi-118-contact-families",
  dungeonId: "undercity",
  kind: "fight", floor: 3, room: 3, outcome: "victory", roundCount: 4,
  enemy: { id: "rat-pack", name: "Meute des cryptes", hp: 0, maxHp: 120 },
  enemies: [
    { id: "rat-a", name: "Rat des canaux", hp: 0, maxHp: 40, role: "ordinary" },
    { id: "rat-b", name: "Rat galeux", hp: 0, maxHp: 40, role: "protector" },
    { id: "rat-c", name: "Rat pestiféré", hp: 0, maxHp: 40, role: "support" },
  ],
  initialActors: {
    v: 1, b: "rat-pack",
    h: [
      ["ariane", "Novice_Male_0", 100, 100, 30, 30, 0],
      ["mage-history", "Guerrier_Male_2", 100, 100, 100, 100, 0],
      ["archer-history", "Voleur_Male_3", 100, 100, 100, 100, 0],
      ["acolyte-history", "Voleur_Male_4", 100, 100, 100, 100, 0],
    ],
    e: [["a", 40, 40], ["b", 40, 40], ["c", 40, 40]],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "L’escouade prend sa garde." },
    { sequence: 1, type: "hero.hit", round: 1, heroId: "ariane", monsterId: "rat-a", damage: 6, enemyHp: 34, enemyMaxHp: 40, message: "Ariane · taille légère." },
    { sequence: 2, type: "hero.hit", round: 1, heroId: "mage-history", monsterId: "rat-b", damage: 6, enemyHp: 34, enemyMaxHp: 40, message: "Milo · arme lourde." },
    { sequence: 3, type: "hero.hit", round: 1, heroId: "archer-history", monsterId: "rat-c", damage: 6, enemyHp: 34, enemyMaxHp: 40, message: "Céleste · estoc." },
    { sequence: 4, type: "hero.skill.damage", round: 2, heroId: "mage-history", monsterId: "rat-b", skillId: "heavy_blow", skillName: "Frappe lourde", damageType: "physical", damage: 12, critical: true, enemyHp: 22, enemyMaxHp: 40, sourceMana: [100, 86, 100], message: "Milo · frappe lourde critique." },
    { sequence: 5, type: "enemy.dodged", round: 2, heroId: "archer-history", monsterId: "rat-a", message: "Céleste esquive." },
    { sequence: 6, type: "hero.skill.damage", round: 2, heroId: "archer-history", monsterId: "rat-c", skillId: "quick_shiv", skillName: "Surin rapide", damageType: "physical", damage: 5, enemyHp: 29, enemyMaxHp: 40, sourceMana: [100, 84, 100], message: "Céleste · surin rapide." },
    { sequence: 7, type: "hero.skill.damage", round: 2, heroId: "acolyte-history", monsterId: "rat-a", skillId: "double_cut", skillName: "Double entaille", damageType: "physical", damage: 10, hitCount: 2, hitResults: [{ hit: 1, damage: 4, critical: false }, { hit: 2, damage: 6, critical: true }], enemyHp: 24, enemyMaxHp: 40, sourceMana: [100, 68, 100], message: "Abel · deux impacts, le second critique." },
    { sequence: 8, type: "hero.hit", round: 3, heroId: "ariane", monsterId: "rat-a", damage: 20, enemyHp: 4, enemyMaxHp: 40, message: "Ariane affaiblit le rat des canaux." },
    // Like the real resolver, keep the second rolled hit even though the first kills.
    { sequence: 9, type: "hero.skill.damage", round: 3, heroId: "acolyte-history", monsterId: "rat-a", skillId: "double_cut", skillName: "Double entaille", damageType: "physical", damage: 8, hitCount: 2, hitResults: [{ hit: 1, damage: 4, critical: false }, { hit: 2, damage: 4, critical: false }], enemyHp: 0, enemyMaxHp: 40, sourceMana: [68, 36, 100], message: "Abel · premier coup létal, aucun second impact visible." },
    { sequence: 10, type: "enemy.hit", round: 3, monsterId: "rat-b", targetHeroId: "mage-history", damage: 3, heroHpBefore: 100, heroHp: 97, heroMaxHp: 100, message: "Le rat galeux riposte ; deux ennemis restent vivants." },
    { sequence: 11, type: "hero.skill.damage", round: 4, heroId: "mage-history", monsterId: "rat-b", skillId: "heavy_blow", skillName: "Frappe lourde", damageType: "physical", damage: 22, enemyHp: 0, enemyMaxHp: 40, sourceMana: [86, 72, 100], message: "Milo élimine le rat galeux." },
    { sequence: 12, type: "hero.skill.damage", round: 4, heroId: "archer-history", monsterId: "rat-c", skillId: "quick_shiv", skillName: "Surin rapide", damageType: "physical", damage: 29, enemyHp: 0, enemyMaxHp: 40, sourceMana: [84, 68, 100], message: "Céleste élimine le dernier rat." },
    { sequence: 13, type: "encounter.victory", message: "L’escouade a vaincu la meute." },
  ],
  rewards: { gold: 0, loot: [] },
};

// The default demonstration casts Double entaille once. Keep the interrupted
// second cast in a separate regression scenario, selected with contact-lethal=1.
export const contactFamiliesRecord: CanonicalDungeonEncounterRecord = {
  ...contactFamiliesLethalRecord,
  transcript: contactFamiliesLethalRecord.transcript.map((event) => event.sequence === 9 ? {
    sequence: 9, type: "hero.hit", round: 3, heroId: "ariane", monsterId: "rat-a",
    damage: 4, enemyHp: 0, enemyMaxHp: 40, message: "Ariane achève le rat des canaux.",
  } : event),
};
