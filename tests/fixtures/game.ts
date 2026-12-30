import { calculateXpNeeded } from "../../shared/domain/hero-xp";
import type { CitizenAllocation, DungeonEncounterType, Hero, Resources, StoredItemInstance } from "../../shared/contracts/game";
import { getItemById } from "../../shared/domain/items/items";

export const makeResources = (overrides: Partial<Resources> = {}): Resources => ({
  gold: 100,
  food: 50,
  wood: 50,
  stone: 50,
  ore: 50,
  ...overrides,
});

export const makeCitizens = (overrides: Partial<CitizenAllocation> = {}): CitizenAllocation => ({
  woodcutters: 0,
  farmers: 0,
  miners: 0,
  quarrymen: 0,
  unassigned: 0,
  ...overrides,
});

export const makeBuildings = (overrides: Record<string, number> = {}): Record<string, number> => ({
  scierie: 1,
  ferme: 1,
  carriere: 1,
  mine: 1,
  ...overrides,
});

export const makeEncounter = (type: DungeonEncounterType = "fight"): DungeonEncounterType => type;

const withCanonicalItemPower = <T extends { itemId: string }>(item: T): T & {
  itemLevel: number;
  powerModelId: "legacy-fixed-v1" | "level-bands-v1";
} => {
  const definition = getItemById(item.itemId);
  return {
    ...item,
    itemLevel: "itemLevel" in item && Number.isInteger(item.itemLevel)
      ? Number(item.itemLevel)
      : definition?.requiredLevel ?? 1,
    powerModelId: "powerModelId" in item && typeof item.powerModelId === "string"
      ? item.powerModelId as "legacy-fixed-v1" | "level-bands-v1"
      : definition?.powerModelId ?? "legacy-fixed-v1",
  };
};

export const makeStoredItem = (overrides: Partial<StoredItemInstance> = {}): StoredItemInstance =>
  withCanonicalItemPower({
    instanceId: "item-fixture",
    itemId: "wooden_sword",
    rarity: "common",
    ...overrides,
  });

export const makeHero = (overrides: Partial<Hero> = {}): Hero => {
  const hero: Hero = ({
  id: "hero-fixture",
  name: "Héros fixture",
  race: "Humain",
  classType: "Novice",
  level: 1,
  xp: 0,
  xpNeeded: calculateXpNeeded(2, "Novice"),
  currentHp: 20,
  currentMana: 10,
  baseStats: { str: 5, agi: 5, end: 5, int: 5, wiz: 5, dex: 5, luk: 5 },
  isActive: true,
  status: "idle",
  activeSkills: [],
  passiveSkills: [],
  calculatedStats: {
    maxHp: 20,
    hp: 20,
    maxMana: 10,
    mana: 10,
    physicalDamage: 5,
    magicDamage: 5,
    estimatedDps: 6.6,
    physicalDefense: 5,
    magicDefense: 5,
    speed: 5,
    criticalChance: 0,
    dodgeChance: 0,
    resistances: {
      arcane: 0, fire: 0, ice: 0, water: 0, earth: 0, wind: 0,
      lightning: 0, holy: 0, dark: 0, nature: 0, sound: 0, poison: 0,
      blood: 0, radiant: 0,
    },
  },
  equipment: { mainHand: null, offHand: null, armor: null, accessory: null },
  ...overrides,
  });
  hero.equipment = Object.fromEntries(
    Object.entries(hero.equipment ?? {}).map(([slot, item]) => [
      slot,
      item ? withCanonicalItemPower(item) : null,
    ]),
  ) as Hero["equipment"];
  return hero;
};
