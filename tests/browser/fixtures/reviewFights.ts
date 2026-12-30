import type { CanonicalDungeonEncounterRecord } from "../../../shared/contracts/authoritative";
import { resolveReviewFight, type ReviewFight } from "./resolverRecord";

/**
 * Fights of the combat reviews (CDI-159). Each one is resolved by the game; the
 * seed and the party only choose a short fight where `shows` really happens.
 * `tests/unit/reviewFights.test.ts` fails when a fight stops showing it, for
 * instance after a balance change: pick another seed or party, never edit a trace.
 */
export interface ReviewFightEntry extends ReviewFight {
  id: string;
  label: string;
  /** Enemy formation the resolver must draw, or the kind of room when nobody fights. */
  formation: string;
  /** Skills, or event types for basic attacks, that must happen. */
  shows: readonly string[];
}
interface Review { title: string; fights: readonly ReviewFightEntry[] }

const creatures = (id: string, label: string, floor: number, room: number | "last", seed: number, power: number, weak: number): ReviewFightEntry => ({
  id, label, formation: id, shows: ["enemy.hit"], floor, room, seed, heroes: [
    { id: "creature-warrior", name: "Borin", classType: "Guerrier", portrait: 1, hp: 900, power },
    { id: "creature-archer", name: "Céleste", classType: "Archer", gender: "Female", portrait: 0, hp: 900, power, dodge: 30 },
    { id: "creature-mage", name: "Maëlle", classType: "Mage", gender: "Female", portrait: 1, hp: weak, power },
  ],
});
const intents = (id: string, label: string, floor: number, room: number | "last", seed: number, power: number): ReviewFightEntry => ({
  id, label, formation: id, shows: ["enemy.intent"], floor, room, seed, heroes: [
    { id: "intent-warrior", name: "Borin", classType: "Guerrier", portrait: 1, hp: 900, mana: 0, power },
    { id: "intent-archer", name: "Céleste", classType: "Archer", gender: "Female", portrait: 0, hp: 900, mana: 0, power },
  ],
});
const riddle = (id: string, label: string, seed: number, shows: readonly string[]): ReviewFightEntry => ({
  id, label, formation: "enigma", shows, floor: 3, room: 2, seed, heroes: ([
    ["riddle-warrior", "Borin", "Guerrier", "Male", 1, 5], ["riddle-archer", "Céleste", "Archer", "Female", 0, 5],
    ["riddle-mage", "Maëlle", "Mage", "Female", 1, 9], ["riddle-acolyte", "Abel", "Acolyte", "Male", 1, 5],
  ] as const).map(([hero, name, classType, gender, portrait, int]) => ({
    id: hero, name, classType, gender, portrait, hp: 240, maxHp: 300, mana: 150, maxMana: 200, power: 20, stats: { int, wiz: 5, luk: 5 },
  })),
});
const trap = (id: string, label: string, seed: number, shows: readonly string[]): ReviewFightEntry => ({
  id, label, formation: "trap", shows, floor: 3, room: 2, seed, heroes: ([
    ["trap-warrior", "Borin", "Guerrier", 1, 5], ["trap-rogue", "Silas", "Voleur", 1, 9],
    ["trap-mage", "Maëlle", "Mage", 1, 5], ["trap-acolyte", "Abel", "Acolyte", 1, 5],
  ] as const).map(([hero, name, classType, portrait, agi]) => ({
    id: hero, name, classType, gender: classType === "Mage" ? "Female" : "Male", portrait, hp: 240, maxHp: 300, mana: 150, maxMana: 200, power: 20, stats: { agi, dex: 5, luk: 5 },
  })),
});
const ambush = (id: string, label: string, seed: number, shows: readonly string[]): ReviewFightEntry => {
  const room = trap(id, label, seed, shows);
  return { ...room, formation: "ambush", heroes: room.heroes.map((hero) => ({ ...hero, id: hero.id.replace("trap", "ambush") })) };
};
/** The altar is worked with dexterity or wisdom: here, by the mage. */
const ritual = (id: string, label: string, seed: number, shows: readonly string[]): ReviewFightEntry => {
  const room = trap(id, label, seed, shows);
  return { ...room, formation: "ritual", heroes: room.heroes.map((hero) => ({
    ...hero, id: hero.id.replace("trap", "ritual"), stats: { wiz: hero.classType === "Mage" ? 9 : 5, dex: 5, luk: 5 },
  })) };
};
/** The wall is forced with strength or agility: here, by the warrior. */
const obstacle = (id: string, label: string, seed: number, shows: readonly string[]): ReviewFightEntry => {
  const room = trap(id, label, seed, shows);
  return { ...room, formation: "obstacle", heroes: room.heroes.map((hero) => ({
    ...hero, id: hero.id.replace("trap", "obstacle"), stats: { str: hero.classType === "Guerrier" ? 9 : 5, agi: 5, luk: 5 },
  })) };
};
/** The deal is struck with wisdom or luck: here, by the acolyte. */
const negotiation = (id: string, label: string, seed: number, gold: number, shows: readonly string[]): ReviewFightEntry => {
  const room = trap(id, label, seed, shows);
  return { ...room, gold, formation: "negotiation", heroes: room.heroes.map((hero) => ({
    ...hero, id: hero.id.replace("trap", "negotiation"), stats: { wiz: hero.classType === "Acolyte" ? 9 : 5, luk: 5 },
  })) };
};
/** A quiet room with one hero down, one at full health and two in between. */
const quietRoom = (formation: "treasure" | "rest", id: string, label: string, seed: number, shows: readonly string[]): ReviewFightEntry => ({
  id, label, formation, shows, floor: 8, room: 2, seed, heroes: [
    { id: "quiet-druid", name: "Ariane", classType: "Druide", gender: "Female", portrait: 0, hp: 90, maxHp: 240, mana: 60, maxMana: 200, power: 20 },
    { id: "quiet-mage", name: "Milo", classType: "Mage", gender: "Male", portrait: 2, hp: 0, maxHp: 160, mana: 0, maxMana: 240, power: 20 },
    { id: "quiet-archer", name: "Céleste", classType: "Archer", gender: "Female", portrait: 7, hp: 200, maxHp: 200, mana: 120, maxMana: 120, power: 20 },
    { id: "quiet-acolyte", name: "Abel", classType: "Acolyte", gender: "Male", portrait: 1, hp: 195, maxHp: 200, mana: 100, maxMana: 220, power: 20 },
  ],
});
/** Enemies that fight with a weapon or bare hands. */
const armed = (...fight: Parameters<typeof intents>): ReviewFightEntry => ({ ...intents(...fight), shows: ["enemy.hit"] });

