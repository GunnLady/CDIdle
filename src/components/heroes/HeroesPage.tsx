import { useEffect, useMemo, useRef, useState } from "react";
import type { Hero, HeroEquipment, Resources, StoredItemInstance } from "../../../shared/contracts/game";
import type { ActiveTab } from "../../domain/activeTabPreference";
import { createHeroesPageView, createSelectedHeroView, resolveSelectedHeroId } from "../../domain/heroPresentation";
import { createHeroEquipmentView, type EquipmentSlot } from "../../domain/heroEquipmentPresentation";
import { createHeroSkillsView } from "../../domain/heroSkillPresentation";
import { useFillHeight } from "../storage/useFillHeight";
import HeroList from "./HeroList";
import HeroSheet, { type HeroSheetTab } from "./HeroSheet";

export interface HeroesPageProps {
  heroes: Hero[];
  resources: Resources;
  buildings: Record<string, number>;
  storedItems?: StoredItemInstance[];
  canMutate: boolean;
  canChangeComposition?: boolean;
  compositionBlockReason?: string;
  lockedHeroIds?: string[];
  lockedHeroReason?: string;
  knockedOutHeroIds?: string[];
  onDismissHero: (heroId: string) => void;
  onToggleHeroActive: (heroId: string) => void;
  onRecruitHero: () => void;
  onUnequipItem?: (heroId: string, slot: keyof HeroEquipment) => void;
  onGoToTab?: (tab: ActiveTab) => void;
}

export default function HeroesPage(props: HeroesPageProps) {
  const canChangeComposition = props.canChangeComposition ?? props.canMutate;
  const view = useMemo(
    () => createHeroesPageView(props.heroes, props.resources, props.buildings, props.knockedOutHeroIds),
    [props.buildings, props.heroes, props.knockedOutHeroIds, props.resources],
  );
  const [selectedHeroId, setSelectedHeroId] = useState<string | null>(() => resolveSelectedHeroId(props.heroes, null));
  const [tab, setTab] = useState<HeroSheetTab>("stats");
  const [viewedSlot, setViewedSlot] = useState<EquipmentSlot | null>(null);
  const [opened, setOpened] = useState(false);
  const layout = useRef<HTMLDivElement>(null);
  const height = useFillHeight(layout, 430);
  const resolvedSelectedId = resolveSelectedHeroId(props.heroes, selectedHeroId);
  const selectedHero = props.heroes.find((hero) => hero.id === resolvedSelectedId) ?? null;
  const selectedHeroView = useMemo(
    () => createSelectedHeroView(selectedHero, Boolean(selectedHero && props.knockedOutHeroIds?.includes(selectedHero.id))),
    [props.knockedOutHeroIds, selectedHero],
  );
  const selectedHeroLocked = selectedHero
    ? props.lockedHeroIds === undefined
      ? !canChangeComposition
      : props.lockedHeroIds.includes(selectedHero.id)
    : false;
  const equipmentView = useMemo(() => createHeroEquipmentView(selectedHero, props.storedItems ?? []), [selectedHero, props.storedItems]);
  const skillsView = useMemo(() => createHeroSkillsView(selectedHero), [selectedHero]);

  useEffect(() => {
    if (resolvedSelectedId !== selectedHeroId) setSelectedHeroId(resolvedSelectedId);
  }, [resolvedSelectedId, selectedHeroId]);

  const { onUnequipItem, onGoToTab } = props;
  return <section aria-labelledby="heroes-page-title" className="animate-fade-in motion-reduce:animate-none">
    <h2 id="heroes-page-title" className="sr-only">Aventuriers</h2>
    <div ref={layout} data-testid="heroes-page-layout" style={{ height }} className="grid gap-3 xl:grid-cols-[26rem_minmax(0,1fr)]">
      <HeroList
        view={view}
        selectedId={resolvedSelectedId}
        canMutate={props.canMutate}
        canChangeComposition={canChangeComposition}
        compositionBlockReason={props.compositionBlockReason}
        onSelect={(heroId) => { setSelectedHeroId(heroId); setViewedSlot(null); setOpened(true); }}
        onToggleActive={props.onToggleHeroActive}
        onRecruit={props.onRecruitHero}
      />
      <HeroSheet
        hero={selectedHeroView}
        equipment={equipmentView}
        skills={skillsView}
        tab={tab}
        viewedSlot={viewedSlot}
        opened={opened}
        canMutate={props.canMutate && !selectedHeroLocked}
        lockReason={selectedHeroLocked ? props.lockedHeroReason : undefined}
        onTab={(next) => { setTab(next); setViewedSlot(null); }}
        onViewSlot={setViewedSlot}
        onUnequip={onUnequipItem && selectedHero ? (slot) => onUnequipItem(selectedHero.id, slot) : undefined}
        onOpenStorage={onGoToTab ? () => onGoToTab("storage") : undefined}
        onDismiss={() => { if (selectedHero) props.onDismissHero(selectedHero.id); setOpened(false); }}
        onClose={() => { setOpened(false); setViewedSlot(null); }}
      />
    </div>
  </section>;
}
