import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type {
  CanonicalDungeonEncounterRecord,
  CanonicalDungeonInitialEnemyActor,
  CanonicalDungeonInitialHeroActor,
  CanonicalDungeonInitialActors,
} from "../../../shared/contracts/authoritative";
import {
  UNDERCITY_ZONES,
  type UndercityEncounterBlueprint,
} from "../../../shared/domain/undercity";
import DungeonPage from "../../../src/components/dungeon/DungeonPage";
import DungeonCombatScene from "../../../src/components/dungeon/DungeonCombatScene";
import CurrentEncounterPanel from "../../../src/components/dungeon/CurrentEncounterPanel";
import { createDungeonCombatSceneView } from "../../../src/domain/dungeonCombatScene";
import {
  DUNGEON_CHALLENGE_KINDS,
  isDungeonChallengeKind,
} from "../../../src/domain/dungeonChallengeScene";
import { createDungeonNonCombatSceneView } from "../../../src/domain/dungeonNonCombatScene";
import { createEncounterView } from "../../../src/domain/dungeonPresentation";
import { useEncounterPlayback } from "../../../src/hooks/useEncounterPlayback";
import {
  createEncounterSceneProjection,
  createEncounterSceneTimeline,
  projectEncounterScene,
} from "../../../src/domain/encounterSceneProjection";
import type { Hero } from "../../../shared/contracts/game";
import { makeHero } from "../../fixtures/game";
import { createUndercityProgress } from "../../../shared/domain/undercity-progression";
import "../../../src/index.css";
import AppShell from "../../../src/components/app-shell/AppShell";
import PrimaryNavigation from "../../../src/components/app-shell/PrimaryNavigation";
import ResourceHeader from "../../../src/components/app-shell/ResourceHeader";
import { guildHeroes } from "./guildHeroes";
import { contactFamiliesRecord, contactFamiliesLethalRecord } from "./contactFamiliesRecord";
import { pugilistPilotRecord, pugilistLethalRecord } from "./pugilistPilotRecord";
import { createReaderReview, createServerStatusEffectsReview } from "./serverStatusEffectsRecord";
import { createCrewRecord, CREWS } from "./crewRecord";
import { COMBAT_REVIEWS, createReviewRecord, getCombatReview, type CombatReviewId } from "./reviewFights";

const harnessParams = new URLSearchParams(window.location.search);
const requestedWarriorCinemaPage = Number(harnessParams.get("warrior-cinema"));
const warriorCinema = Number.isInteger(requestedWarriorCinemaPage)
  && requestedWarriorCinemaPage >= 1
  && requestedWarriorCinemaPage <= 5;
const requestedRogueCinemaPage = Number(harnessParams.get("rogue-cinema"));
const rogueCinema = Number.isInteger(requestedRogueCinemaPage)
  && requestedRogueCinemaPage >= 1
  && requestedRogueCinemaPage <= 5;
const requestedArcherCinemaPage = Number(harnessParams.get("archer-cinema"));
const archerCinema = Number.isInteger(requestedArcherCinemaPage)
  && requestedArcherCinemaPage >= 1
  && requestedArcherCinemaPage <= 5;
const requestedMageCinemaPage = Number(harnessParams.get("mage-cinema"));
const mageCinema = Number.isInteger(requestedMageCinemaPage)
  && requestedMageCinemaPage >= 1
  && requestedMageCinemaPage <= 5;
const requestedAcolyteCinemaPage = Number(harnessParams.get("acolyte-cinema"));
const acolyteCinema = Number.isInteger(requestedAcolyteCinemaPage)
  && requestedAcolyteCinemaPage >= 1
  && requestedAcolyteCinemaPage <= 5;
const requestedAedeCinemaPage = Number(harnessParams.get("aede-cinema"));
const aedeCinema = Number.isInteger(requestedAedeCinemaPage)
  && requestedAedeCinemaPage >= 1
  && requestedAedeCinemaPage <= 5;
const requestedDruidCinemaPage = Number(harnessParams.get("druid-cinema"));
const druidCinema = Number.isInteger(requestedDruidCinemaPage)
  && requestedDruidCinemaPage >= 1
  && requestedDruidCinemaPage <= 5;
const requestedArtificerCinemaPage = Number(harnessParams.get("artificer-cinema"));
const artificerCinema = Number.isInteger(requestedArtificerCinemaPage)
  && requestedArtificerCinemaPage >= 1
  && requestedArtificerCinemaPage <= 5;
const requestedPugilistCinemaPage = Number(harnessParams.get("pugilist-cinema"));
const pugilistCinema = Number.isInteger(requestedPugilistCinemaPage)
  && requestedPugilistCinemaPage >= 1
  && requestedPugilistCinemaPage <= 5;
const readOnly = harnessParams.get("readonly") === "1";
const requestedStep = Number(harnessParams.get("step") ?? 2);
const visibleCount = Number.isInteger(requestedStep) ? Math.max(0, Math.min(12, requestedStep)) : 2;
const playbackComplete = harnessParams.get("complete") === "1";
const combatSceneOnly = harnessParams.get("combat-scene") === "1" || warriorCinema || rogueCinema || archerCinema || mageCinema || acolyteCinema || aedeCinema || druidCinema || artificerCinema || pugilistCinema;
const integratedCombat = harnessParams.get("integrated") === "1" || warriorCinema || rogueCinema || archerCinema || mageCinema || acolyteCinema || aedeCinema || druidCinema || artificerCinema || pugilistCinema;
const advancedCombat = harnessParams.get("advanced-combat") === "1";
/** A full guild in the frame of the game; `checkpoint=1` stops it at a floor to decide. */
const guild = harnessParams.get("guild") === "1";
const checkpoint = harnessParams.get("checkpoint") === "1";
const visualScenario = harnessParams.get("scenario") === "1";
const statusEffectsReview = harnessParams.get("status-effects") === "1";
// CDI-114 review on a trace produced by the real authoritative resolver.
const serverStatusEffects = harnessParams.get("status-effects") === "server";
// CDI-125 review of the status categories, played by the game reader.
/** Reviews played on real fights by the game reader; `pack` chooses the fight. */
const combatReview = getCombatReview(harnessParams.get("status-effects"));
// CDI-125 review of one status effect at a time, looped on a single target.
const soloEffectReview = harnessParams.get("status-effects") === "solo";
const contactFamilies = harnessParams.get("contact-families") === "1";
const pugilistPilot = harnessParams.get("pugilist-pilot") === "1";
const continuousContactPilot = harnessParams.get("contact-pilot") === "1" || contactFamilies || pugilistPilot;
const noviceReview = harnessParams.get("novice-review") === "1";
const warriorReview = harnessParams.get("warrior-review") === "1" || warriorCinema;
const rogueReview = rogueCinema;
const archerReview = archerCinema;
const mageReview = mageCinema;
const acolyteReview = acolyteCinema;
const aedeReview = aedeCinema;
const druidReview = druidCinema;
const artificerReview = artificerCinema;
const pugilistReview = pugilistCinema;
const requestedReviewPage = Number(
  harnessParams.get("review-page")
    ?? (warriorCinema
      ? requestedWarriorCinemaPage
      : rogueCinema
        ? requestedRogueCinemaPage
        : archerCinema
          ? requestedArcherCinemaPage
          : mageCinema
            ? requestedMageCinemaPage
            : acolyteCinema
              ? requestedAcolyteCinemaPage
              : aedeCinema
                ? requestedAedeCinemaPage
                : druidCinema
                  ? requestedDruidCinemaPage
                  : artificerCinema
                    ? requestedArtificerCinemaPage
                    : pugilistCinema
                      ? requestedPugilistCinemaPage
                      : 1),
);
const reviewPage = Number.isInteger(requestedReviewPage)
  ? Math.max(1, Math.min(5, requestedReviewPage))
  : 1;
