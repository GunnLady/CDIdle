import type { EncounterSceneActor, EncounterSceneStep } from "./encounterSceneProjection";
import { parseHeroPortraitCacheKey } from "./heroPortrait";

/** Basic attacks by type of weapon (CDI-162). The first three touch the target, the others cross the room. */
export type MeleeStrike = "slash" | "stab" | "smash";
export type RangedStrike = "shot" | "bullet" | "arcane" | "sound";
export type WeaponStrike = MeleeStrike | RangedStrike;

/** Every weapon of the catalogue; `tests/unit/weaponStrike.test.ts` fails when one is missing. */
export const WEAPON_STRIKES: Readonly<Record<string, WeaponStrike>> = {
  sword: "slash", saber: "slash", greatsword: "slash", axe: "slash", greataxe: "slash",
  dual_swords: "slash", dual_sabers: "slash", dual_axes: "slash",
  spear: "stab", dagger: "stab", dual_daggers: "stab",
  mace: "smash", greatmace: "smash", bo: "smash", gauntlets: "smash", knuckles: "smash",
  staff: "arcane", wand: "arcane", spellbook: "arcane",
  instrument: "sound",
  shortbow: "shot", longbow: "shot", crossbow: "shot",
  basic_rifle: "bullet", gear_cannon: "bullet",
};

/** Two-handed blades swing with more weight than the others. */
export const HEAVY_WEAPONS: readonly string[] = ["greatsword", "greataxe"];

const BASIC_ATTACK_EVENT_TYPES: readonly string[] = ["hero.hit", "hero.hit.critical", "enemy.hit", "enemy.dodged", "hero.defeated"];
/** Enemies named as shooters by the game content. */
const SHOOTER_CONTENT_KEYS: readonly string[] = ["smuggler-escort:b", "exile-patrol:b", "bastion-defenders:b", "court-guard:b"];

export type StrikeSource = Pick<EncounterSceneActor, "visualKey" | "contentKey">;
export type StrikeStep = Pick<EncounterSceneStep, "type" | "skillId" | "weaponType">;

export const isBasicAttack = (step: Pick<EncounterSceneStep, "type">): boolean => BASIC_ATTACK_EVENT_TYPES.includes(step.type);
const isMelee = (strike: WeaponStrike): strike is MeleeStrike => strike === "slash" || strike === "stab" || strike === "smash";

/** Type of the weapon recorded with this basic attack; bare hands and older fights record none. */
export function getRecordedStrike(step: StrikeStep): WeaponStrike | null {
  return isBasicAttack(step) && step.weaponType && Object.hasOwn(WEAPON_STRIKES, step.weaponType) ? WEAPON_STRIKES[step.weaponType] : null;
}

/** Basic attack that crosses the room; without a recorded weapon, only archers and enemy shooters have one. */
export function getRangedStrike(step: StrikeStep, source: StrikeSource | undefined): RangedStrike | null {
  if (!isBasicAttack(step)) return null;
  const recorded = getRecordedStrike(step);
  if (recorded) return isMelee(recorded) ? null : recorded;
  const shooter = source && (source.visualKey !== null && parseHeroPortraitCacheKey(source.visualKey)?.classType === "Archer"
    || source.contentKey !== null && SHOOTER_CONTENT_KEYS.includes(source.contentKey));
  return shooter ? "shot" : null;
}
