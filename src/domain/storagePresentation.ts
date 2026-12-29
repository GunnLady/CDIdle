import { RARITY_ORDER, getItemById } from "../../shared/domain/items/items";
import { recoverItemInstance } from "../../shared/domain/items/item-instance-recovery";
import { getForgeRecycleRewards } from "../../shared/domain/forge-economy";
import type { Hero, ItemInfo, Rarity, StoredForgeMaterialStack, StoredItemInstance } from "../../shared/contracts/game";
import { createForgeMaterialReserveView } from "./forgeMaterialPresentation";
import {
  createEquipmentCandidateTargetView,
  createEquipmentItemView,
  createHeroEquipmentView,
  resolveStoredEquipmentItem,
  type EquipmentCandidateView,
  type EquipmentItemView,
  type EquipmentSlot,
  type HeldWeaponView,
} from "./heroEquipmentPresentation";
import type { HeroPortraitView } from "./heroPortrait";
import { getHandednessLabel } from "./weaponPresentation";

export type StorageItemType = ItemInfo["itemType"];
export type StorageSortKey = "best" | "rarity" | "requiredLevel" | "name";
export type StorageLevelRange = 'all' | '1-5' | '6-10' | '11-15' | '16-20'
  | '21-25' | '26-30' | '31-35' | '36-40';

export interface StorageFilters {
  searchTerm: string;
  rarity: Rarity | "all";
  itemType: StorageItemType | "all";
  levelRange: StorageLevelRange;
  sortKey: StorageSortKey;
}

export const defaultStorageFilters: StorageFilters = {
  searchTerm: "", rarity: "all", itemType: "all", levelRange: "all", sortKey: "best",
};

export type ResolvedStorageItem = StoredItemInstance & { item: ItemInfo };

/** How an item compares with what a hero wears, from best to worst. */
export type StorageVerdict = "better" | "mixed" | "same" | "worse" | "blocked";
const VERDICTS: readonly StorageVerdict[] = ["better", "mixed", "same", "worse", "blocked"];

export interface StorageGearView { slot: EquipmentSlot; label: string; item: EquipmentItemView | null; heldWeapon: HeldWeaponView | null }

export interface StorageHeroView {
  heroId: string;
  heroName: string;
  identityLabel: string;
  portrait: HeroPortraitView;
  /** What the hero wears, slot by slot. */
  gear: StorageGearView[];
}

export interface StorageHeroFitView extends StorageHeroView {
  verdict: StorageVerdict;
  /** Where the item would go. */
  slot: EquipmentSlot | null;
  wornName: string | null;
  candidate: EquipmentCandidateView | null;
  /** The one or two changes that matter most, for the list. */
  headline: string;
  /** Why this hero cannot take the item now. */
  blockedReason?: string;
}

/** One line of the chest: identical items share it. */
export interface StorageRowView {
  id: string;
  /** Shared by all copies of an item, protected or not. */
  copiesId: string;
  instanceIds: string[];
  itemType: StorageItemType;
  typeLabel: string;
  requiredLevel: number;
  rarity: Rarity;
  locked: boolean;
  item: EquipmentItemView;
  searchText: string;
  heroes: StorageHeroFitView[];
}

export interface StorageMaterialAmountView { id: string; name: string; count: number }

const itemTypeLabels: Record<StorageItemType, string> = {
  weapon: "Arme", offhand: "Main gauche", armor: "Armure", accessory: "Accessoire",
};

const DAMAGE_PER_SECOND = "Dégâts par seconde";

const shortStatLabels: Record<string, string> = {
  "Dégâts physiques": "Dég. phys.", "Dégâts magiques": "Dég. mag.", "Défense physique": "Déf. phys.",
  "Défense magique": "Déf. mag.", "Points de vie max": "PV", "Mana max": "PM", "Chance d’esquive": "Esquive",
  "Chance de critique": "Critique", [DAMAGE_PER_SECOND]: "DPS",
};

export function resolveStorageItems(storedItems: StoredItemInstance[]): ResolvedStorageItem[] {
  return storedItems.flatMap((source, index): ResolvedStorageItem[] => {
    const instance = recoverItemInstance(source, `item:recovery:storage:${index}`) as unknown as StoredItemInstance | null;
    if (!instance) return [];
    const item = resolveStoredEquipmentItem(instance);
    if (!item) return [];
    return [{ ...instance, item }];
  });
}

