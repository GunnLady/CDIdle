import type { EncounterSceneImpact } from "./encounterSceneProjection";
import { getRangedStrike, isBasicAttack, type StrikeSource, type StrikeStep } from "./weaponStrike";

/**
 * Spell rendering rule (CDI-124): what the action does sets the movement, its
 * origin the colour and matter, its strength the size. Every heal brings light
 * into the body; heroes and enemies share the basic one.
 */
const ELEMENTAL_EFFECTS = ["fire", "ice", "lightning", "water", "stone", "wind", "flame-jet", "arc",
  "bullet", "arcane", "sound", "shot", "shot-precise", "shot-piercing", "shot-crippling"] as const;
export type ElementalEffect = typeof ELEMENTAL_EFFECTS[number];
export type SpellEffect = "heal" | "heal-nature" | "heal-song" | "smite" | ElementalEffect;

/** Cast on one recorded target; heals carry the real health share before and after. */
export interface SpellCastView {
  effect: SpellEffect;
  from: number;
  to: number;
  /** Every attack was dodged: the projectile flies past. */
  missed?: boolean;
}

/** Heals with their own matter; any other heal uses the basic one. */
const HEAL_MATTERS: Readonly<Record<string, SpellEffect>> = {
  wild_regrowth: "heal-nature",
  soothing_song: "heal-song",
};

const ATTACK_SPELLS: Readonly<Record<string, SpellEffect>> = {
  holy_smite: "smite",
  fire_bolt: "fire",
  ice_shard: "ice",
  lightning_bolt: "lightning",
  water_lance: "water",
  stone_spike: "stone",
  wind_blade: "wind",
  // Artificer devices.
  flame_thrower: "flame-jet",
  lightning_arc: "arc",
  precise_shot: "shot-precise",
  piercing_arrow: "shot-piercing",
};

/** Basic attacks that cross the room (CDI-162). */
export const isRangedStrike = (effect: SpellEffect | null | undefined): boolean => (
  effect === "shot" || effect === "bullet" || effect === "arcane" || effect === "sound"
);
/** Shots (CDI-121) and the other ranged weapons: they carry their own release, whatever the pose or weapon of the sprite. */
export const isShotEffect = (effect: SpellEffect | null | undefined): boolean => isRangedStrike(effect) || (effect?.startsWith("shot") ?? false);

export type EffectSource = StrikeSource;

/** Attacks drawn between the caster and its targets; holy smite comes from above. */
export function isElementalEffect(effect: SpellEffect | undefined): effect is ElementalEffect {
  return (ELEMENTAL_EFFECTS as readonly (string | undefined)[]).includes(effect);
}

/** Artificer buffs and debuffs: the rendering of their category, made of current. */
const DEVICE_STATUS_SKILL_IDS: readonly string[] = ["overcharged_core", "static_trap"];
export const isDeviceStatus = (skillId: string | null): boolean => skillId !== null && DEVICE_STATUS_SKILL_IDS.includes(skillId);

export function getSpellEffect(
  step: StrikeStep | null,
  source?: EffectSource,
): SpellEffect | null {
  if (!step) return null;
  if (isBasicAttack(step)) return getRangedStrike(step, source);
  if (step.type === "hero.skill.debuff" && step.skillId === "crippling_shot") return "shot-crippling";
  if (step.type === "enemy.support") return "heal";
  if (step.type === "hero.skill.heal") {
    return step.skillId && Object.hasOwn(HEAL_MATTERS, step.skillId) ? HEAL_MATTERS[step.skillId] : "heal";
  }
  return step.type === "hero.skill.damage" && step.skillId && Object.hasOwn(ATTACK_SPELLS, step.skillId)
    ? ATTACK_SPELLS[step.skillId] : null;
}

export function createSpellCastView(
  effect: SpellEffect | null,
  impacts: readonly EncounterSceneImpact[],
): SpellCastView | undefined {
  const received = impacts.filter((impact) => impact.kind !== "resource");
  if (!effect || received.length === 0) return undefined;
  const health = received.flatMap((impact) => impact.hp ? [impact.hp] : []);
  const first = health[0];
  const last = health[health.length - 1];
  const share = (value: number, maximum: number | null) => (
    maximum ? Math.min(1, Math.max(0, value / maximum)) : 0.5
  );
  return {
    effect,
    from: first ? share(first.before, first.maximum) : 0.5,
    to: last ? share(last.after, last.maximum) : 0.5,
    ...(received.every((impact) => impact.kind === "dodge") ? { missed: true } : {}),
  };
}
