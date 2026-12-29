import { describe, expect, it } from "vitest";
import {
  countStorageItems, createRecycleGains, createStorageHeroViews, createStorageReserveView, createStorageRows, defaultStorageFilters,
  filterAndSortStorageRows, findUselessStorageRows, getStorageVerdict, resolveStorageItems, type StorageFilters,
} from "../../src/domain/storagePresentation";
import { ITEM_LIBRARY } from "../../shared/domain/items/items";
import { equipItem } from "../../shared/domain/game-calculations";
import { applyForgeCommand } from "../../supabase/functions/game-api/forge-authority";
import type { Hero, StoredItemInstance } from "../../shared/contracts/game";
import { makeHero } from "../fixtures/game";

const stored = (instanceId: string, itemId: string, rest: Partial<StoredItemInstance> = {}): StoredItemInstance => ({
  instanceId, itemId, itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "common", ...rest,
});
const rowsOf = (items: StoredItemInstance[], heroes: Hero[] = [], locked: string[] = []) => createStorageRows(resolveStorageItems(items), heroes, locked);
const idsOf = (rows: { id: string }[]) => rows.map((row) => row.id);
/** A hero whose statistics really come from what they wear. */
const wearing = (hero: Hero, item: StoredItemInstance): Hero => equipItem(hero, [item], item.instanceId) as Hero;

