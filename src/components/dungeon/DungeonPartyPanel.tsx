import type { DungeonPartyHeroView } from "../../domain/dungeonPresentation";
import Card from "../../ui/components/Card";
import EmptySlot from "../../ui/components/EmptySlot";
import Panel from "../../ui/components/Panel";
import Tooltip from "../../ui/components/Tooltip";
import Button from "../../ui/primitives/Button";
import HeroFace from "../HeroFace";

function HeroVitals({ hero }: { hero: DungeonPartyHeroView }) {
  return <>
    <div className="mt-2 flex justify-between text-[13px] text-emerald-400"><span>PV</span><span>{hero.currentHp}/{hero.maxHp}</span></div>
    <div className="mt-1 h-1 overflow-hidden rounded bg-[#3a2118]"><span className="block h-full bg-emerald-600" style={{ width: `${hero.healthPercent}%` }} /></div>
    <div className="mt-2 flex justify-between text-[13px] text-sky-400"><span>PM</span><span>{hero.currentMana}/{hero.maxMana}</span></div>
    <div className="mt-1 h-1 overflow-hidden rounded bg-[#3a2118]"><span className="block h-full bg-sky-600" style={{ width: `${hero.manaPercent}%` }} /></div>
    <div className="mt-2 flex justify-between text-[13px] text-amber-400"><span>XP</span><span>{hero.isMaxLevel ? "Niveau maximum" : `${hero.xp}/${hero.xpNeeded}`}</span></div>
    <div className="mt-1 h-1 overflow-hidden rounded bg-[#3a2118]"><span className="block h-full bg-amber-500" style={{ width: `${hero.xpPercent}%` }} /></div>
  </>;
}

export default function DungeonPartyPanel(props: {
  party: Array<DungeonPartyHeroView | null>;
  reserves: DungeonPartyHeroView[];
  selectedHeroId: string | null;
  canMutate: boolean;
  onSelectHero: (heroId: string) => void;
  onToggleHeroActive: (heroId: string) => void;
}) {
  return <Panel title="Gestion du groupe" subtitle={`${props.party.filter(Boolean).length}/${props.party.length} héros engagés`} testId="dungeon-party-roster" variant="strong" compact className="h-full w-full" contentTestId="dungeon-party-scroll">
    <div className="grid grid-cols-2 gap-2">
      {props.party.map((hero, index) => hero ? <Card data-testid="dungeon-party-slot" key={hero.id} selected={props.selectedHeroId === hero.id} className={`flex flex-col p-2 ${hero.isKnockedOut ? "opacity-60" : ""}`}>
        <button type="button" aria-pressed={props.selectedHeroId === hero.id} onClick={() => props.onSelectHero(hero.id)} className="min-h-11 w-full flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#caa050]"><span className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2"><HeroFace hero={hero.portrait} className="h-14 w-14 sm:row-span-2" /><span className="items-baseline justify-between gap-x-1 sm:flex sm:self-end"><strong className="block min-w-0 break-words font-serif text-[13px] text-[#f0dfbe]">{hero.name}</strong><span className="shrink-0 text-[13px] text-[#caa050]">Niv. {hero.level}</span></span><span className="col-span-2 mt-1 block text-[13px] text-[#9f8872] sm:col-span-1 sm:mt-0 sm:self-start">{hero.race} · {hero.className}</span></span><HeroVitals hero={hero} /><span className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1 text-[13px] text-[#9f8872]"><span title="Puissance garantie de l'attaque normale avant le jet de l'arme">ATK <strong className="text-[#dfdbc7]">{hero.attackPower}</strong></span><span title="Défense physique">DEF <strong className="text-[#dfdbc7]">{hero.physicalDefense}</strong></span><span title="DPS estimé de l'attaque normale par cycle, avant défense et résistances">DPS <strong className="text-[#dfdbc7]">{hero.estimatedDps}</strong></span><span title="Vitesse">VIT <strong className="text-[#dfdbc7]">{hero.speed}</strong></span><span title="Taux de coups critiques">CRT <strong className="text-[#dfdbc7]">{hero.criticalChance}%</strong></span><span title="Esquive">ESQ <strong className="text-[#dfdbc7]">{hero.dodgeChance}%</strong></span></span></button>
        {hero.isKnockedOut && <p className="mt-2 rounded border border-red-700/60 bg-red-950/40 p-2 text-center text-[13px] font-bold uppercase text-red-200">KO — attend une salle de repos</p>}
        <Button type="button" size="xs" variant="danger" block aria-label={`Retirer ${hero.name}`} disabled={!props.canMutate} onClick={() => props.onToggleHeroActive(hero.id)} className="mt-2">Retirer</Button>
      </Card> : <EmptySlot data-testid="dungeon-party-slot" key={index} className="min-h-24 text-[13px]">Place libre</EmptySlot>)}
    </div>

    <div className="mt-2 border-t border-[#5c402b]/30 pt-2">
      <h4 className="mb-1 text-[13px] font-bold uppercase tracking-widest text-[#ae8650]">Liste des héros</h4>
      {props.reserves.length === 0 ? <EmptySlot className="text-[13px]">Aucun héros en réserve.</EmptySlot> : <div data-testid="dungeon-reserves-list" className="grid gap-2 sm:grid-cols-2">{props.reserves.map((hero) => {
        const unavailableReason = !props.canMutate ? "Lecture seule" : hero.deploymentBlockReason;
        const deployAction = <Button type="button" size="sm" variant="primary" aria-label={`Déployer ${hero.name}`} disabled={!props.canMutate || !hero.canDeploy} onClick={() => props.onToggleHeroActive(hero.id)} className="h-full">Déployer</Button>;
        return <Card key={hero.id} selected={props.selectedHeroId === hero.id} className="flex items-stretch gap-2 p-2">
        <button type="button" aria-pressed={props.selectedHeroId === hero.id} onClick={() => props.onSelectHero(hero.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"><HeroFace hero={hero.portrait} className="h-14 w-14" /><span className="min-w-0 flex-1"><strong className="block break-words font-serif text-[13px] text-[#e7d7bc]">{hero.name}</strong><span className="flex flex-wrap gap-x-2 text-[13px] text-[#8f7a67]"><span className="whitespace-nowrap">PV {hero.currentHp}/{hero.maxHp}</span><span className="whitespace-nowrap">PM {hero.currentMana}/{hero.maxMana}</span></span></span></button>
        {unavailableReason ? <Tooltip label={`Pourquoi ${hero.name} ne peut pas être déployé`} content={unavailableReason}>{deployAction}</Tooltip> : deployAction}
      </Card>;
      })}</div>}
    </div>
  </Panel>;
}