/** Heroes who only use the weapon they carry (CDI-162). */
const weapons = (id: string, label: string, formation: string, floor: number, seed: number, party: readonly (readonly [string, string, ReviewFight["heroes"][number]["classType"], "Male" | "Female", string])[]): ReviewFightEntry => ({
  id, label, formation, shows: ["hero.hit"], floor, room: 1, seed, heroes: party.map(([hero, name, classType, gender, weapon]) => ({
    id: hero, name, classType, gender, portrait: 1, weapon, hp: 900, mana: 0, power: 4, defense: 12,
  })),
});
const MELEE_PARTY = [
  ["weapon-sword", "Borin", "Guerrier", "Male", "basic_sword"], ["weapon-dagger", "Silas", "Voleur", "Male", "basic_dagger"],
  ["weapon-mace", "Abel", "Acolyte", "Male", "basic_mace"],
] as const;
const RANGED_PARTY = [
  ["weapon-staff", "Maëlle", "Mage", "Female", "basic_staff"], ["weapon-bow", "Céleste", "Archer", "Female", "basic_shortbow"],
  ["weapon-rifle", "Tilda", "Artificier", "Female", "basic_rifle"], ["weapon-lute", "Lior", "Aède", "Male", "basic_lute"],
] as const;

export const COMBAT_REVIEWS = {
  /** CDI-124. */
  sacred: { title: "Soins, sacré et nature", fights: [
    { id: "heals", label: "Soins et châtiment", formation: "smuggler-escort", shows: ["minor_heal", "wild_regrowth", "holy_smite", "enemy.support"],
      floor: 14, room: 1, seed: 553, heroes: [
        { id: "sacred-acolyte", name: "Abel", classType: "Acolyte", gender: "Male", portrait: 1, skills: ["minor_heal", "holy_smite"], hp: 30, maxHp: 49, mana: 400, power: 10, defense: 4, critical: 30, dodge: 10 },
        { id: "sacred-druid", name: "Sylve", classType: "Druide", gender: "Female", portrait: 1, skills: ["wild_regrowth"], hp: 230, maxHp: 656, mana: 120, power: 62, defense: 25, critical: 0, dodge: 25 },
        { id: "sacred-warrior", name: "Borin", classType: "Guerrier", gender: "Male", portrait: 1, hp: 49, maxHp: 49, mana: 200, power: 27, defense: 25, critical: 30, dodge: 0 },
      ] },
    { id: "states", label: "Barrière, ronces, écorce, bénédiction", formation: "reservoir-slime", shows: ["sacred_barrier", "thorn_grasp", "barkskin", "benediction"],
      floor: 25, room: 1, seed: 44, heroes: [
        { id: "sacred-acolyte", name: "Abel", classType: "Acolyte", gender: "Male", portrait: 1, skills: ["holy_mark", "sacred_barrier", "benediction"], hp: 31, maxHp: 89, mana: 400, power: 8, defense: 0, critical: 30, dodge: 25 },
        { id: "sacred-druid", name: "Sylve", classType: "Druide", gender: "Female", portrait: 1, skills: ["thorn_grasp", "barkskin"], hp: 475, maxHp: 475, mana: 200, power: 11, defense: 3, critical: 0, dodge: 10 },
        { id: "sacred-acolyte-b", name: "Mahaut", classType: "Acolyte", gender: "Female", portrait: 2, skills: ["benediction"], hp: 166, maxHp: 475, mana: 60, power: 77, defense: 0, critical: 30, dodge: 10 },
        { id: "sacred-warrior", name: "Borin", classType: "Guerrier", gender: "Male", portrait: 1, hp: 52, maxHp: 149, mana: 120, power: 77, defense: 6, critical: 40, dodge: 0 },
      ] },
  ] },
  /** CDI-122. */
  elements: { title: "Feu, glace et foudre", fights: [
    { id: "elements", label: "Feu, glace et foudre", formation: "smuggler-escort", shows: ["fire_bolt", "ice_shard", "lightning_bolt"],
      floor: 18, room: 1, seed: 567, heroes: [
        { id: "mage-a", name: "Maëlle", classType: "Mage", gender: "Female", portrait: 1, skills: ["fire_bolt"], hp: 294, mana: 400, power: 30, critical: 0, dodge: 10 },
        { id: "mage-b", name: "Orin", classType: "Mage", gender: "Male", portrait: 1, skills: ["ice_shard"], hp: 294, mana: 120, power: 13, critical: 0, dodge: 10 },
        { id: "mage-c", name: "Isaure", classType: "Mage", gender: "Female", portrait: 2, skills: ["lightning_bolt"], hp: 294, mana: 120, power: 13, critical: 10, dodge: 10 },
      ] },
  ] },
  /** CDI-123. */
  devices: { title: "Eau, pierre, vent et appareils", fights: [
    { id: "attacks", label: "Eau, pierre, vent, arc et flammes", formation: "smuggler-escort", shows: ["water_lance", "stone_spike", "wind_blade", "lightning_arc", "flame_thrower"],
      floor: 14, room: 1, seed: 106, heroes: [
        { id: "mage-a", name: "Maëlle", classType: "Mage", gender: "Female", portrait: 1, skills: ["water_lance", "stone_spike"], hp: 74, maxHp: 123, mana: 200, power: 21, defense: 0, critical: 40, dodge: 10 },
        { id: "mage-b", name: "Orin", classType: "Mage", gender: "Male", portrait: 1, skills: ["wind_blade"], hp: 49, maxHp: 49, mana: 400, power: 10, defense: 8, critical: 10, dodge: 0 },
        { id: "artificer-a", name: "Roxane", classType: "Artificier", gender: "Female", portrait: 1, skills: ["flame_thrower"], hp: 205, maxHp: 205, mana: 400, power: 39, defense: 0, critical: 40, dodge: 25 },
        { id: "artificer-b", name: "Anselme", classType: "Artificier", gender: "Male", portrait: 3, skills: ["lightning_arc"], hp: 74, maxHp: 74, mana: 400, power: 27, defense: 4, critical: 30, dodge: 0 },
      ] },
    { id: "states", label: "Piège et noyau", formation: "tribute-cutthroat", shows: ["static_trap", "overcharged_core", "lightning_arc"],
      floor: 20, room: 1, seed: 102, heroes: [
        { id: "artificer-a", name: "Roxane", classType: "Artificier", gender: "Female", portrait: 1, skills: ["static_trap"], hp: 567, maxHp: 567, mana: 60, power: 11, defense: 21, critical: 30, dodge: 0 },
        { id: "artificer-b", name: "Anselme", classType: "Artificier", gender: "Male", portrait: 3, skills: ["lightning_arc", "overcharged_core"], hp: 177, maxHp: 177, mana: 400, power: 18, defense: 4, critical: 0, dodge: 0 },
        { id: "mage-c", name: "Isaure", classType: "Mage", gender: "Female", portrait: 2, skills: ["lightning_bolt"], hp: 106, maxHp: 177, mana: 60, power: 89, defense: 7, critical: 10, dodge: 0 },
      ] },
  ] },
  /** CDI-121. One archer holds a lowered bow on purpose: a shot never depends on the sprite. */
  shots: { title: "Tirs à l’arc et à l’arbalète", fights: [
    { id: "shots", label: "Arc et arbalète", formation: "smuggler-escort", shows: ["hero.hit", "hero.hit.critical", "precise_shot", "piercing_arrow", "crippling_shot", "enemy.hit", "enemy.dodged"],
      floor: 18, room: 1, seed: 116, heroes: [
        { id: "archer-a", name: "Céleste", classType: "Archer", gender: "Female", portrait: 0, skills: ["crippling_shot"], hp: 88, maxHp: 250, mana: 120, power: 12, defense: 30, critical: 0, dodge: 25 },
        { id: "archer-b", name: "Orel", classType: "Archer", gender: "Male", portrait: 2, skills: ["piercing_arrow", "precise_shot"], hp: 90, maxHp: 150, mana: 200, power: 75, defense: 0, critical: 10, dodge: 25 },
      ] },
  ] },
  /** CDI-125. Guard stance is reviewed on `status-effects=server`. */
  support: { title: "Buffs et debuffs par catégorie", fights: [
    { id: "guards", label: "Poudre, barrière, provocation, marque", formation: "banished-sentinel", shows: ["blinding_dust", "sacred_barrier", "provocation", "holy_mark"],
      floor: 35, room: 1, seed: 425, heroes: [
        { id: "support-warrior", name: "Borin", classType: "Guerrier", gender: "Male", portrait: 1, skills: ["provocation"], hp: 73, maxHp: 73, mana: 60, power: 28, defense: 5, critical: 10, dodge: 0 },
        { id: "support-rogue", name: "Silas", classType: "Voleur", gender: "Male", portrait: 1, skills: ["blinding_dust"], hp: 29, maxHp: 29, mana: 60, power: 20, defense: 5, critical: 10, dodge: 0 },
        { id: "support-acolyte", name: "Abel", classType: "Acolyte", gender: "Male", portrait: 1, skills: ["sacred_barrier", "holy_mark"], hp: 6, maxHp: 29, mana: 400, power: 11, defense: 15, critical: 10, dodge: 0 },
        { id: "support-acolyte-b", name: "Mahaut", classType: "Acolyte", gender: "Female", portrait: 2, skills: ["holy_mark", "holy_smite"], hp: 26, maxHp: 73, mana: 60, power: 28, defense: 5, critical: 10, dodge: 0 },
      ] },
    { id: "songs", label: "Chants, accord et cri", formation: "hound-handler", shows: ["inspiring_song", "discordant_chord", "soothing_song", "weakening_shout"],
      floor: 12, room: "last", seed: 682, heroes: [
        { id: "support-aede", name: "Lyra", classType: "Aède", gender: "Female", portrait: 1, skills: ["discordant_chord", "soothing_song"], hp: 67, maxHp: 223, mana: 120, power: 12, defense: 18, critical: 40, dodge: 0 },
        { id: "support-aede-b", name: "Elio", classType: "Aède", gender: "Male", portrait: 3, skills: ["inspiring_song"], hp: 713, maxHp: 713, mana: 60, power: 47, defense: 4, critical: 0, dodge: 0 },
        { id: "support-warrior", name: "Borin", classType: "Guerrier", gender: "Male", portrait: 1, skills: ["weakening_shout"], hp: 713, maxHp: 713, mana: 60, power: 47, defense: 0, critical: 40, dodge: 0 },
      ] },
  ] },
  /** CDI-118. */
  contact: { title: "Frappes légères, lourdes, estoc et double entaille", fights: [
    { id: "families", label: "Toutes les frappes", formation: "rat-pack", shows: ["hero.hit", "heavy_blow", "quick_shiv", "double_cut", "enemy.hit", "enemy.dodged"],
      floor: 3, room: 1, seed: 437, heroes: [
        { id: "novice", name: "Ariane", classType: "Novice", gender: "Male", portrait: 0, hp: 240, maxHp: 400, mana: 400, power: 10, defense: 0, critical: 0, dodge: 10 },
        { id: "warrior", name: "Milo", classType: "Guerrier", gender: "Male", portrait: 2, skills: ["heavy_blow"], hp: 800, maxHp: 800, mana: 400, power: 10, defense: 5, critical: 30, dodge: 25 },
        { id: "rogue", name: "Céleste", classType: "Voleur", gender: "Male", portrait: 3, skills: ["quick_shiv"], hp: 400, maxHp: 400, mana: 120, power: 20, defense: 0, critical: 0, dodge: 0 },
        { id: "rogue-b", name: "Abel", classType: "Voleur", gender: "Male", portrait: 4, skills: ["double_cut"], hp: 36, maxHp: 60, mana: 200, power: 14, defense: 5, critical: 30, dodge: 10 },
      ] },
    { id: "lethal", label: "Double entaille létale", formation: "rat-pack", shows: ["double_cut"],
      floor: 3, room: 1, seed: 64, heroes: [
        { id: "novice", name: "Ariane", classType: "Novice", gender: "Male", portrait: 0, hp: 800, maxHp: 800, mana: 200, power: 8, defense: 5, critical: 30, dodge: 10 },
        { id: "rogue-b", name: "Abel", classType: "Voleur", gender: "Male", portrait: 4, skills: ["double_cut"], hp: 53, maxHp: 150, mana: 200, power: 11, defense: 10, critical: 30, dodge: 25 },
      ] },
  ] },
  /** CDI-119. */
  pugilist: { title: "Balayage, poing tellurique, zéphyr et combo", fights: [
    { id: "pugilist", label: "Les quatre gestes", formation: "smuggler-escort", shows: ["cleaving_strike", "earthen_fist", "zephyr_strike", "rapid_combo"],
      floor: 12, room: 1, seed: 63, heroes: [
        { id: "sweeper", name: "Milo", classType: "Guerrier", gender: "Male", portrait: 2, skills: ["cleaving_strike"], hp: 36, maxHp: 104, mana: 60, power: 41, defense: 9, critical: 30, dodge: 10 },
        { id: "earth", name: "Abel", classType: "Pugiliste", gender: "Male", portrait: 0, skills: ["earthen_fist"], hp: 278, maxHp: 463, mana: 200, power: 11, defense: 27, critical: 0, dodge: 25 },
        { id: "wind", name: "Ariane", classType: "Pugiliste", gender: "Female", portrait: 0, skills: ["zephyr_strike"], hp: 61, maxHp: 174, mana: 200, power: 7, defense: 4, critical: 10, dodge: 0 },
        { id: "combo", name: "Nolan", classType: "Pugiliste", gender: "Male", portrait: 2, skills: ["rapid_combo"], hp: 278, maxHp: 463, mana: 400, power: 14, defense: 27, critical: 10, dodge: 0 },
      ] },
    { id: "combo", label: "Combo complet", formation: "smuggler-escort", shows: ["cleaving_strike", "rapid_combo"],
      floor: 20, room: 1, seed: 827, heroes: [
        { id: "sweeper", name: "Milo", classType: "Guerrier", gender: "Male", portrait: 2, skills: ["cleaving_strike"], hp: 89, maxHp: 177, mana: 120, power: 13, defense: 4, critical: 40, dodge: 0 },
        { id: "earth", name: "Abel", classType: "Pugiliste", gender: "Male", portrait: 0, skills: ["earthen_fist"], hp: 14, maxHp: 28, mana: 400, power: 13, defense: 14, critical: 10, dodge: 0 },
        { id: "wind", name: "Ariane", classType: "Pugiliste", gender: "Female", portrait: 0, skills: ["zephyr_strike"], hp: 170, maxHp: 567, mana: 60, power: 18, defense: 14, critical: 10, dodge: 0 },
        { id: "combo", name: "Nolan", classType: "Pugiliste", gender: "Male", portrait: 2, skills: ["rapid_combo"], hp: 26, maxHp: 85, mana: 400, power: 32, defense: 4, critical: 40, dodge: 0 },
      ] },
  ] },
  /** CDI-120. */
  creatures: { title: "Attaques de créatures", fights: [
    creatures("water-parasites", "Lamproie, crabe et anguille", 23, 1, 85, 35, 12),
    creatures("rat-pack", "Rats", 3, 1, 40, 13, 12),
    creatures("beetle-swarm", "Cafards", 3, 1, 46, 13, 12),
    creatures("colossal-rat", "Rat colossal", 3, 1, 5, 8, 12),
    creatures("hound-handler", "Molosse", 13, 1, 117, 20, 12),
    creatures("cistern-leeches", "Sangsues", 23, 1, 12, 35, 12),
    creatures("vermin-mother", "Mère des nuisibles", 10, "last", 78, 150, 12),
    creatures("court-vermin", "Vermine de la Cour", 43, 1, 232, 132, 12),
    creatures("pipe-slime", "Slime vert", 3, 1, 22, 8, 12),
    creatures("reservoir-slime", "Slime bleu", 23, 1, 234, 57, 12),
  ] },
  /** CDI-127. */
  king: { title: "Le Roi des Rats, ses gardes et ses deux formes", fights: [
    { id: "king", label: "Combat complet", formation: "rat-king", shows: ["enemy.intent", "enemy.hit"],
      floor: 50, room: "last", seed: 302, heroes: [
        { id: "a", name: "Borin", classType: "Guerrier", gender: "Male", portrait: 1, skills: ["heavy_blow"], hp: 319, mana: 400, power: 460, defense: 45, critical: 10, dodge: 10 },
        { id: "b", name: "Céleste", classType: "Archer", gender: "Female", portrait: 0, skills: ["precise_shot"], hp: 319, mana: 400, power: 460, defense: 45, critical: 10, dodge: 10 },
        { id: "c", name: "Maëlle", classType: "Mage", gender: "Female", portrait: 1, skills: ["fire_bolt"], hp: 319, mana: 400, power: 460, defense: 45, critical: 10, dodge: 10 },
      ] },
  ] },
  /** CDI-129. */
  riddle: { title: "Énigme", fights: [
    riddle("solved", "Réussie", 2710938524, ["challenge.enigma.resolved", "reward.gold", "reward.material"]),
    riddle("failed", "Ratée", 3633418953, ["challenge.enigma.consequence"]),
  ] },
  /** CDI-115. */
  trap: { title: "Piège", fights: [
    trap("solved", "Désamorcé", 465361024, ["challenge.trap.resolved", "reward.material"]),
    trap("failed", "Déclenché", 3781345303, ["challenge.trap.consequence"]),
  ] },
  /** CDI-130. */
  ambush: { title: "Embuscade", fights: [
    ambush("solved", "Éventée", 2993451709, ["challenge.ambush.resolved", "reward.gold", "reward.material"]),
    ambush("failed", "Surprise", 4112119562, ["challenge.ambush.consequence"]),
  ] },
  /** CDI-131. */
  ritual: { title: "Rituel", fights: [
    ritual("solved", "Harmonisé", 2802362286, ["challenge.ritual.resolved", "reward.material"]),
    ritual("failed", "Instable", 3275964999, ["challenge.ritual.consequence"]),
  ] },
  /** CDI-132. */
  obstacle: { title: "Obstacle", fights: [
    obstacle("solved", "Détruit", 2323661502, ["challenge.obstacle.resolved", "reward.material"]),
    obstacle("failed", "Mal forcé", 387276917, ["challenge.obstacle.consequence"]),
  ] },
  /** CDI-133. */
  negotiation: { title: "Négociation", fights: [
    negotiation("solved", "Accord", 3211220652, 900, ["challenge.negotiation.resolved", "reward.gold"]),
    negotiation("failed", "Refus payant", 2732519868, 900, ["challenge.negotiation.consequence"]),
    negotiation("poor", "Refus sans or", 2732519868, 0, ["challenge.negotiation.consequence"]),
  ] },
  /** CDI-134. */
  quiet: { title: "Trésor et repos", fights: [
    quietRoom("rest", "rest", "Repos et réanimation", 3668339987, ["party.restored"]),
    quietRoom("treasure", "gold", "Coffre avec or", 169507974, ["treasure.opened", "reward.gold", "reward.material", "reward.item"]),
    quietRoom("treasure", "item", "Coffre avec objet", 3041712678, ["treasure.opened", "reward.item", "reward.material"]),
  ] },
  /** CDI-135: every family in one fight. */
  full: { title: "Combat complet", fights: [
    { id: "full", label: "Quatre héros contre la garde de la Cour", formation: "court-guard", shows: ["heavy_blow", "cleaving_strike", "precise_shot", "crippling_shot", "fire_bolt", "lightning_bolt", "minor_heal", "benediction", "holy_smite", "enemy.support", "enemy.dodged", "hero.hit.critical"],
      floor: 43, room: 1, seed: 1519, heroes: [
        { id: "full-warrior", name: "Borin", classType: "Guerrier", gender: "Male", portrait: 1, skills: ["heavy_blow", "cleaving_strike"], xp: 59, hp: 274, maxHp: 293, mana: 400, power: 62, defense: 0, critical: 10, dodge: 20 },
        { id: "full-archer", name: "Céleste", classType: "Archer", gender: "Female", portrait: 0, skills: ["precise_shot", "crippling_shot"], xp: 59, hp: 121, maxHp: 293, mana: 400, power: 26, defense: 3, critical: 20, dodge: 20 },
        { id: "full-mage", name: "Maëlle", classType: "Mage", gender: "Female", portrait: 1, skills: ["fire_bolt", "lightning_bolt"], xp: 59, hp: 252, maxHp: 293, mana: 400, power: 37, defense: 7, critical: 10, dodge: 20 },
        { id: "full-acolyte", name: "Abel", classType: "Acolyte", gender: "Male", portrait: 1, skills: ["minor_heal", "benediction", "holy_smite"], xp: 59, hp: 114, maxHp: 293, mana: 400, power: 22, defense: 7, critical: 10, dodge: 20 },
      ] },
  ] },
  /** CDI-160. */
  armed: { title: "Attaques des ennemis armés", fights: [
    armed("court-champion", "Champion de la Cour — coup lourd", 43, 1, 47, 136),
    armed("refuge-warden", "Veilleur noyé — estoc", 23, 1, 1, 38),
    armed("smuggler-escort", "Passeurs — lame, tir, soigneur", 13, 1, 35, 34),
    armed("barricade-colossus", "Brise-siège — bélier", 33, 1, 45, 91),
    armed("bastion-defenders", "Bastion — masse, tir, soigneur", 33, 1, 29, 91),
    armed("dead-water-warden", "Gardien des eaux mortes — coup lourd", 30, "last", 8, 328),
    armed("king-herald", "Héraut — grande lame, bâton, soigneur", 45, "last", 29, 171),
  ] },
  /** CDI-162. */
  weapons: { title: "Attaques de base par type d'arme", fights: [
    weapons("melee", "Tranchant, perçant, contondant", "pipe-slime", 8, 8, MELEE_PARTY),
    weapons("ranged", "Magie, flèche, balle, instrument", "rat-pack", 3, 9, RANGED_PARTY),
  ] },
  /** CDI-126. */
  intents: { title: "Intentions et protections", fights: [
    intents("vermin-mother", "Mère des nuisibles", 10, "last", 3, 175),
    intents("tribute-collector", "Escorte du Collecteur", 20, "last", 2, 315),
    intents("pipe-slime", "Slime des égouts", 8, 1, 10, 12),
    intents("court-champion", "Champion de la Cour", 45, 1, 5, 49),
    intents("banished-sentinel", "Veilleur sans-bannière", 35, 1, 21, 34),
  ] },
} as const satisfies Record<string, Review>;

export type CombatReviewId = keyof typeof COMBAT_REVIEWS;

export function getCombatReview(reviewId: string | null): (Review & { id: CombatReviewId }) | null {
  if (!reviewId || !Object.hasOwn(COMBAT_REVIEWS, reviewId)) return null;
  const id = reviewId as CombatReviewId;
  return { id, ...COMBAT_REVIEWS[id] };
}

/** One fight of a review, the first one by default. */
export function createReviewRecord(reviewId: CombatReviewId, fightId?: string | null): CanonicalDungeonEncounterRecord {
  const fights: readonly ReviewFightEntry[] = COMBAT_REVIEWS[reviewId].fights;
  const fight = fights.find(({ id }) => id === fightId) ?? fights[0];
  return resolveReviewFight(`review-${reviewId}-${fight.id}`, fight);
}
