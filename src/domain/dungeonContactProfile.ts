import type { EncounterSceneActor, EncounterSceneStep } from "./encounterSceneProjection";
import { parseHeroPortraitCacheKey } from "./heroPortrait";
import { getRecordedStrike, HEAVY_WEAPONS, type MeleeStrike } from "./weaponStrike";

export type DungeonWeaponStyle = "light" | "heavy" | "thrust" | "blunt" | "fist" | "kick" | "sweep";
export interface DungeonCreatureAttack {
  style: "bite" | "pinch" | "slime" | "claw" | "suction";
  /** Follows the attacker, not its target. */
  size: number;
  matter?: "green" | "blue";
}
export type DungeonContactStyle = DungeonWeaponStyle | DungeonCreatureAttack["style"];

// Weapon drawn on the sprite: skills, and basic attacks recorded without their weapon (CDI-162). Indices 10–19 reuse the same ten guards.
// Sources: CDI-148 matrix, CDI-149/150 registers and normalized guards.
const heroStyles: Record<string, Record<string, string>> = {
  Novice: { Male: "llltlltllt", Female: "ltlltlltll" },
  Guerrier: { Male: "llhthhhhll", Female: "htlhlhhlht" },
  Voleur: { Male: "llltlltllt", Female: "tllllttltt" },
};

const enemyStyles: Record<string, DungeonWeaponStyle> = {
  "smuggler-escort:a": "light",
  "hound-handler:b": "light",
  "tribute-cutthroat:a": "light",
  "smuggler-captain:a": "light",
  "smuggler-captain:b": "light",
  "tribute-collector:a": "light",
  "banished-sentinel:a": "light",
  "barricade-warden:a": "light",
  "outcast-standard-bearer:b": "light",
  "chamberlain-escort:a": "light",
  "rat-king:a": "light",
  "rat-king:b": "light",
  "dead-water-warden:a": "heavy",
  "court-champion:a": "heavy",
  "king-herald:a": "heavy",
  "rat-king:c": "heavy",
  "refuge-warden:a": "thrust",
  "exile-patrol:a": "thrust",
  "barricade-warden:b": "thrust",
};

/** Basic attack of the classes that have no blade (CDI-160); archers shoot. */
const HERO_BLUNT_SIZES: Record<string, number> = {
  Pugiliste: 1, Druide: 0.85, Acolyte: 0.8, Artificier: 0.8, Mage: 0.75, "Aède": 0.75,
};

/** Blows without an edge (CDI-160), by size: ram, maces, staffs and tools, then bare hands of the healers. */
const ENEMY_BLUNT_SIZES: Record<string, number> = {
  "barricade-colossus:a": 1.35,
  "valve-sentinel:a": 1.1,
  "tribute-collector:b": 1.1,
  "bastion-defenders:a": 1,
  "outcast-standard-bearer:a": 1,
  "court-guard:a": 1,
  "chamberlain-escort:b": 0.9,
  "king-herald:b": 0.9,
  "goblin-scavengers:a": 0.8,
  "goblin-scavengers:b": 0.8,
  "smuggler-escort:c": 0.7,
  "smuggler-captain:c": 0.7,
  "tribute-collector:c": 0.7,
  "bastion-defenders:c": 0.7,
  "barricade-warden:c": 0.7,
  "outcast-standard-bearer:c": 0.7,
  "court-guard:c": 0.7,
  "chamberlain-escort:c": 0.7,
  "king-herald:c": 0.7,
};

/** CDI-120: the body part that hits. The other enemies fight with a weapon. */
export const CREATURE_ATTACKS: Record<string, DungeonCreatureAttack> = {
  "rat-pack:a": { style: "bite", size: 0.85 },
  "rat-pack:b": { style: "bite", size: 0.85 },
  "rat-pack:c": { style: "bite", size: 0.85 },
  "beetle-swarm:a": { style: "bite", size: 0.75 },
  "beetle-swarm:b": { style: "bite", size: 0.75 },
  "beetle-swarm:c": { style: "bite", size: 0.75 },
  "colossal-rat:a": { style: "bite", size: 1.15 },
  "sewer-warden:a": { style: "bite", size: 1.05 },
  "sewer-warden:b": { style: "bite", size: 1.05 },
  "hound-handler:a": { style: "bite", size: 1 },
  "water-parasites:c": { style: "bite", size: 0.95 },
  "court-vermin:a": { style: "bite", size: 0.95 },
  "vermin-mother:a": { style: "claw", size: 1.2 },
  "court-vermin:b": { style: "claw", size: 1.1 },
  "water-parasites:a": { style: "suction", size: 1 },
  "cistern-leeches:a": { style: "suction", size: 0.8 },
  "cistern-leeches:b": { style: "suction", size: 0.8 },
  "water-parasites:b": { style: "pinch", size: 1 },
  "valve-sentinel:b": { style: "pinch", size: 1 },
  "pipe-slime:a": { style: "slime", size: 1, matter: "green" },
  "reservoir-slime:a": { style: "slime", size: 1.1, matter: "blue" },
  // CDI-127: without his axe, the King fights with his body.
  "rat-king:c:monstrous": { style: "claw", size: 1.45 },
};

