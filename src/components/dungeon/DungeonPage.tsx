import { useEffect, useMemo, useRef, useState } from "react";
import type { Hero, BattleLogEntry } from "../../../shared/contracts/game";
import type {
  CanonicalActiveDungeonEncounter,
  CanonicalDungeonEncounterRecord,
  CanonicalDungeonProgress,
  CanonicalPendingClassTransition,
} from "../../../shared/contracts/authoritative";
import { createHeroEquipmentView } from "../../domain/heroEquipmentPresentation";
import { createHeroSkillsView } from "../../domain/heroSkillPresentation";
import {
  createCurrentEncounterView,
  createDungeonHistoryView,
  createDungeonPartyView,
  createDungeonProgressView,
  createUndercityJourneyView,
} from "../../domain/dungeonPresentation";
import { createBossRoomView } from "../../domain/bossRoomPresentation";
import { createHeroRosterView, createSelectedHeroView, resolveSelectedHeroId } from "../../domain/heroPresentation";
import CurrentEncounterPanel from "./CurrentEncounterPanel";
import DungeonHistoryPanel from "./DungeonHistoryPanel";
import DungeonPartyWorkspace from "./DungeonPartyWorkspace";
import DungeonProgressControls from "./DungeonProgressControls";
import DungeonCheckpointDecision from "./DungeonCheckpointDecision";
import DungeonBossRoomNotice from "./DungeonBossRoomNotice";
import DungeonFarmVocationNotice from "./DungeonFarmVocationNotice";
import { useDungeonAnimationPreference } from "../../hooks/useDungeonAnimationPreference";

export interface DungeonPageProps {
  heroes: Hero[];
  activeDungeonFloor: number;
  activeDungeonRoom: number;
  autoExplore: boolean;
  dungeonProgress: CanonicalDungeonProgress;
  battleLogs: BattleLogEntry[];
  highestFloorReached: number;
  campLevel: number;
  canMutate: boolean;
  onToggleAutoExplore: () => void;
  activeEncounter: CanonicalActiveDungeonEncounter | null;
  encounterHistory: CanonicalDungeonEncounterRecord[];
  encounterPlayback: { encounterId: string; visibleCount: number; complete: boolean; speed?: 1 | 2 } | null;
  playbackSpeed?: 1 | 2;
  onChangePlaybackSpeed?: (speed: 1 | 2) => void;
  isExploring: boolean;
  onExplore: () => void;
  onChangeFloor: (direction: "prev" | "next") => void;
  onRetreatParty: () => void;
  onClearBattleLogs: () => void;
  onResetLevel: () => void;
  onResume: () => void;
  onSelectFarmZone: (zoneId: string) => void;
  pendingClassTransitions: CanonicalPendingClassTransition[];
  onCheckpointDecision: (decision: "continue" | "return_to_town") => void;
  onToggleHeroActive: (heroId: string) => void;
}

