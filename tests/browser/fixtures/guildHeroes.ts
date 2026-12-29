import { equipItem } from "../../../shared/domain/game-calculations";
import { getItemById } from "../../../shared/domain/items/items";
import type { Hero, StoredItemInstance } from "../../../shared/contracts/game";
import { makeHero, makeStoredItem } from "../../fixtures/game";

/** A full guild: four heroes in the team, six in reserve, one of them wounded. */
export const guildHeroes: Hero[] = ([
  ["Ariane", "Guerrier", "Female", ["basic_sword", "wooden_shield"]], ["Borin", "Pugiliste", "Male", ["twin_steel_swords"]],
  ["Maëlle", "Mage", "Female", ["basic_staff"]], ["Lior", "Aède", "Male", ["basic_lute"]],
  ["Célia", "Archer", "Female", ["basic_shortbow"]], ["Doran", "Guerrier", "Male", ["basic_greatsword"]],
  ["Ithil", "Artificier", "Female", ["basic_gear_cannon"]], ["Malakor", "Mage", "Male", ["basic_staff"]],
  ["Nérine", "Acolyte", "Female", ["basic_mace"]], ["Alistair", "Aède", "Male", ["basic_lute"]],
] as const).map(([name, classType, gender, weapons], index) => {
  const worn = [...weapons, "supple_shadow_vest", "silver_ring"].map((itemId, position): StoredItemInstance => {
    const base = getItemById(itemId)!;
    return makeStoredItem({ instanceId: `${name}-${position}`, itemId, itemLevel: base.levelRange.min, rarity: base.minimumRarity });
  });
  const hero = worn.reduce((current, item) => equipItem(current, [item], item.instanceId) as Hero, makeHero({
    id: name, name, classType, gender, level: 24, spriteIndex: index, xp: 900, xpNeeded: 2400, isActive: index < 4, status: index < 4 ? "idle" : "resting",
    activeSkills: ["heavy_blow"], passiveSkills: ["survival_instinct"],
  }));
  return { ...hero, currentHp: index === 4 ? 0 : hero.calculatedStats.maxHp, currentMana: hero.calculatedStats.maxMana };
});
