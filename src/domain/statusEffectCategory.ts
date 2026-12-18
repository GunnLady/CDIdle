import type { Modifier } from "../../shared/contracts/game";
import { getSkillById } from "../../shared/data/skills";

/**
 * CDI-125: buffs and debuffs share one rendering per effect category instead
 * of one gesture per skill. The category is read from the modifiers, so a new
 * skill (hero or, later, monster) finds its rendering without a mapping.
 */
export type StatusEffectCategory = "power" | "protection" | "taunt" | "weakness" | "vulnerability";

type ModifierFamily = "offense" | "defense";

const STAT_FAMILIES: Readonly<Record<string, ModifierFamily>> = {
  physicalDamage: "offense",
  magicDamage: "offense",
  speed: "offense",
  criticalChance: "offense",
  physicalDefense: "defense",
  magicDefense: "defense",
  dodgeChance: "defense",
};

/** Mixed effects take the category of their strongest modifier; forced targeting always reads as a taunt. */
export function statusEffectCategory(modifiers: readonly Modifier[]): StatusEffectCategory | null {
  if (modifiers.some((modifier) => modifier.stat === "forcedTarget")) return "taunt";
  let strongest: { family: ModifierFamily; value: number } | null = null;
  for (const modifier of modifiers) {
    const family = STAT_FAMILIES[modifier.stat];
    if (!family || modifier.value === 0) continue;
    if (!strongest || Math.abs(modifier.value) > Math.abs(strongest.value)) {
      strongest = { family, value: modifier.value };
    }
  }
  if (!strongest) return null;
  if (strongest.family === "offense") return strongest.value > 0 ? "power" : "weakness";
  return strongest.value > 0 ? "protection" : "vulnerability";
}

export function skillStatusEffectCategory(skillId: string | null | undefined): StatusEffectCategory | null {
  const effect = skillId ? getSkillById(skillId)?.effect : undefined;
  if (!effect || (effect.type !== "buff" && effect.type !== "debuff")) return null;
  return statusEffectCategory(effect.modifiers);
}