const animationsEnabled = !warriorCinema && !rogueCinema && !archerCinema && !mageCinema && !acolyteCinema && !aedeCinema && !druidCinema && !artificerCinema && !pugilistCinema && harnessParams.get("animations") !== "0";
const requestedBlueprintId = harnessParams.get("blueprint");
const requestedKingPhaseTwo = harnessParams.get("king-phase") === "2";
const requestedNonCombatScene = harnessParams.get("non-combat-scene");
const requestedChallengeValue = harnessParams.get("challenge") ?? "";
const requestedChallenge = isDungeonChallengeKind(requestedChallengeValue)
  ? requestedChallengeValue
  : null;
const requestedChallengeOutcome = harnessParams.get("outcome") === "defeat" ? "defeat" : "victory";
/** Any heroes in a review, by visual key: `heroes=Mage_Male_2,Archer_Female_7` (CDI-134). */
const requestedHeroKeys = harnessParams.get("heroes")?.split(",").filter(Boolean) ?? [];
const nonCombatScene = requestedNonCombatScene === "treasure" || requestedNonCombatScene === "rest"
  ? requestedNonCombatScene
  : null;

const noviceReviewVisualKeys = [
  "Novice_Female_0",
  "Novice_Male_0",
  "Novice_Female_5",
  "Novice_Male_5",
] as const;

const warriorReviewFirstVariant = (reviewPage - 1) * 2;
const warriorReviewVisualKeys = [
  `Guerrier_Female_${warriorReviewFirstVariant}`,
  `Guerrier_Male_${warriorReviewFirstVariant}`,
  `Guerrier_Female_${warriorReviewFirstVariant + 1}`,
  `Guerrier_Male_${warriorReviewFirstVariant + 1}`,
] as const;

const rogueReviewFirstVariant = (reviewPage - 1) * 2;
const rogueReviewVisualKeys = [
  `Voleur_Female_${rogueReviewFirstVariant}`,
  `Voleur_Male_${rogueReviewFirstVariant}`,
  `Voleur_Female_${rogueReviewFirstVariant + 1}`,
  `Voleur_Male_${rogueReviewFirstVariant + 1}`,
] as const;

const archerReviewFirstVariant = (reviewPage - 1) * 2;
const archerReviewVisualKeys = [
  `Archer_Female_${archerReviewFirstVariant}`,
  `Archer_Male_${archerReviewFirstVariant}`,
  `Archer_Female_${archerReviewFirstVariant + 1}`,
  `Archer_Male_${archerReviewFirstVariant + 1}`,
] as const;

const mageReviewFirstVariant = (reviewPage - 1) * 2;
const mageReviewVisualKeys = [
  `Mage_Female_${mageReviewFirstVariant}`,
  `Mage_Male_${mageReviewFirstVariant}`,
  `Mage_Female_${mageReviewFirstVariant + 1}`,
  `Mage_Male_${mageReviewFirstVariant + 1}`,
] as const;

const acolyteReviewFirstVariant = (reviewPage - 1) * 2;
const acolyteReviewVisualKeys = [
  `Acolyte_Female_${acolyteReviewFirstVariant}`,
  `Acolyte_Male_${acolyteReviewFirstVariant}`,
  `Acolyte_Female_${acolyteReviewFirstVariant + 1}`,
  `Acolyte_Male_${acolyteReviewFirstVariant + 1}`,
] as const;

const aedeReviewFirstVariant = (reviewPage - 1) * 2;
const aedeReviewVisualKeys = [
  `A\u00e8de_Female_${aedeReviewFirstVariant}`,
  `A\u00e8de_Male_${aedeReviewFirstVariant}`,
  `A\u00e8de_Female_${aedeReviewFirstVariant + 1}`,
  `A\u00e8de_Male_${aedeReviewFirstVariant + 1}`,
] as const;

const druidReviewFirstVariant = (reviewPage - 1) * 2;
const druidReviewVisualKeys = [
  `Druide_Female_${druidReviewFirstVariant}`,
  `Druide_Male_${druidReviewFirstVariant}`,
  `Druide_Female_${druidReviewFirstVariant + 1}`,
  `Druide_Male_${druidReviewFirstVariant + 1}`,
] as const;

const artificerReviewFirstVariant = (reviewPage - 1) * 2;
const artificerReviewVisualKeys = [
  `Artificier_Female_${artificerReviewFirstVariant}`,
  `Artificier_Male_${artificerReviewFirstVariant}`,
  `Artificier_Female_${artificerReviewFirstVariant + 1}`,
  `Artificier_Male_${artificerReviewFirstVariant + 1}`,
] as const;

const pugilistReviewFirstVariant = (reviewPage - 1) * 2;
const pugilistReviewVisualKeys = [
  `Pugiliste_Female_${pugilistReviewFirstVariant}`,
  `Pugiliste_Male_${pugilistReviewFirstVariant}`,
  `Pugiliste_Female_${pugilistReviewFirstVariant + 1}`,
  `Pugiliste_Male_${pugilistReviewFirstVariant + 1}`,
] as const;

function withHeroReview(record: CanonicalDungeonEncounterRecord): CanonicalDungeonEncounterRecord {
  const reviewVisualKeys = requestedHeroKeys.length > 0
    ? requestedHeroKeys
    : pugilistReview
    ? pugilistReviewVisualKeys
    : artificerReview
    ? artificerReviewVisualKeys
    : druidReview
    ? druidReviewVisualKeys
    : aedeReview
    ? aedeReviewVisualKeys
    : acolyteReview
    ? acolyteReviewVisualKeys
    : mageReview
    ? mageReviewVisualKeys
    : archerReview
    ? archerReviewVisualKeys
    : rogueReview
    ? rogueReviewVisualKeys
    : warriorReview
    ? warriorReviewVisualKeys
    : noviceReview
      ? noviceReviewVisualKeys
      : null;
  if (!reviewVisualKeys || !record.initialActors) return record;
  return {
    ...record,
    initialActors: {
      ...record.initialActors,
      h: record.initialActors.h.map((actor, index): CanonicalDungeonInitialHeroActor => [
        actor[0],
        reviewVisualKeys[index % reviewVisualKeys.length]!,
        actor[2],
        actor[3],
        actor[4],
        actor[5],
        actor[6],
      ]),
    },
  };
}

