import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";

/**
 * CDI-124 review: the eight sacred and natural hero skills and an enemy medic
 * healing an ally, in the event shape recorded by the authoritative resolver.
 * Heals cover an ally, oneself and a heal capped by the maximum.
 */
const hero = (index: 0 | 1 | 2) => [
  { heroId: "sacred-acolyte", heroName: "Abel" },
  { heroId: "sacred-druid", heroName: "Sylve" },
  { heroId: "sacred-warrior", heroName: "Borin" },
][index];
const enemy = (index: 0 | 1 | 2) => [
  { monsterId: "guard", monsterName: "Brise-lames des passeurs" },
  { monsterId: "crossbow", monsterName: "Arbalétrier des passeurs" },
  { monsterId: "medic", monsterName: "Médecin des tunnels" },
][index];
const cast = { category: "combat-hero" } as const;

export const sacredNatureRecord = {
  encounterId: "sacred-nature-harness",
  dungeonId: "undercity",
  kind: "fight",
  floor: 12,
  room: 2,
  outcome: "victory",
  roundCount: 4,
  enemy: { id: "smuggler-escort", name: "Escorte des passeurs", hp: 0, maxHp: 180 },
  enemies: [
    { id: "guard", name: "Brise-lames des passeurs", hp: 0, maxHp: 70, role: "protector" },
    { id: "crossbow", name: "Arbalétrier des passeurs", hp: 0, maxHp: 55, role: "ranged" },
    { id: "medic", name: "Médecin des tunnels", hp: 0, maxHp: 55, role: "support" },
  ],
  initialActors: {
    v: 1,
    h: [
      ["sacred-acolyte", "Acolyte_Male_1", 40, 48, 200, 200, 0],
      ["sacred-druid", "Druide_Female_1", 30, 52, 200, 200, 0],
      ["sacred-warrior", "Guerrier_Male_1", 35, 70, 40, 40, 0],
    ],
    b: "smuggler-escort",
    e: [["a", 70, 70], ["b", 55, 55], ["c", 55, 55]],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "L'escorte barre le passage." },
    { sequence: 1, type: "hero.skill.heal", ...cast, round: 1, ...hero(0), targetHeroId: "sacred-warrior", targetHeroName: "Borin",
      skillId: "minor_heal", skillName: "Soin mineur", healing: 14, heroHpBefore: 35, heroHp: 49, heroMaxHp: 70,
      sourceMana: [200, 176, 200], message: "Abel soigne Borin." },
    { sequence: 2, type: "hero.skill.heal", ...cast, round: 1, ...hero(1), targetHeroId: "sacred-druid", targetHeroName: "Sylve",
      skillId: "wild_regrowth", skillName: "Repousse sauvage", healing: 15, heroHpBefore: 30, heroHp: 45, heroMaxHp: 52,
      sourceMana: [200, 164, 200], message: "Sylve se soigne." },
    { sequence: 3, type: "hero.skill.damage", ...cast, round: 1, ...hero(0), ...enemy(0),
      skillId: "holy_smite", skillName: "Châtiment sacré", damageType: "holy", damage: 22, enemyHp: 48, enemyMaxHp: 70,
      sourceMana: [176, 148, 200], message: "Abel châtie le brise-lames." },
    { sequence: 4, type: "enemy.support", category: "combat-enemy", round: 1, ...enemy(2),
      targetMonsterId: "guard", targetMonsterName: "Brise-lames des passeurs", healing: 5, enemyHp: 53, enemyMaxHp: 70,
      message: "Le médecin panse le brise-lames." },
    { sequence: 5, type: "hero.skill.buff", ...cast, round: 2, ...hero(0), ...enemy(0),
      skillId: "sacred_barrier", skillName: "Barrière sacrée", durationRounds: 2, targets: ["h", 2],
      sourceMana: [148, 106, 200], message: "Abel protège Borin." },
    { sequence: 6, type: "hero.skill.debuff", ...cast, round: 2, ...hero(1), ...enemy(1),
      skillId: "thorn_grasp", skillName: "Étreinte de ronces", durationRounds: 2, targets: ["e", 1],
      sourceMana: [164, 130, 200], message: "Sylve entrave l'arbalétrier." },
    { sequence: 7, type: "hero.skill.debuff", ...cast, round: 2, ...hero(0), ...enemy(1),
      skillId: "holy_mark", skillName: "Marque sacrée", durationRounds: 2, targets: ["e", 1],
      sourceMana: [106, 72, 200], message: "Abel marque l'arbalétrier." },
    { sequence: 8, type: "hero.skill.buff", ...cast, round: 2, ...hero(1), ...enemy(1),
      skillId: "barkskin", skillName: "Peau d'écorce", durationRounds: 2, targets: ["h", 1],
      sourceMana: [130, 96, 200], message: "Sylve durcit sa peau." },
    { sequence: 9, type: "hero.skill.buff", ...cast, round: 3, ...hero(0), ...enemy(1),
      skillId: "benediction", skillName: "Bénédiction", durationRounds: 2, targets: ["h", 2],
      sourceMana: [72, 30, 200], message: "Abel bénit Borin." },
    { sequence: 10, type: "hero.skill.heal", ...cast, round: 3, ...hero(1), targetHeroId: "sacred-acolyte", targetHeroName: "Abel",
      skillId: "wild_regrowth", skillName: "Repousse sauvage", healing: 8, heroHpBefore: 40, heroHp: 48, heroMaxHp: 48,
      sourceMana: [96, 60, 200], message: "Sylve soigne Abel." },
    { sequence: 11, type: "hero.skill.damage", ...cast, round: 4, ...hero(0), ...enemy(2),
      skillId: "holy_smite", skillName: "Châtiment sacré", damageType: "holy", damage: 55, enemyHp: 0, enemyMaxHp: 55,
      sourceMana: [30, 2, 200], message: "Abel terrasse le médecin." },
    { sequence: 12, type: "encounter.victory", message: "L'escorte est vaincue." },
  ],
  rewards: { gold: 0, loot: [] },
} satisfies CanonicalDungeonEncounterRecord;
