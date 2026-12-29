import type {
  CanonicalWeaponAttackProfile,
  CanonicalWeaponHandedness,
  CanonicalWeaponScaling,
} from "../../shared/domain/items/types.ts";
import type { ItemInfo } from "../../shared/contracts/game.ts";
import { getItemHandedness } from "../../shared/domain/items/items.ts";

const STAT_LABELS = {
  str: "Force",
  agi: "Agilité",
  dex: "Dextérité",
  int: "Intelligence",
  wiz: "Sagesse",
} as const;

const HANDEDNESS_LABELS: Record<CanonicalWeaponHandedness, string> = {
  one_handed: "Une main",
  two_handed: "Deux mains",
  dual_wield: "Paire",
};

/** How a weapon is held; null for anything that is not a weapon. */
export function getHandednessLabel(item: ItemInfo): string | null {
  const handedness = getItemHandedness(item);
  return handedness && HANDEDNESS_LABELS[handedness];
}

export function getWeaponScalingLabel(weapon: { scaling: CanonicalWeaponScaling }): string {
  return STAT_LABELS[weapon.scaling.stat];
}

export function formatWeaponAttackSpeed(attackSpeed: number): string {
  return String(attackSpeed).replace(".", ",");
}

export function getWeaponAttackProfileLabel(
  weapon: { attackProfile: CanonicalWeaponAttackProfile },
): string {
  const power = String(weapon.attackProfile.powerPerStrike * 100).replace(".", ",");
  return `${weapon.attackProfile.baseStrikes} × ${power} %`;
}
