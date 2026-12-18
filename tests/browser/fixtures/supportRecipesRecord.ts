import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";

/**
 * CDI-125 review: every status category (power, weakness, protection, taunt,
 * vulnerability) and the soothing song, each cast by its own class, in the
 * event shape the authoritative resolver records (buff/debuff targets and
 * durations, one heal event per healed ally). Guard stance (Novice) is reviewed
 * on the resolver-produced combat (`status-effects=server`).
 */
export const supportRecipesRecord = {
  encounterId: "support-recipes-harness",
  dungeonId: "undercity",
  kind: "fight",
  floor: 3,
  room: 4,
  outcome: "victory",
  roundCount: 4,
  enemy: { id: "rat-pack", name: "Meute des cryptes", hp: 0, maxHp: 100 },
  enemies: [
    { id: "rat-a", name: "Rat des canaux", hp: 0, maxHp: 50, role: "ordinary" },
    { id: "rat-b", name: "Rat galeux", hp: 0, maxHp: 50, role: "ordinary" },
  ],
  initialActors: {
    v: 1,
    h: [
      ["support-aede", "Aède_Female_1", 38, 50, 70, 70, 0],
      ["support-warrior", "Guerrier_Male_1", 70, 70, 40, 40, 0],
      ["support-rogue", "Voleur_Male_1", 41, 55, 40, 40, 0],
      ["support-acolyte", "Acolyte_Male_1", 48, 48, 90, 90, 0],
    ],
    b: "rat-pack",
    e: [["a", 50, 50], ["b", 50, 50]],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "La meute encercle l'escouade." },
    {
      sequence: 1, type: "hero.skill.buff", category: "combat-hero", round: 1,
      heroId: "support-aede", heroName: "Lyra", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "inspiring_song", skillName: "Chant inspirant", durationRounds: 2, targets: ["h", 0, 1, 2, 3],
      sourceMana: [70, 14, 70], message: "Lyra entonne un chant inspirant.",
    },
    {
      sequence: 2, type: "hero.skill.debuff", category: "combat-hero", round: 1,
      heroId: "support-warrior", heroName: "Borin", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "weakening_shout", skillName: "Cri affaiblissant", durationRounds: 2, targets: ["e", 0],
      sourceMana: [40, 24, 40], message: "Borin pousse un cri affaiblissant.",
    },
    {
      sequence: 3, type: "hero.skill.debuff", category: "combat-hero", round: 1,
      heroId: "support-rogue", heroName: "Silas", monsterId: "rat-b", monsterName: "Rat galeux",
      skillId: "blinding_dust", skillName: "Poudre aveuglante", durationRounds: 2, targets: ["e", 1],
      sourceMana: [40, 12, 40], message: "Silas lance une poudre aveuglante.",
    },
    {
      sequence: 4, type: "hero.skill.buff", category: "combat-hero", round: 1,
      heroId: "support-acolyte", heroName: "Abel", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "sacred_barrier", skillName: "Barrière sacrée", durationRounds: 2, targets: ["h", 2],
      sourceMana: [90, 48, 90], message: "Abel dresse une barrière sacrée autour de Silas.",
    },
    {
      sequence: 5, type: "enemy.hit", category: "combat-enemy", round: 1,
      heroId: "support-rogue", heroName: "Silas", monsterId: "rat-a", monsterName: "Rat des canaux",
      damageType: "physical", damage: 5, heroHpBefore: 41, heroHp: 36, heroMaxHp: 55,
      message: "Le rat mord Silas.",
    },
    {
      sequence: 6, type: "hero.skill.buff", category: "combat-hero", round: 2,
      heroId: "support-warrior", heroName: "Borin", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "provocation", skillName: "Provocation", durationRounds: 2, targets: ["h", 1],
      sourceMana: [24, 4, 40], message: "Borin provoque la meute.",
    },
    {
      sequence: 7, type: "hero.skill.debuff", category: "combat-hero", round: 2,
      heroId: "support-acolyte", heroName: "Abel", monsterId: "rat-b", monsterName: "Rat galeux",
      skillId: "holy_mark", skillName: "Marque sacrée", durationRounds: 2, targets: ["e", 1],
      sourceMana: [48, 14, 90], message: "Abel marque le rat galeux.",
    },
    {
      sequence: 8, type: "hero.skill.debuff", category: "combat-hero", round: 2,
      heroId: "support-aede", heroName: "Lyra", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "discordant_chord", skillName: "Accord discordant", durationRounds: 2, targets: ["e", 0, 1],
      sourceMana: [14, 0, 70], message: "Lyra frappe un accord discordant.",
    },
    {
      sequence: 9, type: "enemy.hit", category: "combat-enemy", round: 2,
      heroId: "support-warrior", heroName: "Borin", monsterId: "rat-b", monsterName: "Rat galeux",
      damageType: "physical", damage: 3, heroHpBefore: 70, heroHp: 67, heroMaxHp: 70,
      message: "Le rat galeux mord Borin.",
    },
    {
      sequence: 10, type: "hero.skill.heal", category: "combat-hero", round: 3,
      heroId: "support-aede", heroName: "Lyra", targetHeroId: "support-aede", targetHeroName: "Lyra",
      skillId: "soothing_song", skillName: "Chant apaisant", healing: 6, heroHpBefore: 38, heroHp: 44, heroMaxHp: 50,
      sourceMana: [30, 0, 70], message: "Lyra chante et soigne Lyra de 6 PV.",
    },
    {
      sequence: 11, type: "hero.skill.heal", category: "combat-hero", round: 3,
      heroId: "support-aede", heroName: "Lyra", targetHeroId: "support-warrior", targetHeroName: "Borin",
      skillId: "soothing_song", skillName: "Chant apaisant", healing: 3, heroHpBefore: 67, heroHp: 70, heroMaxHp: 70,
      message: "Lyra chante et soigne Borin de 3 PV.",
    },
    {
      sequence: 12, type: "hero.skill.heal", category: "combat-hero", round: 3,
      heroId: "support-aede", heroName: "Lyra", targetHeroId: "support-rogue", targetHeroName: "Silas",
      skillId: "soothing_song", skillName: "Chant apaisant", healing: 6, heroHpBefore: 36, heroHp: 42, heroMaxHp: 55,
      message: "Lyra chante et soigne Silas de 6 PV.",
    },
    {
      sequence: 13, type: "hero.hit", category: "combat-hero", round: 3,
      heroId: "support-acolyte", heroName: "Abel", monsterId: "rat-a", monsterName: "Rat des canaux",
      damageType: "physical", damage: 50, enemyHp: 0, enemyMaxHp: 50, message: "Abel abat le rat des canaux.",
    },
    {
      sequence: 14, type: "hero.hit", category: "combat-hero", round: 4,
      heroId: "support-rogue", heroName: "Silas", monsterId: "rat-b", monsterName: "Rat galeux",
      damageType: "physical", damage: 50, enemyHp: 0, enemyMaxHp: 50, message: "Silas abat le rat galeux.",
    },
    { sequence: 15, type: "encounter.victory", message: "La meute est vaincue." },
  ],
  rewards: { gold: 0, loot: [] },
} satisfies CanonicalDungeonEncounterRecord;
