import type { EncounterSceneImpact, EncounterSceneStep } from "./encounterSceneProjection";

/**
 * Spell rendering rule (CDI-124): what the action does sets the movement, its
 * origin the colour and matter, its strength the size. Every heal brings light
 * into the body; heroes and enemies share the basic one.
 */
export type SpellEffect = "heal" | "heal-nature" | "heal-song" | "smite";

/** Cast on one recorded target; heals carry the real health share before and after. */
export interface SpellCastView {
  effect: SpellEffect;
  from: number;
  to: number;
}

/** Heals with their own matter; any other heal uses the basic one. */
const HEAL_MATTERS: Readonly<Record<string, SpellEffect>> = {
  wild_regrowth: "heal-nature",
  soothing_song: "heal-song",
};

export function getSpellEffect(step: Pick<EncounterSceneStep, "type" | "skillId"> | null): SpellEffect | null {
  if (!step) return null;
  if (step.type === "enemy.support") return "heal";
  if (step.type === "hero.skill.heal") {
    return step.skillId && Object.hasOwn(HEAL_MATTERS, step.skillId) ? HEAL_MATTERS[step.skillId] : "heal";
  }
  return step.type === "hero.skill.damage" && step.skillId === "holy_smite" ? "smite" : null;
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
  };
}