describe("storage presentation", () => {
  it("groups only items that differ by nothing but their id", () => {
    const bonus = [{ stat: "physicalDamage", type: "flat" as const, value: 2 }];
    const rows = rowsOf([
      stored("a", "starter_sword"), stored("b", "starter_sword", { modifiers: bonus }), stored("c", "starter_sword"),
      stored("d", "starter_sword", { rarity: "rare" }), stored("e", "starter_sword", { locked: true }), stored("f", "progression_sword", { itemLevel: 1, powerModelId: "level-bands-v1" }), stored("g", "progression_sword", { itemLevel: 2, powerModelId: "level-bands-v1" }),
    ]);
    expect(rows.map((row) => row.instanceIds)).toEqual([["a", "c"], ["b"], ["d"], ["e"], ["f"], ["g"]]);
    expect(rows.map((row) => row.locked)).toEqual([false, false, false, true, false, false]);
    expect(countStorageItems(rows)).toBe(7);
  });

  it("compares each item with what every hero wears", () => {
    const hero = wearing(makeHero({ id: "h", name: "Ariane", level: 20 }), stored("worn", "starter_sword"));
    const [better, same, blocked] = rowsOf([stored("steel", "steel_sword", { itemLevel: 20 }), stored("twin", "starter_sword"), stored("late", "eclipse_heart_spellbook", { itemLevel: 33 })], [hero]);
    expect(better.heroes[0]).toMatchObject({ verdict: "better", wornName: "Épée de départ", blockedReason: undefined });
    expect(better.heroes[0].headline).toMatch(/^DPS \+/);
    for (const delta of better.heroes[0].candidate!.statDeltas) expect(delta.after - delta.before).toBeCloseTo(delta.value, 2);
    expect(same.heroes[0]).toMatchObject({ verdict: "same", headline: "" });
    expect(blocked.heroes[0]).toMatchObject({ verdict: "blocked", blockedReason: "Niveau 33 requis" });
    expect(getStorageVerdict(better, null)).toBe("better");
    expect(getStorageVerdict(better, "h")).toBe("better");
  });

  it("explains an off-hand blocked by a two-handed weapon, and a hero away on expedition", () => {
    const hero = wearing(makeHero({ id: "h", level: 20 }), stored("lute", "basic_lute", { itemLevel: 10 }));
    expect(createStorageHeroViews([hero])[0].gear.find((entry) => entry.slot === "offHand")).toMatchObject({ item: null, heldWeapon: { handednessLabel: "Deux mains" } });
    expect(rowsOf([stored("shield", "wooden_shield")], [hero])[0].heroes[0]).toMatchObject({ verdict: "blocked", blockedReason: "Bloquée par l’arme principale" });
    const away = rowsOf([stored("steel", "steel_sword", { itemLevel: 20 })], [makeHero({ id: "h", level: 20 })], ["h"])[0].heroes[0];
    expect(away.verdict).not.toBe("blocked");
    expect(away.blockedReason).toBe("Équipement verrouillé pendant l’expédition");
  });

  it("filters and sorts a copy, best items first by default", () => {
    const hero = wearing(makeHero({ id: "h", level: 20 }), stored("worn", "basic_sword", { itemLevel: 10 }));
    const rows = rowsOf([
      stored("starter", "starter_sword"), stored("steel", "steel_sword", { itemLevel: 20, rarity: "uncommon" }),
      stored("book", "eclipse_heart_spellbook", { itemLevel: 33, rarity: "legendary" }), stored("shield", "wooden_shield"),
    ], [hero]);
    const order = (filters: Partial<StorageFilters>) => idsOf(filterAndSortStorageRows(rows, { ...defaultStorageFilters, ...filters }, "h"));
    expect(order({})[0]).toBe("steel");
    expect(order({}).at(-1)).toBe("book");
    const gains = filterAndSortStorageRows(rows, defaultStorageFilters, "h").filter((row) => row.heroes[0].verdict === "worse")
      .map((row) => row.heroes[0].candidate!.statDeltas.find((delta) => delta.label === "Dégâts par seconde")?.value ?? 0);
    expect(gains).toEqual([...gains].sort((a, b) => b - a));
    expect(order({ sortKey: "rarity" }).slice(0, 2)).toEqual(["book", "steel"]);
    expect(order({ sortKey: "requiredLevel" }).slice(0, 2)).toEqual(["book", "steel"]);
    expect(order({ sortKey: "name" })).toEqual(["shield", "starter", "steel", "book"]);
    expect(order({ searchTerm: " ACIER " })).toEqual(["steel"]);
    expect(order({ rarity: "legendary" })).toEqual(["book"]);
    expect(order({ itemType: "offhand" })).toEqual(["shield"]);
    expect(order({ levelRange: "16-20" })).toEqual(["steel"]);
    expect(idsOf(rows)).toEqual(["starter", "steel", "book", "shield"]);
  });

  it("calls useless only what improves nobody and is not protected or awaited", () => {
    const heroes = [wearing(makeHero({ id: "h", level: 20 }), stored("worn", "steel_sword", { itemLevel: 20 }))];
    const items = [stored("twin", "steel_sword", { itemLevel: 20 }), stored("kept", "steel_sword", { itemLevel: 20, locked: true }), stored("later", "eclipse_heart_spellbook", { itemLevel: 33 }), stored("shield", "wooden_shield")];
    expect(idsOf(findUselessStorageRows(rowsOf(items, heroes)))).toEqual(["twin"]);
    expect(findUselessStorageRows(rowsOf(items))).toEqual([]);
  });

  it("judges a weapon by its damage first", () => {
    const heroes = [wearing(makeHero({ id: "h", level: 20 }), stored("worn", "steel_sword", { itemLevel: 20 }))];
    for (const row of rowsOf([stored("a", "starter_sword"), stored("b", "quick_dagger")], heroes)) {
      expect(row.heroes[0].candidate!.statDeltas.find((delta) => delta.label === "Dégâts par seconde")!.value).toBeLessThan(0);
      expect(row.heroes[0].verdict).toBe("worse");
    }
  });

  it("calls a gain useless once the chest has as good for every hero, filter or not", () => {
    const heroes = ["h", "g"].map((id) => wearing(makeHero({ id, level: 20 }), stored(`worn-${id}`, "starter_sword")));
    const weak = stored("weak", "starter_sword", { rarity: "uncommon", modifiers: [] });
    const strong = (id: string, locked = false) => stored(id, "steel_sword", { itemLevel: 20, ...(locked ? { locked } : {}) });
    const useless = (items: StoredItemInstance[]) => idsOf(findUselessStorageRows(rowsOf(items, heroes)));
    const middle = stored("middle", "basic_sword", { itemLevel: 10 });
    expect(rowsOf([middle], heroes)[0].heroes[0].verdict).toBe("better");
    // One better sword is not enough for two heroes.
    expect(useless([middle, strong("s1")])).toEqual([]);
    expect(useless([middle, strong("s1"), strong("s2", true)])).toEqual(["middle"]);
    // Of equal items, enough copies always stay.
    expect(useless([strong("s1"), strong("s2")])).toEqual([]);
    const chest = rowsOf([middle, strong("s1"), strong("s2"), weak], heroes);
    expect(idsOf(findUselessStorageRows(chest.filter((row) => row.id === "middle"), chest))).toEqual(["middle"]);
  });

  it("announces exactly what the server gives back", () => {
    const items = [
      stored("a", "starter_sword"), stored("b", "starter_sword", { rarity: "rare" }),
      stored("c", "progression_sword", { itemLevel: 34, powerModelId: "level-bands-v1", rarity: "epic" }), stored("left", "wooden_shield"),
    ];
    const rows = rowsOf(items).filter((row) => row.id !== "left");
    const { state } = applyForgeCommand({ storedItems: items, forgeMaterials: [], heroes: [], buildings: { forge: 1 } } as never, { type: "inventory.recycle_many", instanceIds: rows.flatMap((row) => row.instanceIds) });
    const given = Object.fromEntries(state.forgeMaterials.map((stack) => [stack.materialId, stack.count]));
    expect(Object.fromEntries(createRecycleGains(rows, resolveStorageItems(items)).map((gain) => [gain.id, gain.count]))).toEqual(given);
  });

  it("lists owned materials, boss components included", () => {
    expect(createStorageReserveView([
      { materialId: "metal_scrap", rarity: "common", count: 7 }, { materialId: "rat_king_mark", rarity: "epic", count: 2 },
    ]).map(({ name, count }) => [name, count])).toEqual([["Débris métalliques", 7], ["Marque du Roi", 2]]);
  });

  it("names every bonus of the catalogue in French", () => {
    const raw = ITEM_LIBRARY.flatMap((item) => rowsOf([stored(item.id, item.id, { itemLevel: item.requiredLevel ?? 1, powerModelId: item.powerModelId ?? "legacy-fixed-v1" })]))
      .flatMap((row) => row.item.modifiers).filter((modifier) => /^[a-z]+[A-Z]/.test(modifier.label));
    expect(raw).toEqual([]);
  });

  it("shows recovered legacy instances instead of silently dropping them", () => {
    const recovered = resolveStorageItems([
      { instanceId: "legacy-id", id: "wooden_shield", rarity: "common" } as never,
      { instanceId: "missing-id", itemType: "armor", rarity: "common" } as never,
    ]);
    expect(recovered.map(({ instanceId, itemId }) => ({ instanceId, itemId }))).toEqual([
      { instanceId: "legacy-id", itemId: "wooden_shield" },
      { instanceId: "missing-id", itemId: "traveler_clothes" },
    ]);
  });
});
