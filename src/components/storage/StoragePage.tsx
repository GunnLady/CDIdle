import { useMemo, useRef, useState } from "react";
import { MAX_INVENTORY_BATCH } from "../../../shared/contracts/authoritative";
import type { Hero, StoredForgeMaterialStack, StoredItemInstance } from "../../../shared/contracts/game";
import type { EquipmentSlot } from "../../domain/heroEquipmentPresentation";
import {
  countStorageItems,
  createRecycleGains,
  createStorageHeroViews,
  createStorageQuickPicks,
  createStorageReserveView,
  createStorageRows,
  defaultStorageFilters,
  filterAndSortStorageRows,
  findUsefulStorageRows,
  pickTickedStorageRows,
  resolveStorageItems,
  splitStorageRows,
  type StorageFilters,
  type StorageRowView,
} from "../../domain/storagePresentation";
import EmptySlot from "../../ui/components/EmptySlot";
import Panel from "../../ui/components/Panel";
import Button from "../../ui/primitives/Button";
import StorageHeroGear from "./StorageHeroGear";
import StorageItemDetail from "./StorageItemDetail";
import StorageItemList from "./StorageItemList";
import StorageRecycleBar from "./StorageRecycleBar";
import StorageToolbar from "./StorageToolbar";
import { useFillHeight } from "./useFillHeight";

export interface StoragePageProps {
  storedItems: StoredItemInstance[];
  heroes?: Hero[];
  onEquipItem?: (heroId: string, instanceId: string) => void;
  isForgeUnlocked?: boolean;
  onRecycleItems?: (instanceIds: string[]) => void;
  onLockItems?: (instanceIds: string[], locked: boolean) => void;
  forgeMaterials?: StoredForgeMaterialStack[];
  canMutate?: boolean;
  lockedHeroIds?: string[];
}

const noHeroes: Hero[] = [];
const noMaterials: StoredForgeMaterialStack[] = [];
const noIds: string[] = [];