const advancedCombatScenarioLabels = [
  "Mise en place",
  "Tir précis · Céleste → Rat des canaux",
  "Magie offensive · Milo → Rat galeux",
  "Soin allié · Abel → Ariane",
  "Soutien ennemi · Rat pestiféré → Rat galeux",
  "Multi-frappe · Ariane → Rat des canaux",
  "Attaque de zone · les trois rats",
  "Résultat du combat",
] as const;

const initialParty = {
  v: 1 as const,
  h: [
    ["ariane", "Guerrier_Female_1", 40, 100, 5, 20, 0],
    ["mage-history", "Mage_Male_2", 0, 80, 0, 20, 1],
    ["archer-history", "Archer_Female_7", 95, 100, 19, 20, 0],
    ["acolyte-history", "Acolyte_Male_1", 70, 90, 12, 18, 0],
  ],
  e: [],
} satisfies CanonicalDungeonInitialActors;

const challengeInitialParty = {
  v: 1 as const,
  h: [
    ["ariane", "Guerrier_Female_1", 70, 100, 5, 20, 0],
    ["mage-history", "Mage_Male_2", 52, 80, 12, 20, 0],
    ["archer-history", "Archer_Female_7", 55, 100, 19, 20, 0],
    ["acolyte-history", "Acolyte_Male_1", 70, 90, 12, 18, 0],
  ],
  e: [],
} satisfies CanonicalDungeonInitialActors;

const historicalHeroNames = new Map<string, string>([
  // The trace of a room without a fight only names the chosen hero.
  ...(combatReview?.fights.flatMap((fight) => fight.heroes.map(({ id, name }): [string, string] => [id, name])) ?? []),
  ["ariane", "Ariane"],
  ["pugilist-history", "Ariane"],
  ["mage-history", "Milo"],
  ["archer-history", "Céleste"],
  ["acolyte-history", "Abel"],
  ["status-novice", "Ariane"],
  ["status-warrior", "Borin"],
  ["status-aede", "Lyra"],
  ["status-acolyte", "Abel"],
  ["server-novice", "Ariane"],
  ["server-warrior", "Borin"],
  ["server-aede", "Lyra"],
  ["server-acolyte", "Abel"],
  ["support-aede", "Lyra"],
  ["support-warrior", "Borin"],
  ["support-rogue", "Silas"],
  ["support-acolyte", "Abel"],
]);

const requestedBlueprint = UNDERCITY_ZONES.flatMap((zone) => (
  [...zone.encounters, zone.elite, zone.boss].map((blueprint) => ({ zone, blueprint }))
)).find(({ blueprint }) => blueprint.id === requestedBlueprintId) ?? null;

function createUndercityEncounterRecord(
  blueprint: UndercityEncounterBlueprint,
  bossBlueprintId: string,
  kingPhaseTwo = false,
): CanonicalDungeonEncounterRecord {
  const memberHp = 24;
  const enemies = blueprint.members.map((member) => ({
    id: `${blueprint.id}-${member.key}`,
    name: member.name,
    hp: kingPhaseTwo && member.role === "guard" ? 0 : memberHp,
    maxHp: memberHp,
    isBoss: blueprint.id === bossBlueprintId,
    role: member.role,
  }));
  return {
    encounterId: `undercity-${blueprint.id}-harness`,
    dungeonId: "undercity",
    kind: "fight",
    floor: 3,
    room: 3,
    outcome: "victory",
    roundCount: 1,
    enemy: {
      id: blueprint.id,
      name: blueprint.name,
      hp: enemies.length * memberHp,
      maxHp: enemies.length * memberHp,
      isBoss: blueprint.id === bossBlueprintId,
    },
    enemies,
    initialActors: {
      ...initialParty,
      b: blueprint.id,
      e: blueprint.members.map((member): CanonicalDungeonInitialEnemyActor => [
        member.key,
        kingPhaseTwo && member.role === "guard" ? 0 : memberHp,
        memberHp,
      ]),
    },
    transcript: kingPhaseTwo ? [
      { sequence: 0, type: "encounter.started", message: `${blueprint.name} apparaît.` },
      {
        sequence: 1,
        type: "enemy.intent",
        round: 2,
        monsterId: `${blueprint.id}-c`,
        monsterName: "Roi des Rats",
        intent: "Assaut monstrueux",
      },
      {
        sequence: 2,
        type: "enemy.hit",
        category: "combat-enemy",
        message: "La corruption du Roi éclate.",
        round: 2,
        monsterId: `${blueprint.id}-c`,
        monsterName: "Roi des Rats",
        targetHeroId: "ariane",
        damage: 1,
        heroHpBefore: 40,
        heroHp: 39,
        heroMaxHp: 100,
      },
    ] : [{ sequence: 0, type: "encounter.started", message: `${blueprint.name} apparaît.` }],
    rewards: { gold: 0, loot: [] },
  };
}

const encounterRecord = {
  encounterId: "encounter-harness",
  kind: "fight",
  floor: 3,
  room: 3,
  outcome: "victory",
  roundCount: 2,
  enemy: { id: "rat-pack", name: "Meute des cryptes", hp: 0, maxHp: 48 },
  enemies: [
    { id: "rat-a", name: "Rat des canaux", hp: 0, maxHp: 16, role: "ordinary" },
    { id: "rat-b", name: "Rat galeux", hp: 0, maxHp: 16, role: "protector" },
    { id: "rat-c", name: "Rat pestiféré", hp: 0, maxHp: 16, role: "support" },
  ],
  initialActors: {
    v: 1,
    h: [
      ["ariane", "Guerrier_Female_1", 20, 20, 7, 10, 0],
      ["mage-history", "Mage_Male_2", 18, 18, 12, 12, 0],
      ["archer-history", "Archer_Female_7", 19, 19, 5, 8, 0],
      ["acolyte-history", "Acolyte_Male_1", 22, 22, 10, 10, 0],
    ],
    b: "rat-pack",
    e: [["a", 16, 16], ["b", 16, 16], ["c", 16, 16]],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "La meute encercle l’escouade." },
    { sequence: 1, type: "hero.hit", round: 1, heroId: "ariane", heroName: "Ariane", monsterId: "rat-a", damage: 6, enemyHp: 10, enemyMaxHp: 16, message: "Ariane frappe le rat des canaux." },
    { sequence: 2, type: "enemy.dodged", round: 1, heroId: "archer-history", heroName: "Céleste", monsterId: "rat-b", monsterName: "Rat galeux", message: "Céleste esquive l’attaque." },
    { sequence: 3, type: "hero.hit.critical", round: 1, heroId: "ariane", heroName: "Ariane", monsterId: "rat-a", damage: 20, enemyHp: 0, enemyMaxHp: 16, message: "Ariane porte un coup critique." },
    { sequence: 4, type: "hero.defeated", round: 2, heroId: "mage-history", heroName: "Milo", monsterId: "rat-c", monsterName: "Rat pestiféré", damage: 18, heroHpBefore: 18, heroHp: 0, heroMaxHp: 18, message: "Le rat pestiféré met Milo KO." },
    { sequence: 5, type: "encounter.victory", message: "La meute est vaincue." },
  ],
  rewards: { gold: 8, loot: [] },
} satisfies CanonicalDungeonEncounterRecord;

