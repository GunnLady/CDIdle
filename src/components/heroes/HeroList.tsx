import { UserPlus } from "lucide-react";
import { useId } from "react";
import type { HeroesPageView, HeroRosterEntryView } from "../../domain/heroPresentation";
import { ACTIVE_HERO_LIMIT } from "../../../shared/domain/hero";
import Alert from "../../ui/components/Alert";
import Panel from "../../ui/components/Panel";
import Button from "../../ui/primitives/Button";
import HeroFace from "../HeroFace";
import Gauge from "./Gauge";

const groupTitle = "text-[13px] font-bold uppercase tracking-widest text-[#ae8650]";

/** Every hero of the guild, the team first. */
export default function HeroList({ view, selectedId, canMutate, canChangeComposition, compositionBlockReason, onSelect, onToggleActive, onRecruit }: {
  view: HeroesPageView;
  selectedId: string | null;
  canMutate: boolean;
  canChangeComposition: boolean;
  compositionBlockReason?: string;
  onSelect: (heroId: string) => void;
  onToggleActive: (heroId: string) => void;
  onRecruit: () => void;
}) {
  const team = view.roster.filter((hero) => hero.isActive);
  const reserve = view.roster.filter((hero) => !hero.isActive);
  const noteId = useId();
  /** Why nobody can move at all; a full team only stops the reserve. */
  const lockNote = !canMutate ? "Lecture seule" : !canChangeComposition ? compositionBlockReason ?? "Rencontre en cours" : null;
  const note = lockNote ?? (team.length >= ACTIVE_HERO_LIMIT ? "Équipe complète" : null);
  const heading = (title: string, reason: string | null) => <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
    <h4 className={groupTitle}>{title}</h4>{reason && <p id={noteId} className="text-[13px] text-amber-300">{reason}</p>}
  </div>;
  const recruitReason = canMutate ? view.recruitmentBlockReason : "Lecture seule";

  const line = (hero: HeroRosterEntryView) => {
    const action = hero.isActive ? "Retirer" : "Déployer";
    const disabled = !canChangeComposition || (!hero.isActive && !hero.canDeploy);
    const button = <button
      type="button"
      aria-label={`${action} ${hero.name}`}
      aria-describedby={disabled && note ? noteId : undefined}
      title={disabled ? hero.deploymentBlockReason ?? note ?? undefined : undefined}
      disabled={disabled}
      onClick={() => onToggleActive(hero.id)}
      className="relative z-10 min-h-11 w-17 shrink-0 sm:w-19 cursor-pointer rounded-ui-control border border-ui-border-subtle bg-black/40 text-[13px] font-semibold enabled:hover:border-ui-accent focus-visible:outline-ui-focus disabled:cursor-default disabled:opacity-45"
    >{action}</button>;
    const selected = hero.id === selectedId;
    return <li key={hero.id} data-selected={selected || undefined} className={`relative flex min-h-13 items-center gap-2 rounded-ui-control border pr-1 leading-tight ${selected ? "border-ui-accent bg-[#3a2513]" : "border-ui-border-subtle bg-black/30 hover:bg-black/10"}`}>
      {/* The whole line opens the hero; the action lies above it. */}
      <button type="button" data-testid={`hero-roster-${hero.id}`} aria-label={`Voir ${hero.name}`} aria-pressed={selected} onClick={() => onSelect(hero.id)} className="absolute inset-0 cursor-pointer rounded-ui-control focus-visible:outline-ui-focus" />
      <span className="pointer-events-none flex min-w-0 flex-1 items-center gap-2">
        <HeroFace hero={hero.portrait} className="h-11 w-11 sm:h-12.5 sm:w-12.5" />
        <span className="min-w-0 flex-1"><strong className="block break-words text-[15px]">{hero.name}</strong><span className="block text-[13px] text-[#a8937d]">{hero.className} {hero.level}</span></span>
        <span className="w-18 shrink-0 sm:w-24">{hero.conditionLabel
          ? <strong className="text-[13px] text-red-400">✚ {hero.conditionLabel}</strong>
          : <Gauge label="PV" value={hero.currentHp} max={hero.maxHp} color={hero.healthPercent <= 25 ? "bg-red-500" : "bg-emerald-500"} />}</span>
      </span>
      {button}
    </li>;
  };

  return <Panel compact title="Aventuriers" subtitle={`${view.roster.length} sur ${view.capacity}`} testId="hero-roster-panel" className="flex min-h-0 flex-col" contentClassName="flex min-h-0 flex-1 flex-col gap-2">
    <div data-testid="hero-roster-scroll" className="min-h-0 flex-1 xl:overflow-y-auto xl:pr-1">
      {view.roster.length === 0 ? <Alert variant="info" className="text-center">Aucun aventurier recruté.</Alert> : <>
        {heading(`Équipe · ${team.length} sur ${ACTIVE_HERO_LIMIT}`, lockNote)}
        <ul className="mb-2 space-y-1">
          {team.map(line)}
          {team.length < ACTIVE_HERO_LIMIT && <li className="flex min-h-11 items-center justify-center rounded-ui-control border border-dashed border-ui-border-subtle text-[13px] text-[#a8937d]">{ACTIVE_HERO_LIMIT - team.length === 1 ? "1 place libre" : `${ACTIVE_HERO_LIMIT - team.length} places libres`}</li>}
        </ul>
        {reserve.length > 0 && <>{heading(`Réserve · ${reserve.length}`, lockNote ? null : note)}<ul className="space-y-1">{reserve.map(line)}</ul></>}
      </>}
    </div>
    <Button type="button" variant="primary" className="shrink-0" disabled={!canMutate || !view.canRecruit} aria-label={`Recruter · ${view.recruitCost} or${recruitReason ? ` · ${recruitReason}` : ""}`} title={recruitReason} onClick={onRecruit}>
      {recruitReason ? <span className="text-[13px] text-amber-200">{recruitReason}{canMutate && view.recruitmentBlockReason === "Or insuffisant" && ` · ${view.recruitCost} or`}</span> : <><UserPlus className="h-4 w-4" />Recruter · {view.recruitCost} or</>}
    </Button>
  </Panel>;
}