export interface DungeonContactProfile {
  style: DungeonContactStyle;
  pace: "normal" | "heavy" | "quick" | "double" | "earth" | "wind" | "combo" | "sweep";
  contacts: number[];
  durationMs: number;
  /** Size of a blunt hit, 1 by default. */
  size?: number;
  creature?: DungeonCreatureAttack;
  /** Drawing of a basic attack, by type of weapon (CDI-162). */
  strike?: MeleeStrike;
}

const STYLE_STRIKES: Partial<Record<DungeonContactStyle, MeleeStrike>> = { light: "slash", heavy: "slash", thrust: "stab", blunt: "smash" };

export function getDungeonContactProfile(
  step: EncounterSceneStep | null,
  source: EncounterSceneActor | undefined,
): DungeonContactProfile | null {
  if (!step || !source) return null;
  const creature = source.contentKey
    ? CREATURE_ATTACKS[source.visualVariant ? `${source.contentKey}:${source.visualVariant}` : source.contentKey] : undefined;
  const identity = source.visualKey ? parseHeroPortraitCacheKey(source.visualKey) : null;
  const recorded = getRecordedStrike(step);
  const recordedStyle: DungeonWeaponStyle | null = recorded === "slash" ? HEAVY_WEAPONS.includes(step.weaponType!) ? "heavy" : "light"
    : recorded === "stab" ? "thrust" : recorded === "smash" ? "blunt" : null;
  if (recorded && !recordedStyle) return null;
  const size = recorded ? undefined : identity ? HERO_BLUNT_SIZES[identity.classType]
    : source.contentKey ? ENEMY_BLUNT_SIZES[source.contentKey] : undefined;
  const skill = step.type === "hero.skill.damage" ? step.skillId : null;
  const code = identity
    ? heroStyles[identity.classType]?.[identity.gender]?.[identity.variant % 10]
    : null;
  const weaponStyle = recordedStyle ?? (code
    ? code === "t" ? "thrust" : code === "h" ? "heavy" : "light"
    : creature?.style ?? (size ? "blunt" : source.contentKey ? enemyStyles[source.contentKey] : undefined));
  const pugilist = identity?.classType === "Pugiliste";
  const style = skill === "cleaving_strike" && weaponStyle ? "sweep"
    : pugilist && (skill === "earthen_fist" || skill === "rapid_combo") ? "fist"
    : pugilist && skill === "zephyr_strike" ? "kick" : weaponStyle;
  if (!style) return null;
  const pace = skill === "heavy_blow" ? "heavy"
    : skill === "quick_shiv" ? "quick"
    : skill === "double_cut" ? "double"
    : style === "sweep" ? "sweep"
    : pugilist && skill === "earthen_fist" ? "earth"
    : pugilist && skill === "zephyr_strike" ? "wind"
    : pugilist && skill === "rapid_combo" ? "combo" : "normal";
  if (step.type === "hero.skill.damage" && pace === "normal") return null;
  const hits = step.impacts.filter((impact) => impact.sourceActorId === source.id
    && (impact.kind === "damage" || impact.kind === "defeat" || impact.kind === "dodge"));
  if (hits.length === 0) return null;
  // The trace is authoritative: hitCount is advertised, not proof of a second hit.
  const contacts = pace === "double" || pace === "combo"
    ? hits.map((_, index) => 110 + (index * 80))
    : [pace === "heavy" || pace === "earth" ? 220 : pace === "quick" ? 96 : pace === "wind" ? 180 : 160];
  const strike = pace === "normal" && !creature ? STYLE_STRIKES[style] : undefined;
  return { style, pace, contacts, ...(strike ? { strike } : {}), ...(creature ? { creature } : {}), ...(style === "blunt" && size ? { size } : {}), durationMs: pace === "quick" ? 240 : pace === "combo" ? 500 : 400 };
}
