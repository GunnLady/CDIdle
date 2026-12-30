import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from "lucide-react";
import type { DungeonProgressView, UndercityJourneyView } from "../../domain/dungeonPresentation";
import Panel from "../../ui/components/Panel";
import Tooltip from "../../ui/components/Tooltip";
import RoomProgress from "../../ui/patterns/RoomProgress";
import Button from "../../ui/primitives/Button";
import IconButton from "../../ui/primitives/IconButton";

export default function DungeonProgressControls(props: {
  view: DungeonProgressView;
  journey: UndercityJourneyView;
  autoExplore: boolean;
  canMutate: boolean;
  encounterActive: boolean;
  bossRoomClosed?: boolean;
  activeHeroCount: number;
  resetConfirming: boolean;
  onChangeFloor: (direction: "prev" | "next") => void;
  onToggleAutoExplore: () => void;
  onRetreatParty: () => void;
  onResetLevel: () => void;
  onResume: () => void;
  onSelectFarmZone: (zoneId: string) => void;
}) {
  const noParty = props.activeHeroCount === 0;
  const progressionUnavailable = props.journey.awaitingFarmSelection;
  const navigationDisabled = props.encounterActive || props.journey.halted || progressionUnavailable || props.journey.mode === "farm";
  const farmZoneSelectionDisabled = props.journey.mode === "farm" && !props.journey.halted;
  const autoDisabled = !props.canMutate || props.journey.halted || progressionUnavailable || props.bossRoomClosed || (!props.autoExplore && noParty);
  const autoUnavailableReason = !props.canMutate ? "Lecture seule" : props.journey.halted ? "Reprenez l’expédition" : progressionUnavailable ? "Choisissez une zone à farmer" : props.bossRoomClosed ? "Salle du boss fermée" : !props.autoExplore && noParty ? "Aucun héros actif" : undefined;
  const autoAction = <Button type="button" variant={props.autoExplore ? "primary" : "secondary"} size="sm" disabled={autoDisabled} onClick={props.onToggleAutoExplore} className="whitespace-nowrap uppercase">{props.autoExplore ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{props.autoExplore ? "Arrêter l’auto" : "Exploration auto"}</Button>;
  return <Panel title="Progression" subtitle={`Étage ${props.view.floor} · Salle ${props.view.room}/${props.view.roomCount}`} testId="dungeon-progression-panel" variant="strong" compact>
    <div className="flex flex-wrap items-center gap-2">
      <IconButton type="button" label="Étage précédent" disabled={!props.canMutate || navigationDisabled || !props.view.canGoPrevious} onClick={() => props.onChangeFloor("prev")}><ArrowLeft className="h-4 w-4" /></IconButton>
      <div className="min-w-[15rem] flex-1 overflow-x-auto rounded-ui-control border border-ui-border-subtle bg-ui-surface p-1"><RoomProgress label="Progression des salles" steps={props.view.rooms.map((room) => ({ id: String(room.number), label: String(room.number), state: room.state, boss: room.isBoss }))} /></div>
      <IconButton type="button" label="Étage suivant" disabled={!props.canMutate || navigationDisabled || props.view.floor >= props.journey.maxSelectableFloor || !props.view.canGoNext} onClick={() => props.onChangeFloor("next")}><ArrowRight className="h-4 w-4" /></IconButton>
    </div>

    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ui-text-muted">
        <span>Jalon commun : <strong className="text-ui-text">étage {props.journey.commonCheckpoint}</strong></span>
        {props.journey.members.map((member) => <span key={member.heroId}>{member.name} : {member.completedFloor}/50</span>)}
      </p>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {autoUnavailableReason ? <Tooltip label="Pourquoi l’exploration automatique est indisponible" content={autoUnavailableReason}>{autoAction}</Tooltip> : autoAction}
        <Button type="button" size="sm" variant="danger" disabled={!props.canMutate} onClick={props.onRetreatParty} className="whitespace-nowrap uppercase">Repli au campement</Button>
        <Button type="button" size="sm" variant={props.resetConfirming ? "danger" : "secondary"} disabled={!props.canMutate || navigationDisabled} onClick={props.onResetLevel} className="whitespace-nowrap uppercase"><RotateCcw className="h-3.5 w-3.5" />{props.resetConfirming ? "Confirmer le reset" : "Réinitialiser l’étage"}</Button>
      </div>
    </div>
    {props.journey.halted && <div className="mt-2 flex items-center justify-between gap-3 rounded-ui-control border border-amber-700/50 bg-amber-950/30 p-2 text-[13px] text-ui-text-muted"><span>Expédition arrêtée après {props.journey.haltReason === "wipe" ? "un wipe" : "un repli"}.</span><Button type="button" size="sm" variant="primary" disabled={!props.canMutate || noParty} onClick={props.onResume}>Reprendre</Button></div>}
    {props.journey.farmZones.length > 0 && <div className="mt-2 rounded-ui-control border border-ui-border-subtle bg-ui-surface p-2"><p className="mb-1 text-[13px] font-bold uppercase text-ui-text-muted">Zone à farmer</p><div className="flex flex-wrap gap-2">{props.journey.farmZones.map((zone) => <Button key={zone.id} type="button" size="sm" variant={zone.selected ? "primary" : "secondary"} disabled={!props.canMutate || props.encounterActive || farmZoneSelectionDisabled} onClick={() => props.onSelectFarmZone(zone.id)}>{zone.name}</Button>)}</div></div>}
  </Panel>;
}
