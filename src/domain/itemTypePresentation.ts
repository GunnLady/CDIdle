import type { ItemInfo } from "../../shared/contracts/game.ts";
import { ACCESSORY_INFO_LIST } from "../../shared/domain/items/accessories.ts";
import { ARMOR_INFO_LIST } from "../../shared/domain/items/armors.ts";
import { OFF_HAND_INFO_LIST } from "../../shared/domain/items/offhands.ts";
import { WEAPON_INFO_LIST } from "../../shared/domain/items/weapons.ts";
import { getHandednessLabel } from "./weaponPresentation.ts";

const nameOf = (types: ReadonlyArray<{ id: string; name: string }>, id: string) => types.find((type) => type.id === id)?.name;

function typeAndPlace(item: ItemInfo): [type: string | undefined, place: string | null] {
  switch (item.itemType) {
    case "weapon": return [nameOf(WEAPON_INFO_LIST, item.weaponTypeId), getHandednessLabel(item)];
    case "offhand": return [nameOf(OFF_HAND_INFO_LIST, item.offHandTypeId), "Main gauche"];
    case "armor": return [nameOf(ARMOR_INFO_LIST, item.armorTypeId), "Armure"];
    case "accessory": return [nameOf(ACCESSORY_INFO_LIST, item.accessoryTypeId), "Accessoire"];
  }
}

/** "Épée · Une main", "Anneau · Accessoire"; the place is left out when the type already says it ("Épée à deux mains", "Armure légère"). */
export function getItemTypeLabel(item: ItemInfo): string {
  const [type, place] = typeAndPlace(item);
  return type && /à deux mains|jume|^Armure/.test(type) ? type : [type, place].filter(Boolean).join(" · ");
}
