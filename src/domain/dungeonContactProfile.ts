import type { EncounterSceneActor, EncounterSceneStep } from "./encounterSceneProjection";
import { parseHeroPortraitCacheKey } from "./heroPortrait";

export type DungeonContactStyle = "light" | "heavy" | "thrust";

// Sprite equipment, never inventory. Indices 10–19 reuse the same ten guards.
// Sources: CDI-148 matrix, CDI-149/150 registers and normalized guards.
const heroStyles: Record<string, Record<string, string>> = {
  Novice: { Male: "llltlltllt", Female: "ltlltlltll" },
  Guerrier: { Male: "llhthhhhll", Female: "htlhlhhlht" },
  Voleur: { Male: "llltlltllt", Female: "tllllttltt" },
};

const enemyStyles: Record<string, DungeonContactStyle> = {
  "banished-sentinel:a": "light",
  "exile-patrol:a": "thrust",
};

export interface DungeonContactProfile {
  style: DungeonContactStyle;
  pace: "normal" | "heavy" | "quick" | "double";
  contacts: number[];
  durationMs: number;
}

export function getDungeonContactProfile(
  step: EncounterSceneStep | null,
  source: EncounterSceneActor | undefined,
): DungeonContactProfile | null {
  if (!step || !source) return null;
  const identity = source.visualKey ? parseHeroPortraitCacheKey(source.visualKey) : null;
  const code = identity
    ? heroStyles[identity.classType]?.[identity.gender]?.[identity.variant % 10]
    : null;
  const style = code
    ? code === "t" ? "thrust" : code === "h" ? "heavy" : "light"
    : source.contentKey ? enemyStyles[source.contentKey] : undefined;
  if (!style) return null;
  const skill = step.type === "hero.skill.damage" ? step.skillId : null;
  const pace = skill === "heavy_blow" ? "heavy"
    : skill === "quick_shiv" ? "quick"
    : skill === "double_cut" ? "double" : "normal";
  if (step.type === "hero.skill.damage" && pace === "normal") return null;
  const hits = step.impacts.filter((impact) => impact.sourceActorId === source.id
    && (impact.kind === "damage" || impact.kind === "defeat" || impact.kind === "dodge"));
  if (hits.length === 0) return null;
  // The trace is authoritative: hitCount is advertised, not proof of a second hit.
  const contacts = pace === "double"
    ? hits.map((_, index) => 110 + (index * 80))
    : [pace === "heavy" ? 220 : pace === "quick" ? 96 : 160];
  return { style, pace, contacts, durationMs: pace === "quick" ? 240 : 400 };
}