export function createStorageHeroViews(heroes: Hero[]): StorageHeroView[] {
  return heroes.map((hero) => ({
    heroId: hero.id,
    heroName: hero.name,
    identityLabel: `${hero.classType} ${hero.level}`,
    portrait: { id: hero.id, name: hero.name, classType: hero.classType, gender: hero.gender, spriteIndex: hero.spriteIndex },
    gear: (createHeroEquipmentView(hero, [])?.slots ?? []).map(({ key, label, item, heldWeapon }) => ({ slot: key, label, item, heldWeapon })),
  }));
}

export function formatStorageDelta(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toLocaleString("fr-FR", { maximumFractionDigits: 2 })}`;
}

function statGain(candidate: EquipmentCandidateView | null, label: string): number {
  return candidate?.statDeltas.find((delta) => delta.label === label)?.value ?? 0;
}

function judge(candidate: EquipmentCandidateView | null, slot: EquipmentSlot | undefined): StorageVerdict {
  if (!candidate || candidate.levelBlocked) return "blocked";
  // A weapon is there to hit: no side bonus makes up for lower damage.
  if (slot === "mainHand" && statGain(candidate, DAMAGE_PER_SECOND) < 0) return "worse";
  const gains = candidate.statDeltas.some((delta) => delta.value > 0);
  const losses = candidate.statDeltas.some((delta) => delta.value < 0);
  return gains && losses ? "mixed" : gains ? "better" : losses ? "worse" : "same";
}

function createHeadline(candidate: EquipmentCandidateView | null): string {
  const isDps = (label: string) => Number(label === DAMAGE_PER_SECOND);
  return [...candidate?.statDeltas ?? []]
    .sort((a, b) => isDps(b.label) - isDps(a.label) || Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 2)
    .map((delta) => `${shortStatLabels[delta.label] ?? delta.label} ${formatStorageDelta(delta.value)}`)
    .join(" · ");
}

function createHeroFit(hero: Hero, view: StorageHeroView, stored: StoredItemInstance, lockedHeroIds: readonly string[]): StorageHeroFitView {
  const target = createEquipmentCandidateTargetView(hero, stored);
  const candidate = target?.candidate ?? null;
  const unusable = target?.blockReason ?? (candidate?.levelBlocked ? `Niveau ${candidate.requiredLevel} requis` : undefined);
  return {
    ...view,
    verdict: judge(candidate, target?.key),
    slot: target?.key ?? null,
    wornName: target?.item?.name ?? null,
    candidate,
    headline: unusable ?? createHeadline(candidate),
    blockedReason: lockedHeroIds.includes(hero.id) ? "Équipement verrouillé pendant l’expédition" : unusable,
  };
}

/** Lines of the chest, in chest order. Only items that differ by nothing but their id are grouped. */
export function createStorageRows(
  items: ResolvedStorageItem[],
  heroes: Hero[] = [],
  lockedHeroIds: readonly string[] = [],
): StorageRowView[] {
  const heroViews = createStorageHeroViews(heroes);
  const groups = new Map<string, ResolvedStorageItem[]>();
  for (const entry of items) {
    const { instanceId: _id, item: _item, ...identity } = entry;
    const key = JSON.stringify(Object.entries(identity).sort(([a], [b]) => a.localeCompare(b)));
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  return [...groups.values()].map((copies): StorageRowView => {
    const { item, ...stored } = copies[0];
    const { instanceId: _id, locked: _locked, ...identity } = stored;
    return {
      id: stored.instanceId,
      copiesId: JSON.stringify(Object.entries(identity).sort(([a], [b]) => a.localeCompare(b))),
      instanceIds: copies.map((copy) => copy.instanceId),
      itemType: item.itemType,
      typeLabel: [itemTypeLabels[item.itemType], getHandednessLabel(item)].filter(Boolean).join(" · "),
      requiredLevel: item.requiredLevel ?? 1,
      rarity: stored.rarity,
      locked: stored.locked === true,
      item: createEquipmentItemView(item, stored.rarity),
      searchText: [item.name, getItemById(item.id)?.name, item.description].filter(Boolean).join("\n").toLocaleLowerCase("fr"),
      heroes: heroes.map((hero, index) => createHeroFit(hero, heroViews[index], stored, lockedHeroIds)),
    };
  });
}

/** One line per copy for the items the player split. */
export function splitStorageRows(rows: StorageRowView[], splitIds: ReadonlySet<string>): StorageRowView[] {
  return rows.flatMap((row) => splitIds.has(row.copiesId) ? row.instanceIds.map((id) => ({ ...row, id, instanceIds: [id] })) : [row]);
}

/** The same lines with only their ticked copies, at most `limit` items. */
export function pickTickedStorageRows(rows: StorageRowView[], tickedIds: ReadonlySet<string>, limit: number): StorageRowView[] {
  let left = limit;
  return rows.flatMap((row) => {
    const instanceIds = row.locked ? [] : row.instanceIds.filter((id) => tickedIds.has(id)).slice(0, left);
    left -= instanceIds.length;
    return instanceIds.length > 0 ? [{ ...row, instanceIds }] : [];
  });
}

export function sortByVerdict(heroes: StorageHeroFitView[]): StorageHeroFitView[] {
  return [...heroes].sort((a, b) => VERDICTS.indexOf(a.verdict) - VERDICTS.indexOf(b.verdict));
}

/** Verdict for one hero, or the best one among all heroes. */
export function getStorageVerdict(row: StorageRowView, heroId: string | null): StorageVerdict {
  const fits = heroId ? row.heroes.filter((hero) => hero.heroId === heroId) : row.heroes;
  return VERDICTS.find((verdict) => fits.some((hero) => hero.verdict === verdict)) ?? "blocked";
}

function matchesLevel(requiredLevel: number, range: StorageLevelRange): boolean {
  if (range === 'all') return true;
  const [minimum, maximum] = range.split('-').map(Number);
  return requiredLevel >= minimum && requiredLevel <= maximum;
}

export function filterAndSortStorageRows(rows: StorageRowView[], filters: StorageFilters, heroId: string | null = null): StorageRowView[] {
  const search = filters.searchTerm.trim().toLocaleLowerCase("fr");
  const byRarity = (a: StorageRowView, b: StorageRowView) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity);
  const byLevel = (a: StorageRowView, b: StorageRowView) => b.requiredLevel - a.requiredLevel;
  const byName = (a: StorageRowView, b: StorageRowView) => a.item.name.localeCompare(b.item.name, "fr", { sensitivity: "base" });
  const byVerdict = (a: StorageRowView, b: StorageRowView) => VERDICTS.indexOf(getStorageVerdict(a, heroId)) - VERDICTS.indexOf(getStorageVerdict(b, heroId));
  const damageGain = (row: StorageRowView) => statGain(row.heroes.find((hero) => hero.heroId === heroId)?.candidate ?? null, DAMAGE_PER_SECOND);
  const byDamage = (a: StorageRowView, b: StorageRowView) => damageGain(b) - damageGain(a);
  const orders = {
    best: [byVerdict, byDamage, byRarity, byLevel, byName],
    rarity: [byRarity, byLevel, byName],
    requiredLevel: [byLevel, byRarity, byName],
    name: [byName],
  }[filters.sortKey];
  return rows
    .filter((row) => (!search || row.searchText.includes(search))
      && (filters.rarity === "all" || row.rarity === filters.rarity)
      && (filters.itemType === "all" || row.itemType === filters.itemType)
      && matchesLevel(row.requiredLevel, filters.levelRange))
    .sort((a, b) => orders.reduce((result, order) => result || order(a, b), 0));
}

export function countStorageItems(rows: StorageRowView[]): number {
  return rows.reduce((sum, row) => sum + row.instanceIds.length, 0);
}

/** True when a hero loses nothing by wearing `other` instead of `fit`. */
function isAtLeastAsGood(other: StorageHeroFitView, fit: StorageHeroFitView): boolean {
  if (fit.slot === "mainHand" && statGain(other.candidate, DAMAGE_PER_SECOND) > statGain(fit.candidate, DAMAGE_PER_SECOND)) return true;
  return [...other.candidate?.statDeltas ?? [], ...fit.candidate?.statDeltas ?? []]
    .every(({ label }) => statGain(other.candidate, label) >= statGain(fit.candidate, label));
}

/**
 * Lines that bring nothing: they improve no hero, or the chest holds enough items at least as good
 * for every hero to have one. An item a hero has yet to reach the level of is never one of them.
 * `chest` is the whole chest, so that a filter does not change the answer.
 */
export function findUselessStorageRows(rows: StorageRowView[], chest: StorageRowView[] = rows): StorageRowView[] {
  return rows.filter((row) => {
    if (row.locked || !row.heroes.some((hero) => hero.verdict !== "blocked")) return false;
    const position = chest.findIndex((other) => other.id === row.id);
    return row.heroes.every((fit, index) => {
      if (fit.candidate?.levelBlocked) return false;
      if (fit.verdict !== "better" && fit.verdict !== "mixed") return true;
      const asGood = chest.filter((other, otherPosition) => {
        const rival = other.heroes[index];
        if (otherPosition === position || rival.slot !== fit.slot || rival.verdict === "blocked" || !isAtLeastAsGood(rival, fit)) return false;
        // Of two equal items, the first one in the chest is kept.
        return otherPosition < position || !isAtLeastAsGood(fit, rival);
      });
      return countStorageItems(asGood) >= row.heroes.length;
    });
  });
}

/** Lines nobody can wear for now, mostly because of their level. */
export function findUnusableStorageRows(rows: StorageRowView[]): StorageRowView[] {
  return rows.filter((row) => !row.locked && row.heroes.length > 0 && row.heroes.every((hero) => hero.verdict === "blocked"));
}

/** Lines worth a warning before recycling: they improve a hero, and nothing in the chest does it as well. */
export function findUsefulStorageRows(rows: StorageRowView[], chest: StorageRowView[]): StorageRowView[] {
  const useless = new Set(findUselessStorageRows(chest).map((row) => row.copiesId));
  return rows.filter((row) => !useless.has(row.copiesId) && getStorageVerdict(row, null) === "better");
}

/** A group of lines the player can tick for recycling in one press. */
export interface StorageQuickPickView { id: string; label: string; hint: string; instanceIds: string[]; count: number }

const rarityPickLabels: Record<Rarity, string> = {
  common: "Communs", uncommon: "Inhabituels", rare: "Rares", epic: "Épiques", legendary: "Légendaires",
};

/** Quick choices for recycling, without the empty ones; protected items are never part of them. */
export function createStorageQuickPicks(rows: StorageRowView[], chest: StorageRowView[] = rows): StorageQuickPickView[] {
  const pick = (id: string, label: string, hint: string, picked: StorageRowView[]) => ({ id, label, hint, instanceIds: picked.flatMap((row) => row.instanceIds), count: countStorageItems(picked) });
  const rarities = RARITY_ORDER.map((rarity) => pick(rarity, rarityPickLabels[rarity], `Tous les objets de cette rareté : ${rarityPickLabels[rarity].toLocaleLowerCase("fr")}`, rows.filter((row) => !row.locked && row.rarity === rarity)));
  return [
    pick("useless", "Sans gain", "N’améliorent aucun héros, ou le coffre contient déjà mieux pour tous", findUselessStorageRows(rows, chest)),
    pick("unusable", "Inutilisables", "Aucun héros ne peut les porter pour l’instant", findUnusableStorageRows(rows)),
    ...rarities,
  ].filter((view) => view.count > 0);
}

/** Material names and amounts owned; boss components appear once the player has some. */
export function createStorageReserveView(forgeMaterials: StoredForgeMaterialStack[]): StorageMaterialAmountView[] {
  const { materials, bossComponents } = createForgeMaterialReserveView(forgeMaterials);
  return [...materials, ...bossComponents.flatMap((group) => group.materials)].filter((material) => material.count > 0);
}

/** What the server gives back for these lines: same shared rule. */
export function createRecycleGains(rows: StorageRowView[], items: ResolvedStorageItem[]): StorageMaterialAmountView[] {
  const ids = new Set(rows.flatMap((row) => row.instanceIds));
  const counts = new Map<string, number>();
  for (const { instanceId, rarity, itemLevel, powerModelId } of items) {
    if (!ids.has(instanceId)) continue;
    for (const reward of getForgeRecycleRewards(rarity, itemLevel, powerModelId)) {
      counts.set(reward.materialId, (counts.get(reward.materialId) ?? 0) + reward.count);
    }
  }
  return createStorageReserveView([...counts].map(([materialId, count]) => ({ materialId, count }) as StoredForgeMaterialStack));
}

export function hasActiveStorageFilters(filters: StorageFilters): boolean {
  return Object.entries(defaultStorageFilters).some(([key, value]) => filters[key as keyof StorageFilters] !== value);
}

export function countExtraStorageFilters(filters: StorageFilters): number {
  return Number(filters.rarity !== "all") + Number(filters.levelRange !== "all");
}