const contactPilotRecord = pugilistPilot
  ? harnessParams.get("contact-lethal") === "1" ? pugilistLethalRecord : pugilistPilotRecord
  : contactFamilies
  ? harnessParams.get("contact-lethal") === "1" ? contactFamiliesLethalRecord : contactFamiliesRecord
  : withHeroReview(encounterRecord);

const advancedCombatRecord = {
  encounterId: "advanced-combat-harness",
  dungeonId: "undercity",
  kind: "fight",
  floor: 3,
  room: 4,
  outcome: "defeat",
  roundCount: 3,
  enemy: { id: "rat-pack", name: "Meute des cryptes", hp: 106, maxHp: 150 },
  enemies: [
    { id: "rat-a", name: "Rat des canaux", hp: 23, maxHp: 50, role: "ordinary" },
    { id: "rat-b", name: "Rat galeux", hp: 39, maxHp: 50, role: "protector" },
    { id: "rat-c", name: "Rat pestifere", hp: 44, maxHp: 50, role: "support" },
  ],
  initialActors: {
    v: 1,
    h: [
      ["pugilist-history", "Pugiliste_Female_1", 40, 60, 14, 14, 0],
      ["mage-history", "Mage_Male_2", 52, 52, 12, 12, 0],
      ["archer-history", "Archer_Female_7", 55, 55, 8, 8, 0],
      ["acolyte-history", "Acolyte_Male_1", 58, 58, 10, 10, 0],
    ],
    b: "rat-pack",
    e: [["a", 50, 50], ["b", 50, 50], ["c", 50, 50]],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "La meute encercle l'escouade." },
    {
      sequence: 1,
      type: "hero.skill.damage",
      category: "combat-hero",
      round: 1,
      heroId: "archer-history",
      heroName: "Céleste",
      monsterId: "rat-a",
      monsterName: "Rat des canaux",
      skillId: "precise_shot",
      skillName: "Tir precis",
      damageType: "physical",
      damage: 6,
      enemyHp: 44,
      enemyMaxHp: 50,
      sourceMana: [8, 4, 8],
      message: "Celeste decoche un tir precis.",
    },
    {
      sequence: 2,
      type: "hero.skill.damage",
      category: "combat-hero",
      round: 1,
      heroId: "mage-history",
      heroName: "Milo",
      monsterId: "rat-b",
      monsterName: "Rat galeux",
      skillId: "water_lance",
      skillName: "Lance d’eau",
      damageType: "water",
      damage: 10,
      enemyHp: 40,
      enemyMaxHp: 50,
      sourceMana: [12, 6, 12],
      message: "Milo projette une lance d’eau.",
    },
    {
      sequence: 3,
      type: "hero.skill.heal",
      category: "combat-hero",
      round: 1,
      heroId: "acolyte-history",
      heroName: "Abel",
      targetHeroId: "pugilist-history",
      targetHeroName: "Ariane",
      skillId: "minor_heal",
      skillName: "Soin mineur",
      healing: 8,
      heroHpBefore: 40,
      heroHp: 48,
      heroMaxHp: 60,
      sourceMana: [10, 6, 10],
      message: "Abel soigne Ariane.",
    },
    {
      sequence: 4,
      type: "enemy.support",
      category: "combat-enemy",
      round: 1,
      monsterId: "rat-c",
      monsterName: "Rat pestifere",
      targetMonsterId: "rat-b",
      targetMonsterName: "Rat galeux",
      healing: 5,
      enemyHp: 45,
      enemyMaxHp: 50,
      message: "Le rat pestifere soutient son allie.",
    },
    {
      sequence: 5,
      type: "hero.skill.damage",
      category: "combat-hero",
      round: 2,
      heroId: "pugilist-history",
      heroName: "Ariane",
      monsterId: "rat-a",
      monsterName: "Rat des canaux",
      skillId: "rapid_combo",
      skillName: "Combo rapide",
      damageType: "physical",
      damage: 15,
      hitCount: 3,
      hitResults: [
        { hit: 1, critical: false, damage: 4 },
        { hit: 2, critical: true, damage: 6 },
        { hit: 3, critical: false, damage: 5 },
      ],
      enemyHp: 29,
      enemyMaxHp: 50,
      sourceMana: [14, 8, 14],
      message: "Ariane enchaine trois impacts.",
    },
    {
      sequence: 6,
      type: "hero.skill.damage",
      category: "combat-hero",
      round: 3,
      heroId: "pugilist-history",
      heroName: "Ariane",
      monsterId: "rat-a",
      monsterName: "Rat des canaux",
      skillId: "cleaving_strike",
      skillName: "Frappe circulaire",
      damageType: "physical",
      hit: 1,
      hitCount: 1,
      critical: false,
      damage: 6,
      enemyHp: 23,
      enemyMaxHp: 50,
      sourceMana: [8, 2, 14],
      targets: ["e", 0, 1, 2],
      message: "La frappe circulaire touche le premier ennemi.",
    },
    {
      sequence: 7,
      type: "hero.skill.damage",
      category: "combat-hero",
      round: 3,
      heroId: "pugilist-history",
      heroName: "Ariane",
      monsterId: "rat-b",
      monsterName: "Rat galeux",
      skillId: "cleaving_strike",
      skillName: "Frappe circulaire",
      damageType: "physical",
      hit: 1,
      hitCount: 1,
      critical: false,
      damage: 6,
      enemyHp: 39,
      enemyMaxHp: 50,
      message: "La frappe circulaire touche le second ennemi.",
    },
    {
      sequence: 8,
      type: "hero.skill.damage",
      category: "combat-hero",
      round: 3,
      heroId: "pugilist-history",
      heroName: "Ariane",
      monsterId: "rat-c",
      monsterName: "Rat pestifere",
      skillId: "cleaving_strike",
      skillName: "Frappe circulaire",
      damageType: "physical",
      hit: 1,
      hitCount: 1,
      critical: false,
      damage: 6,
      enemyHp: 44,
      enemyMaxHp: 50,
      message: "La frappe circulaire touche le troisieme ennemi.",
    },
  ],
  rewards: { gold: 0, loot: [] },
} satisfies CanonicalDungeonEncounterRecord;

// CDI-114 review: start, renewal and expiry of buffs and debuffs, one step at a time.
const statusEffectsScenarioLabels = [
  "Mise en place",
  "Bonus · Posture défensive → Ariane (2 tours)",
  "Coup ennemi · le bonus reste affiché",
  "Round 2 · Malus · Cri affaiblissant → Rat des canaux",
  "Round 2 · Bonus collectif · Chant inspirant → tout le groupe",
  "Round 2 · Renouvellement · Posture défensive repart à 2 tours",
  "Round 3 · chaque effet n'a plus qu'un tour",
  "Round 4 · fin de tous les effets",
  "Résultat du combat",
] as const;

const serverStatusEffectsReview = serverStatusEffects
  ? createServerStatusEffectsReview()
  : combatReview ? createReaderReview(createReviewRecord(combatReview.id, harnessParams.get("pack"))) : null;