export default function DungeonPage(props: DungeonPageProps) {
  const { animationsEnabled, animationsRunning, toggleAnimations } = useDungeonAnimationPreference();
  const [selectedHeroId, setSelectedHeroId] = useState<string | null>(() => resolveSelectedHeroId(props.heroes, null));
  const [resetConfirming, setResetConfirming] = useState(false);
  const resetTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resolvedSelectedId = resolveSelectedHeroId(props.heroes, selectedHeroId);
  const selectedHero = props.heroes.find((hero) => hero.id === resolvedSelectedId) ?? null;
  const knockedOutHeroIds = props.dungeonProgress.expedition.knockedOutHeroIds;
  const roster = useMemo(() => createHeroRosterView(props.heroes, knockedOutHeroIds), [knockedOutHeroIds, props.heroes]);
  const progress = useMemo(() => createDungeonProgressView(props.activeDungeonFloor, props.activeDungeonRoom, props.highestFloorReached), [props.activeDungeonFloor, props.activeDungeonRoom, props.highestFloorReached]);
  const journey = useMemo(() => createUndercityJourneyView(props.dungeonProgress, props.heroes), [props.dungeonProgress, props.heroes]);
  const party = useMemo(() => createDungeonPartyView(props.heroes, roster, props.dungeonProgress), [props.dungeonProgress, props.heroes, roster]);
  const encounter = useMemo(() => createCurrentEncounterView(props.activeEncounter, props.encounterHistory, props.encounterPlayback, props.heroes), [props.activeEncounter, props.encounterHistory, props.encounterPlayback, props.heroes]);
  const history = useMemo(() => createDungeonHistoryView(props.encounterHistory, props.battleLogs, props.heroes, props.encounterPlayback), [props.encounterHistory, props.battleLogs, props.heroes, props.encounterPlayback]);
  const selectedHeroView = useMemo(
    () => createSelectedHeroView(selectedHero, Boolean(selectedHero && knockedOutHeroIds.includes(selectedHero.id))),
    [knockedOutHeroIds, selectedHero],
  );
  const equipment = useMemo(() => createHeroEquipmentView(selectedHero, []), [selectedHero]);
  const skills = useMemo(() => createHeroSkillsView(selectedHero), [selectedHero]);
  const activeHeroCount = party.party.filter(Boolean).length;
  const checkpointPending = props.dungeonProgress.expedition.phase === "checkpoint_decision";
  const { heroes, dungeonProgress, highestFloorReached, campLevel } = props;
  const bossRoom = useMemo(
    () => createBossRoomView({ heroes, dungeonProgress, highestFloorReached, campLevel }),
    [heroes, dungeonProgress, highestFloorReached, campLevel],
  );
  const segmentHeroIds = new Set(props.dungeonProgress.expedition.segmentHeroIds);
  const farmVocations = props.dungeonProgress.expedition.mode === "farm"
    ? props.pendingClassTransitions.flatMap((pending) => {
        if (!segmentHeroIds.has(pending.heroId)) return [];
        const hero = props.heroes.find((entry) => entry.id === pending.heroId);
        return hero ? [hero.name] : [];
      })
    : [];

  useEffect(() => {
    if (resolvedSelectedId !== selectedHeroId) setSelectedHeroId(resolvedSelectedId);
  }, [resolvedSelectedId, selectedHeroId]);

  useEffect(() => () => {
    if (resetTimeout.current) clearTimeout(resetTimeout.current);
  }, []);

  const handleReset = () => {
    if (resetConfirming) {
      if (resetTimeout.current) clearTimeout(resetTimeout.current);
      resetTimeout.current = null;
      setResetConfirming(false);
      props.onResetLevel();
      return;
    }
    setResetConfirming(true);
    resetTimeout.current = setTimeout(() => {
      setResetConfirming(false);
      resetTimeout.current = null;
    }, 4_000);
  };

  return <section aria-labelledby="dungeon-page-title" className="space-y-4 animate-fade-in motion-reduce:animate-none">
    <h2 id="dungeon-page-title" className="sr-only">Donjon</h2>
    {checkpointPending && props.dungeonProgress.expedition.checkpointFloor !== null && <DungeonCheckpointDecision
      floor={props.dungeonProgress.expedition.checkpointFloor}
      heroIds={props.dungeonProgress.expedition.segmentHeroIds}
      knockedOutHeroIds={props.dungeonProgress.expedition.knockedOutHeroIds}
      heroes={props.heroes}
      pendingClassTransitions={props.pendingClassTransitions}
      canMutate={props.canMutate}
      onDecision={props.onCheckpointDecision}
    />}
    <DungeonBossRoomNotice view={bossRoom} canMutate={props.canMutate} onReturnToTown={props.onRetreatParty} />
    <DungeonFarmVocationNotice heroNames={farmVocations} />
    {/* Everything around the fight is drawn at 80 % (CDI-104). */}
    <div className="grid grid-cols-1 items-start gap-3">
      <CurrentEncounterPanel view={encounter} canMutate={props.canMutate && !checkpointPending && !bossRoom?.closed && !journey.halted && !journey.awaitingFarmSelection} activeHeroCount={activeHeroCount} isExploring={props.isExploring} animationsEnabled={animationsEnabled} animationsRunning={animationsRunning} onExplore={props.onExplore} onToggleAnimations={toggleAnimations} playbackSpeed={props.playbackSpeed} actionSpeed={props.encounterPlayback?.speed} onChangePlaybackSpeed={props.onChangePlaybackSpeed} />
      <div className="min-w-0 [zoom:0.8]"><DungeonProgressControls view={progress} journey={journey} autoExplore={props.autoExplore} canMutate={props.canMutate && !checkpointPending} bossRoomClosed={Boolean(bossRoom?.closed)} encounterActive={Boolean(props.activeEncounter)} activeHeroCount={activeHeroCount} resetConfirming={resetConfirming} onChangeFloor={props.onChangeFloor} onToggleAutoExplore={props.onToggleAutoExplore} onRetreatParty={props.onRetreatParty} onResetLevel={handleReset} onResume={props.onResume} onSelectFarmZone={props.onSelectFarmZone} /></div>
      <div className="min-w-0 [zoom:0.8]"><DungeonPartyWorkspace party={party.party} reserves={party.reserves} selectedHeroId={resolvedSelectedId} selectedHero={selectedHeroView} equipment={equipment} skills={skills} canMutate={props.canMutate && !props.activeEncounter && props.dungeonProgress.expedition.phase === "preparing"} onSelectHero={setSelectedHeroId} onToggleHeroActive={props.onToggleHeroActive} /></div>
      <div className="min-w-0 [zoom:0.8]"><DungeonHistoryPanel view={history} onClearBattleLogs={props.onClearBattleLogs} /></div>
    </div>
  </section>;
}
