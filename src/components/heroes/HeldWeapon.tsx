import type { HeldWeaponView } from "../../domain/heroEquipmentPresentation";

/** Left hand taken by the main weapon: the weapon again, greyed out. */
export default function HeldWeapon({ weapon }: { weapon: HeldWeaponView }) {
  return <p data-testid="held-weapon" className="mt-1 text-[13px] text-[#8f7a67]">
    <strong className="block break-words font-serif">{weapon.name}</strong>{weapon.handednessLabel}
  </p>;
}