const statusEffectsRecord = {
  encounterId: "status-effects-harness",
  dungeonId: "undercity",
  kind: "fight",
  floor: 3,
  room: 4,
  outcome: "victory",
  roundCount: 4,
  enemy: { id: "rat-pack", name: "Meute des cryptes", hp: 0, maxHp: 150 },
  enemies: [
    { id: "rat-a", name: "Rat des canaux", hp: 0, maxHp: 50, role: "ordinary" },
    { id: "rat-b", name: "Rat galeux", hp: 0, maxHp: 50, role: "protector" },
    { id: "rat-c", name: "Rat pestifere", hp: 0, maxHp: 50, role: "support" },
  ],
  initialActors: {
    v: 1,
    h: [
      ["status-novice", "Novice_Female_0", 60, 60, 20, 20, 0],
      ["status-warrior", "Guerrier_Female_1", 70, 70, 16, 16, 0],
      ["status-aede", "A\u00e8de_Female_1", 50, 50, 60, 60, 0],
      ["status-acolyte", "Acolyte_Male_1", 55, 55, 12, 12, 0],
    ],
    b: "rat-pack",
    e: [["a", 50, 50], ["b", 50, 50], ["c", 50, 50]],
  },
  transcript: [
    { sequence: 0, type: "encounter.started", message: "La meute encercle l'escouade." },
    {
      sequence: 1, type: "hero.skill.buff", category: "combat-hero", round: 1,
      heroId: "status-novice", heroName: "Ariane", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "guard_stance", skillName: "Posture défensive", durationRounds: 2, targets: ["h", 0],
      sourceMana: [20, 2, 20], message: "Ariane adopte une posture défensive.",
    },
    {
      sequence: 2, type: "enemy.hit", category: "combat-enemy", round: 1,
      heroId: "status-novice", heroName: "Ariane", monsterId: "rat-a", monsterName: "Rat des canaux",
      damageType: "physical", damage: 4, heroHpBefore: 60, heroHp: 56, heroMaxHp: 60,
      message: "Le rat mord Ariane.",
    },
    {
      sequence: 3, type: "hero.skill.debuff", category: "combat-hero", round: 2,
      heroId: "status-warrior", heroName: "Borin", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "weakening_shout", skillName: "Cri affaiblissant", durationRounds: 2, targets: ["e", 0],
      sourceMana: [16, 0, 16], message: "Borin pousse un cri affaiblissant.",
    },
    {
      sequence: 4, type: "hero.skill.buff", category: "combat-hero", round: 2,
      heroId: "status-aede", heroName: "Lyra", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "inspiring_song", skillName: "Chant inspirant", durationRounds: 2, targets: ["h", 0, 1, 2, 3],
      sourceMana: [60, 4, 60], message: "Lyra entonne un chant inspirant.",
    },
    {
      sequence: 5, type: "hero.skill.buff", category: "combat-hero", round: 2,
      heroId: "status-novice", heroName: "Ariane", monsterId: "rat-a", monsterName: "Rat des canaux",
      skillId: "guard_stance", skillName: "Posture défensive", durationRounds: 2, targets: ["h", 0],
      sourceMana: [20, 2, 20], message: "Ariane reprend sa posture défensive.",
    },
    {
      sequence: 6, type: "hero.hit", category: "combat-hero", round: 3,
      heroId: "status-warrior", heroName: "Borin", monsterId: "rat-a", monsterName: "Rat des canaux",
      damage: 50, enemyHp: 0, enemyMaxHp: 50, message: "Borin abat le rat des canaux.",
    },
    {
      sequence: 7, type: "hero.hit", category: "combat-hero", round: 4,
      heroId: "status-novice", heroName: "Ariane", monsterId: "rat-b", monsterName: "Rat galeux",
      damage: 50, enemyHp: 0, enemyMaxHp: 50, message: "Ariane abat le rat galeux.",
    },
    { sequence: 8, type: "encounter.victory", message: "La meute est dispersée." },
  ],
  rewards: { gold: 0, loot: [] },
} satisfies CanonicalDungeonEncounterRecord;

const treasureRecord = {
  encounterId: "treasure-harness",
  dungeonId: "undercity",
  kind: "treasure",
  floor: 3,
  room: 4,
  outcome: "victory",
  roundCount: 0,
  enemy: null,
  initialActors: initialParty,
  transcript: [
    { sequence: 0, type: "encounter.started" },
    { sequence: 1, type: "treasure.opened", treasureOutcome: "item" },
    { sequence: 2, type: "reward.gold", gold: 17 },
    { sequence: 3, type: "reward.material", materialId: "metal_scrap", name: "Débris métalliques", rarity: "common", count: 2 },
  ],
  rewards: {
    gold: 17,
    loot: [{ type: "material", materialId: "metal_scrap", name: "Débris métalliques", rarity: "common", count: 2 }],
  },
} satisfies CanonicalDungeonEncounterRecord;

const restRecord = {
  encounterId: "rest-harness",
  dungeonId: "undercity",
  kind: "rest",
  floor: 3,
  room: 5,
  outcome: "victory",
  roundCount: 0,
  enemy: null,
  initialActors: {
    ...initialParty,
    h: [
      ["ariane", "Guerrier_Female_1", 40, 100, 5, 20, 0],
      ["mage-history", "Mage_Male_2", 0, 80, 0, 20, 1],
      ["archer-history", "Archer_Female_7", 95, 100, 19, 20, 0],
      ["acolyte-history", "Acolyte_Male_1", 0, 90, 2, 18, 1],
    ],
  },
  transcript: [
    { sequence: 0, type: "rest.started" },
    {
      sequence: 1,
      type: "party.restored",
      heroes: [
        { heroId: "ariane", hpBefore: 40, hpAfter: 60, manaBefore: 5, manaAfter: 9, revived: false },
        { heroId: "mage-history", hpBefore: 0, hpAfter: 16, manaBefore: 0, manaAfter: 4, revived: true },
        { heroId: "archer-history", hpBefore: 95, hpAfter: 100, manaBefore: 19, manaAfter: 20, revived: false },
        { heroId: "acolyte-history", hpBefore: 0, hpAfter: 18, manaBefore: 2, manaAfter: 6, revived: true },
      ],
    },
  ],
  rewards: { gold: 0, loot: [] },
} satisfies CanonicalDungeonEncounterRecord;

