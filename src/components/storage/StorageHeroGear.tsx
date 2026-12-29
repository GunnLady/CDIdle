import type { EquipmentSlot } from "../../domain/heroEquipmentPresentation";
import type { StorageHeroView } from "../../domain/storagePresentation";
import { choiceClass, rarityText } from "./storageStyles";

/** What the chosen hero wears: each slot opens the details of its item. */
export default function StorageHeroGear({ hero, viewedSlot, targetSlot, className = "", onView }: {
  hero: Pick<StorageHeroView, "heroName" | "gear">;
  viewedSlot: EquipmentSlot | null;
  /** Slot the item being compared would take. */
  targetSlot: EquipmentSlot | null;
  className?: string;
  onView: (slot: EquipmentSlot) => void;
}) {
  return <div role="group" aria-label={`Équipement porté par ${hero.heroName}`} className={`grid grid-cols-2 gap-1 ${className}`}>
    {hero.gear.map(({ slot, label, item, heldWeapon }) => <button
      key={slot}
      type="button"
      disabled={!item}
      aria-pressed={viewedSlot === slot}
      onClick={() => onView(slot)}
      className={`min-h-11 min-w-0 py-0.5 text-left leading-tight disabled:cursor-default ${choiceClass(viewedSlot === slot)} ${targetSlot === slot && viewedSlot === null ? "border-dashed border-ui-accent!" : ""}`}
    >
      <span className="block text-[13px] text-[#a8937d]">{label}</span>
      <strong className={`block break-words text-[13px] ${item?.rarity ? rarityText[item.rarity] : heldWeapon ? "text-[#8f7a67]" : "text-[#a8937d]"}`}>{item?.name ?? heldWeapon?.name ?? "Vide"}</strong>
      {heldWeapon && <span className="block text-[13px] text-[#8f7a67]">{heldWeapon.handednessLabel}</span>}
    </button>)}
  </div>;
}