export default function StoragePage({ storedItems, heroes = noHeroes, onEquipItem, isForgeUnlocked = false, onRecycleItems, onLockItems, forgeMaterials = noMaterials, canMutate = true, lockedHeroIds = noIds }: StoragePageProps) {
  const [filters, setFilters] = useState<StorageFilters>({ ...defaultStorageFilters });
  const [chosenHeroId, setHeroId] = useState<string | null>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [viewedSlot, setViewedSlot] = useState<EquipmentSlot | null>(null);
  const [tickedIds, setTickedIds] = useState<ReadonlySet<string>>(new Set());
  const [splitIds, setSplitIds] = useState<ReadonlySet<string>>(new Set());
  const layout = useRef<HTMLDivElement>(null);
  const height = useFillHeight(layout, 430);

  const items = useMemo(() => resolveStorageItems(storedItems), [storedItems]);
  const rows = useMemo(() => createStorageRows(items, heroes, lockedHeroIds), [items, heroes, lockedHeroIds]);
  const heroViews = useMemo(() => createStorageHeroViews(heroes), [heroes]);
  const hero = heroViews.find((entry) => entry.heroId === chosenHeroId);
  const heroId = hero?.heroId ?? null;
  const visibleRows = useMemo(() => filterAndSortStorageRows(rows, filters, heroId), [rows, filters, heroId]);
  const lines = useMemo(() => splitStorageRows(visibleRows, splitIds), [visibleRows, splitIds]);
  const opened = lines.find((row) => row.id === openedId);
  const shown = opened ?? lines.at(0);
  // Only what is on screen can be recycled: a filter never hides a ticked item from the player.
  const ticked = useMemo(() => pickTickedStorageRows(visibleRows, tickedIds, MAX_INVENTORY_BATCH), [visibleRows, tickedIds]);
  const quickPicks = useMemo(() => createStorageQuickPicks(visibleRows, rows), [visibleRows, rows]);
  const gains = useMemo(() => createRecycleGains(ticked, items), [ticked, items]);
  const reserve = useMemo(() => isForgeUnlocked ? createStorageReserveView(forgeMaterials) : [], [forgeMaterials, isForgeUnlocked]);
  const canRecycle = isForgeUnlocked && Boolean(onRecycleItems);

  const chooseHero = (nextId: string | null) => { setHeroId(nextId); setViewedSlot(null); };
  const openRow = (rowId: string) => { setOpenedId(rowId); setViewedSlot(null); };
  const toggleGroup = (instanceIds: string[], wanted: boolean) => setTickedIds((current) => {
    const next = new Set(current);
    for (const id of instanceIds) { if (wanted) next.add(id); else next.delete(id); }
    return next;
  });
  const toggleSplit = (row: StorageRowView) => setSplitIds((current) => {
    const next = new Set(current);
    if (!next.delete(row.copiesId)) next.add(row.copiesId);
    return next;
  });
  const toggleLock = (row: StorageRowView) => {
    // A freed item must not come back already ticked for recycling.
    toggleGroup(row.instanceIds, false);
    onLockItems?.(row.instanceIds, !row.locked);
  };
  const subtitle = [`${items.length} objet${items.length > 1 ? "s" : ""}`, ...reserve.map((material) => `${material.name} ${material.count}`)].join(" · ");

  return <section aria-labelledby="storage-page-title" className="animate-fade-in motion-reduce:animate-none">
    <h2 id="storage-page-title" className="sr-only">Coffre</h2>
    <div ref={layout} data-testid="storage-page-layout" style={{ height }} className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_24rem] min-[1440px]:grid-cols-[minmax(0,1fr)_28rem]">
      <Panel compact title="Coffre" subtitle={subtitle} testId="storage-inventory" className="flex min-h-0 flex-col" contentClassName="flex min-h-0 flex-1 flex-col gap-1.5">
        <StorageToolbar rows={rows} heroes={heroViews} heroId={heroId} filters={filters} onHeroChange={chooseHero} onChange={setFilters} />
        {hero && <StorageHeroGear hero={hero} viewedSlot={viewedSlot} targetSlot={null} className="xl:hidden" onView={setViewedSlot} />}
        {visibleRows.length > 0
          ? <StorageItemList rows={lines} heroId={heroId} openId={shown?.id ?? null} tickedIds={tickedIds} canRecycle={canRecycle && canMutate} canLock={canMutate && Boolean(onLockItems)} onOpen={openRow} splitIds={splitIds} onTick={toggleGroup} onSplit={toggleSplit} onLock={toggleLock} />
          : <EmptySlot className="min-h-32 flex-1 text-center text-sm">{items.length === 0 ? "Votre coffre est vide." : <span className="space-y-3"><span className="block">Aucun objet ne correspond aux filtres.</span><Button type="button" onClick={() => setFilters({ ...defaultStorageFilters })}>Réinitialiser les filtres</Button></span>}</EmptySlot>}
        {canRecycle && visibleRows.length > 0 && <StorageRecycleBar
          selection={ticked.flatMap((row) => row.instanceIds).sort().join(" ")}
          count={countStorageItems(ticked)}
          valuableCount={countStorageItems(ticked.filter((row) => row.rarity !== "common" && row.rarity !== "uncommon"))}
          betterCount={countStorageItems(findUsefulStorageRows(ticked, rows))}
          gains={gains}
          quickPicks={quickPicks}
          tickedIds={tickedIds}
          canMutate={canMutate}
          onToggleGroup={toggleGroup}
          onClear={() => setTickedIds(new Set())}
          onRecycle={() => { onRecycleItems?.(ticked.flatMap((row) => row.instanceIds)); setTickedIds(new Set()); }}
        />}
      </Panel>
      <StorageItemDetail
        row={shown}
        hero={hero}
        viewedSlot={viewedSlot}
        opened={Boolean(opened) || viewedSlot !== null}
        canEquip={canMutate && Boolean(onEquipItem)}
        onHeroChange={chooseHero}
        onViewSlot={setViewedSlot}
        onEquip={(targetId, row) => onEquipItem?.(targetId, row.instanceIds[0])}
        onClose={() => { setOpenedId(null); setViewedSlot(null); }}
      />
    </div>
  </section>;
}