function createChallengeRecord(
  kind: typeof DUNGEON_CHALLENGE_KINDS[number],
  outcome: "victory" | "defeat",
): CanonicalDungeonEncounterRecord {
  const success = outcome === "victory";
  const partyChanges = challengeInitialParty.h.map(([heroId, , currentHp, , currentMana]) => ({
    heroId,
    hpBefore: currentHp,
    hpAfter: Math.max(1, currentHp - 3),
    manaBefore: currentMana,
    manaAfter: currentMana,
  }));
  const manaRecovery = challengeInitialParty.h.map(([heroId, , currentHp, , currentMana, maximumMana]) => ({
    heroId,
    hpBefore: currentHp,
    hpAfter: currentHp,
    manaBefore: currentMana,
    manaAfter: Math.min(maximumMana, currentMana + 4),
  }));
  const resolvedChanges = kind === "enigma" || kind === "ritual" ? manaRecovery : [];
  const failedChanges = kind === "trap" || kind === "ambush" || kind === "obstacle"
    ? partyChanges
    : kind === "enigma" || kind === "ritual"
      ? [{
          heroId: "archer-history",
          hpBefore: 55,
          hpAfter: 55,
          manaBefore: 19,
          manaAfter: 17,
        }]
      : [];
  const gold = success && (kind === "enigma" || kind === "ambush" || kind === "negotiation") ? 12 : 0;
  return {
    encounterId: `challenge-${kind}-${outcome}-harness`,
    dungeonId: "undercity",
    kind,
    floor: 8,
    room: 4,
    outcome,
    roundCount: 0,
    enemy: null,
    initialActors: challengeInitialParty,
    transcript: [
      { sequence: 0, type: "encounter.started", message: `La salle impose l'épreuve ${kind}.` },
      {
        sequence: 1,
        type: "challenge.hero_selected",
        heroId: "archer-history",
        heroName: "Céleste",
        probabilityPercent: 72,
        message: "Céleste est la mieux préparée.",
      },
      {
        sequence: 2,
        type: "challenge.attempted",
        heroId: "archer-history",
        heroName: "Céleste",
        luckRoll: 4,
        score: 18,
        difficulty: 20,
        message: "Céleste tente l'épreuve.",
      },
      {
        sequence: 3,
        type: success ? "challenge.succeeded" : "challenge.failed",
        heroId: "archer-history",
        heroName: "Céleste",
        message: success ? "L'épreuve est réussie." : "L'épreuve échoue.",
      },
      success
        ? {
            sequence: 4,
            type: `challenge.${kind}.resolved`,
            heroId: "archer-history",
            heroName: "Céleste",
            goldGained: gold,
            heroChanges: resolvedChanges,
            message: "La voie est sécurisée.",
          }
        : {
            sequence: 4,
            type: `challenge.${kind}.consequence`,
            goldLost: kind === "negotiation" ? 7 : 0,
            heroChanges: failedChanges,
            message: "L'épreuve impose sa conséquence sans arrêter l'expédition.",
          },
      ...(gold > 0 ? [{ sequence: 5, type: "reward.gold", gold, message: `+${gold} or.` }] : []),
    ],
    rewards: { gold, loot: [] },
  };
}

const SOLO_EFFECTS = [
  ["inspiring_song", "Puissance"], ["sacred_barrier", "Protection"], ["provocation", "Provocation"],
  ["weakening_shout", "Affaiblissement"], ["holy_mark", "Vulnérabilité"],
  ["minor_heal", "Soin mineur"], ["wild_regrowth", "Repousse sauvage"], ["holy_smite", "Châtiment sacré"],
  ["enemy.support", "Soin ennemi"], ["soothing_song", "Chant apaisant"],
  ["fire_bolt", "Trait de feu"], ["ice_shard", "Éclat de glace"], ["lightning_bolt", "Trait de foudre"],
  ["water_lance", "Lance d’eau"], ["stone_spike", "Pointe de pierre"], ["wind_blade", "Lame de vent"],
  ["flame_thrower", "Lance-flammes"], ["lightning_arc", "Arc électrique"],
  ["overcharged_core", "Noyau surchargé"], ["static_trap", "Piège statique"],
  ["hero.hit", "Tir de base"], ["precise_shot", "Tir précis"], ["piercing_arrow", "Flèche perforante"],
  ["crippling_shot", "Tir handicapant"], ["enemy.hit", "Tir ennemi"], ["enemy.dodged", "Tir esquivé"],
] as const;
const SOLO_TIMELINES = (["shots", "support", "sacred", "elements", "devices"] satisfies CombatReviewId[])
  .flatMap((id) => COMBAT_REVIEWS[id].fights.map((fight) => createReviewRecord(id, fight.id)))
  .map((record) => createEncounterSceneTimeline(record, historicalHeroNames));
type SoloTimeline = (typeof SOLO_TIMELINES)[number];

/** First step of a fight that draws the effect: not every basic attack is a shot. */
function soloView(timeline: SoloTimeline, effectId: string) {
  for (const [index, step] of timeline.steps.entries()) {
    if ((step.skillId ?? step.type) !== effectId) continue;
    const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
    if (view.actors.some((actor) => actor.spellCast || actor.statusCast)) return view;
  }
  return null;
}

function SoloEffectReview() {
  const [skillId, setSkillId] = useState<string>(SOLO_EFFECTS[0][0]);
  const [crew, setCrew] = useState("");
  const [portrait, setPortrait] = useState("Female_1");
  const [loop, setLoop] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setLoop((value) => value + 1), 3200);
    return () => window.clearInterval(timer);
  }, [skillId]);
  const view = useMemo(() => {
    const formation = CREWS.find((candidate) => candidate.id === crew);
    const timelines = [
      ...(formation ? [createEncounterSceneTimeline(createCrewRecord(formation, `Mage_${portrait}`, `Artificier_${portrait}`, `Archer_${portrait}`), historicalHeroNames)] : []),
      ...SOLO_TIMELINES,
    ];
    for (const timeline of timelines) {
      const found = soloView(timeline, skillId);
      if (found) return found;
    }
    throw new Error(`SOLO_EFFECT_NOT_SHOWN:${skillId}`);
  }, [crew, portrait, skillId]);
  return <main className="mx-auto w-full max-w-[1200px] p-6">
    <nav aria-label="Effet à revoir" className="mb-3 flex flex-wrap gap-2 text-amber-100">
      {SOLO_EFFECTS.map(([id, label]) => <button
        key={id}
        aria-pressed={id === skillId}
        className="rounded border border-amber-700 px-3 py-2 aria-pressed:bg-amber-800"
        onClick={() => { setSkillId(id); setLoop(0); }}
        type="button"
      >{label}</button>)}
      {/* Attack spells and devices only: the same effect on other enemies and other heroes. */}
      <select aria-label="Adversaires" className="bg-stone-900 px-3 py-2" value={crew} onChange={(event) => { setCrew(event.target.value); setLoop(0); }}>
        <option value="">Adversaires de la revue</option>
        {CREWS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
      <select aria-label="Héros" className="bg-stone-900 px-3 py-2" value={portrait} onChange={(event) => { setPortrait(event.target.value); setLoop(0); }}>
        {["Female", "Male"].flatMap((gender) => Array.from({ length: 10 }, (_, index) => `${gender}_${index + 1}`))
          .map((id) => <option key={id} value={id}>{id}</option>)}
      </select>
    </nav>
    <DungeonCombatScene view={{
      ...view,
      actionKey: `${view.actionKey}:solo-${loop}`,
      effects: [],
      // A group song covers the team and a bolt needs its caster; the others are judged on one target.
      actors: skillId === "soothing_song" || skillId === "crippling_shot" || view.actionMode === "magic" || view.actionMode === "projectile" ? view.actors
        : view.actors.filter((actor) => actor.statusCast || actor.spellCast).slice(0, 1),
    }} />
  </main>;
}

