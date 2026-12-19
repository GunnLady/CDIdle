import type { EncounterSceneActor, EncounterSceneStep } from "./encounterSceneProjection";
import { parseHeroPortraitCacheKey } from "./heroPortrait";

export type DungeonWeaponStyle = "light" | "heavy" | "thrust" | "fist" | "kick" | "sweep";
export interface DungeonCreatureAttack {
  style: "bite" | "pinch" | "slime" | "claw" | "suction";
  /** Follows the attacker, not its target. */
  size: number;
  matter?: "green" | "blue";
}
export type DungeonContactStyle = DungeonWeaponStyle | DungeonCreatureAttack["style"];

// Sprite equipment, never inventory. Indices 10–19 reuse the same ten guards.
// Sources: CDI-148 matrix, CDI-149/150 registers and normalized guards.
const heroStyles: Record<string, Record<string, string>> = {
  Novice: { Male: "llltlltllt", Female: "ltlltlltll" },
  Guerrier: { Male: "llhthhhhll", Female: "htlhlhhlht" },
  Voleur: { Male: "llltlltllt", Female: "tllllttltt" },
};

const enemyStyles: Record<string, DungeonWeaponStyle> = {
  "banished-sentinel:a": "light",
  "exile-patrol:a": "thrust",
  "rat-king:a": "light",
  "rat-king:b": "light",
  "rat-king:c": "heavy",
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
  creature?: DungeonCreatureAttack;
}

export function getDungeonContactProfile(
  step: EncounterSceneStep | null,
  source: EncounterSceneActor | undefined,
): DungeonContactProfile | null {
  if (!step || !source) return null;
  const creature = source.contentKey
    ? CREATURE_ATTACKS[source.visualVariant ? `${source.contentKey}:${source.visualVariant}` : source.contentKey] : undefined;
  const identity = source.visualKey ? parseHeroPortraitCacheKey(source.visualKey) : null;
  const skill = step.type === "hero.skill.damage" ? step.skillId : null;
  const code = identity
    ? heroStyles[identity.classType]?.[identity.gender]?.[identity.variant % 10]
    : null;
  const weaponStyle = code
    ? code === "t" ? "thrust" : code === "h" ? "heavy" : "light"
    : creature?.style ?? (source.contentKey ? enemyStyles[source.contentKey] : undefined);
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
  return { style, pace, contacts, ...(creature ? { creature } : {}), durationMs: pace === "quick" ? 240 : pace === "combo" ? 500 : 400 };
}