function Harness() {
  const [mutationCount, setMutationCount] = useState(0);
  const [scenarioStep, setScenarioStep] = useState(1);
  const [scenarioReplay, setScenarioReplay] = useState(0);
  const [contactPilotReplay, setContactPilotReplay] = useState(0);
  const [serverAutoPlayback, setServerAutoPlayback] = useState(true);
  const [serverPlaybackReplay, setServerPlaybackReplay] = useState(0);
  const [contactPilotSeenCounts, setContactPilotSeenCounts] = useState<number[]>([]);
  const [harnessAnimationsEnabled, setHarnessAnimationsEnabled] = useState(animationsEnabled);
  const [heroes, setHeroes] = useState<Hero[]>(guild ? guildHeroes : [
    makeHero({ id: "ariane", name: "Ariane", isActive: true, currentMana: 7 }),
    makeHero({ id: "borin", name: "Borin", isActive: false, currentHp: 16 }),
    makeHero({ id: "celia", name: "Célia", isActive: false, currentHp: 0 }),
  ]);
  const {
    encounterPlayback: contactPilotPlayback,
    playbackSpeed: contactPilotSpeed,
    changePlaybackSpeed: changeContactPilotSpeed,
    playEncounterTranscript: playContactPilot,
    resetEncounterPlayback: resetContactPilot,
  } = useEncounterPlayback("dungeon", "browser-contact-pilot");

  useEffect(() => {
    if (!continuousContactPilot) return undefined;
    void playContactPilot(contactPilotRecord, { revision: `cdi-113-${contactPilotReplay}` });
    return () => resetContactPilot("browser-contact-pilot");
  }, [contactPilotReplay, playContactPilot, resetContactPilot]);

  // The server review plays through the same reader as the game, at its pace.
  useEffect(() => {
    if (!serverStatusEffectsReview || !serverAutoPlayback) return undefined;
    void playContactPilot(serverStatusEffectsReview.record, { revision: `cdi-114-server-${serverPlaybackReplay}` });
    return () => resetContactPilot("browser-contact-pilot");
  }, [serverAutoPlayback, serverPlaybackReplay, playContactPilot, resetContactPilot]);

  useEffect(() => {
    if (!continuousContactPilot || !contactPilotPlayback) return;
    setContactPilotSeenCounts((counts) => (
      counts.at(-1) === contactPilotPlayback.visibleCount
        ? counts
        : [...counts, contactPilotPlayback.visibleCount]
    ));
  }, [contactPilotPlayback]);
  const recordMutation = () => setMutationCount((count) => count + 1);
  const toggleHero = (heroId: string) => {
    recordMutation();
    setHeroes((current) => current.map((hero) => hero.id === heroId ? { ...hero, isActive: !hero.isActive } : hero));
  };

  if (combatSceneOnly) {
    if (requestedChallenge) {
      const record = withHeroReview(createChallengeRecord(requestedChallenge, requestedChallengeOutcome));
      const view = createEncounterView(record, historicalHeroNames, {
        visibleCount,
        complete: playbackComplete,
      });
      return <main className="mx-auto w-full max-w-[1200px] p-6">
        <CurrentEncounterPanel
          view={view}
          canMutate
          activeHeroCount={4}
          isExploring={false}
          animationsEnabled={animationsEnabled}
          animationsRunning={animationsEnabled}
          onExplore={() => undefined}
          onToggleAnimations={() => undefined}
        />
      </main>;
    }
    const selectedRecord = continuousContactPilot ? contactPilotRecord : withHeroReview(statusEffectsReview
      ? statusEffectsRecord
      : serverStatusEffectsReview
      ? serverStatusEffectsReview.record
      : advancedCombat
      ? advancedCombatRecord
      : requestedBlueprint
      ? createUndercityEncounterRecord(
          requestedBlueprint.blueprint,
          requestedBlueprint.zone.boss.id,
          requestedKingPhaseTwo && requestedBlueprint.blueprint.id === "rat-king",
        )
      : encounterRecord);
    if (integratedCombat) {
      const serverAutoActive = serverStatusEffectsReview !== null && serverAutoPlayback;
      const readerPlayback = continuousContactPilot || serverAutoActive;
      const scenarioActive = ((advancedCombat || statusEffectsReview) && visualScenario)
        || (serverStatusEffectsReview !== null && !serverAutoPlayback);
      const scenarioLabels: readonly string[] = statusEffectsReview
        ? statusEffectsScenarioLabels
        : serverStatusEffectsReview
        ? serverStatusEffectsReview.labels
        : advancedCombatScenarioLabels;
      const nextEffectChange = serverStatusEffectsReview?.effectChangeSteps.find((step) => step > scenarioStep);
      const activeScenarioStep = scenarioActive ? scenarioStep : visibleCount;
      const encounterView = createEncounterView(
        selectedRecord,
        historicalHeroNames,
        readerPlayback
          ? contactPilotPlayback ?? { visibleCount: 0, complete: false }
          : {
              visibleCount: activeScenarioStep,
              complete: scenarioActive
                ? activeScenarioStep === scenarioLabels.length
                : playbackComplete,
            },
      );
      const view = scenarioActive && encounterView.visualScene
        ? {
            ...encounterView,
            visualScene: {
              ...encounterView.visualScene,
              actionKey: `${encounterView.visualScene.actionKey}:replay-${scenarioReplay}`,
            },
          }
        : encounterView;
      return <main
        className="mx-auto w-full max-w-[1200px] p-6"
        data-playback-complete={continuousContactPilot ? contactPilotPlayback?.complete ?? false : undefined}
        data-playback-seen-counts={continuousContactPilot ? contactPilotSeenCounts.join(",") : undefined}
        data-playback-visible-count={continuousContactPilot ? contactPilotPlayback?.visibleCount ?? 0 : undefined}
        data-testid={continuousContactPilot ? "contact-pilot-reader" : undefined}
      >
        {serverAutoActive && <nav
          aria-label="Contrôles de la lecture du combat serveur"
          className="mb-3 flex min-h-12 items-center justify-between gap-3 rounded border border-amber-800 bg-[#110b06] px-3 py-2 text-amber-100"
          data-testid="server-status-effects-controls"
        >
          <span>
            {combatReview?.title ?? "Combat produit par le résolveur serveur"} · étape {contactPilotPlayback?.visibleCount ?? 0}/{scenarioLabels.length}
          </span>
          {combatReview && combatReview.fights.length > 1 && <span className="flex flex-wrap gap-2">{combatReview.fights.map(({ id, label }) => (
            <a key={id} className="underline" href={`?combat-scene=1&integrated=1&status-effects=${combatReview.id}&pack=${id}`}>{label}</a>
          ))}</span>}
          <div className="flex gap-2">
            <button
              className="rounded border border-amber-700 px-3 py-2"
              onClick={() => setServerPlaybackReplay((replay) => replay + 1)}
              type="button"
            >
              Rejouer
            </button>
            <button
              className="rounded border border-amber-700 px-3 py-2"
              onClick={() => {
                // A finished fight restarts from the first step: opening on the last one would disable every "next" button.
                setScenarioStep(contactPilotPlayback?.complete ? 1 : Math.max(1, contactPilotPlayback?.visibleCount ?? 1));
                setServerAutoPlayback(false);
              }}
              type="button"
            >
              Pas à pas
            </button>
          </div>
        </nav>}
        {continuousContactPilot && <nav
          aria-label="Contrôles du pilote de contact"
          className="mb-3 flex min-h-12 items-center justify-between gap-3 rounded border border-amber-800 bg-[#110b06] px-3 py-2 text-amber-100"
        >
          <span>{pugilistPilot ? "Balayage, poing tellurique, zéphyr et combo" : contactFamilies ? "Frappes légères, lourdes, estoc et double entaille" : "Pilote de contact automatique"}</span>
          <button
            className="rounded border border-amber-700 px-3 py-2"
            onClick={() => {
              setContactPilotSeenCounts([]);
              setContactPilotReplay((replay) => replay + 1);
            }}
            type="button"
          >
            Rejouer
          </button>
        </nav>}
        {scenarioActive && <nav
          aria-label="Contrôles du scénario de combat avancé"
          className="mb-3 flex min-h-12 items-center justify-between gap-3 rounded border border-amber-800 bg-[#110b06] px-3 py-2 text-amber-100"
          data-testid="advanced-combat-scenario-controls"
        >
          <button
            className="rounded border border-amber-700 px-3 py-2 disabled:opacity-40"
            disabled={scenarioStep <= 1}
            onClick={() => setScenarioStep((step) => Math.max(1, step - 1))}
            type="button"
          >
            Précédente
          </button>
          <div className="text-center">
            <output className="block font-serif text-sm font-bold" data-testid="advanced-combat-scenario-step">
              Étape {scenarioStep}/{scenarioLabels.length}
            </output>
            <span className="text-xs text-amber-200">{scenarioLabels[scenarioStep - 1]}</span>
          </div>
          <div className="flex gap-2">
            <button
              className="rounded border border-amber-700 px-3 py-2"
              onClick={() => setScenarioReplay((replay) => replay + 1)}
              type="button"
            >
              Rejouer
            </button>
            {serverStatusEffectsReview && <button
              className="rounded border border-amber-700 px-3 py-2"
              onClick={() => {
                setServerPlaybackReplay((replay) => replay + 1);
                setServerAutoPlayback(true);
              }}
              type="button"
            >
              Lecture auto
            </button>}
            {serverStatusEffects && <button
              className="rounded border border-amber-700 px-3 py-2 disabled:opacity-40"
              disabled={nextEffectChange === undefined}
              onClick={() => nextEffectChange && setScenarioStep(nextEffectChange)}
              type="button"
            >
              Effet suivant
            </button>}
            <button
              className="rounded border border-amber-700 px-3 py-2 disabled:opacity-40"
              disabled={scenarioStep >= scenarioLabels.length}
              onClick={() => setScenarioStep((step) => Math.min(scenarioLabels.length, step + 1))}
              type="button"
            >
              Suivante
            </button>
          </div>
        </nav>}
        <CurrentEncounterPanel
          view={view}
          canMutate
          activeHeroCount={4}
          isExploring={false}
          animationsEnabled={harnessAnimationsEnabled}
          animationsRunning={harnessAnimationsEnabled}
          playbackSpeed={contactPilotSpeed}
          actionSpeed={contactPilotPlayback?.speed}
          onChangePlaybackSpeed={readerPlayback ? changeContactPilotSpeed : undefined}
          onExplore={() => undefined}
          onToggleAnimations={() => setHarnessAnimationsEnabled((enabled) => !enabled)}
        />
      </main>;
    }
    const scene = createEncounterSceneProjection(
      selectedRecord,
      new Map([
        ["ariane", "Ariane"],
        ["pugilist-history", "Ariane"],
        ["mage-history", "Milo"],
        ["archer-history", "Céleste"],
        ["acolyte-history", "Abel"],
      ]),
      { visibleCount, complete: playbackComplete },
    );
    const view = createDungeonCombatSceneView(
      scene,
      selectedRecord.enemies?.map((enemy) => ({ id: enemy.id, role: enemy.role })) ?? [],
    );
    return <main className="mx-auto w-full max-w-[1200px] p-6">
      <DungeonCombatScene view={view} animationsEnabled={animationsEnabled} />
      <button type="button" className="mt-4 min-h-12 w-full rounded border border-amber-700 bg-amber-950 px-4 text-amber-100">Explorer la salle</button>
    </main>;
  }

  if (nonCombatScene) {
    const record = withHeroReview(nonCombatScene === "treasure" ? treasureRecord : restRecord);
    const timeline = createEncounterSceneTimeline(record, historicalHeroNames);
    const scene = projectEncounterScene(timeline);
    const view = createDungeonNonCombatSceneView(record, timeline, scene);
    if (!view) throw new Error(`Scène non-combat inconnue : ${nonCombatScene}`);
    return <main className="mx-auto w-full max-w-[1200px] p-6">
      <DungeonCombatScene view={view} />
      <button type="button" className="mt-4 min-h-12 w-full rounded border border-amber-700 bg-amber-950 px-4 text-amber-100">Explorer la salle</button>
    </main>;
  }

  const team = heroes.filter((hero) => hero.isActive).map((hero) => hero.id);
  const progress = createUndercityProgress(guild ? heroes.map((hero) => hero.id) : ["ariane", "borin", "celia"], 2);
  const page = <>
    <output data-testid="mutation-count" className="sr-only">{mutationCount}</output>
    <DungeonPage
      heroes={heroes}
      activeDungeonFloor={3}
      activeDungeonRoom={4}
      autoExplore={false}
      dungeonProgress={checkpoint ? { ...progress, expedition: { ...progress.expedition, phase: "checkpoint_decision", checkpointFloor: 5, segmentHeroIds: team, knockedOutHeroIds: team.slice(1, 2) } } : progress}
      battleLogs={[{ id: "colony", timestamp: "10:00", message: "Récolte terminée", type: "info", category: "colony" }]}
      highestFloorReached={4}
      campLevel={2}
      canMutate={!readOnly}
      onToggleAutoExplore={recordMutation}
      activeEncounter={null}
      encounterHistory={[encounterRecord]}
      encounterPlayback={{ encounterId: "encounter-harness", visibleCount, complete: playbackComplete }}
      isExploring={false}
      onExplore={recordMutation}
      onChangeFloor={recordMutation}
      onRetreatParty={recordMutation}
      onClearBattleLogs={recordMutation}
      onResetLevel={recordMutation}
      onResume={recordMutation}
      onSelectFarmZone={recordMutation}
      pendingClassTransitions={[]}
      onCheckpointDecision={recordMutation}
      onToggleHeroActive={toggleHero}
    />
  </>;
  if (!guild) return <main className="mx-auto w-full max-w-[1440px] p-3 sm:p-6">{page}</main>;
  return <AppShell
    header={<ResourceHeader cityName="Valbois" authenticated resources={{ gold: 1240, food: 380, wood: 210, stone: 160, ore: 95 }} rates={{ food: 1, wood: 1, stone: 1, ore: 1 }} accountActive={false} onOpenAccount={() => {}} />}
    statusLayer={null}
    navigation={<PrimaryNavigation activeTab="dungeon" authenticated onChange={() => {}} />}
  >{page}</AppShell>;
}

createRoot(document.getElementById("root")!).render(soloEffectReview ? <SoloEffectReview /> : <Harness />);
