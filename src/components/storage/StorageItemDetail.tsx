import type { EquipmentItemView, EquipmentSlot } from "../../domain/heroEquipmentPresentation";
import { formatStorageDelta, sortByVerdict, type StorageHeroFitView, type StorageHeroView, type StorageRowView } from "../../domain/storagePresentation";
import Panel from "../../ui/components/Panel";
import Button from "../../ui/primitives/Button";
import HeroFace from "../HeroFace";
import StorageHeroGear from "./StorageHeroGear";
import { verdictLabel, verdictText } from "./storageStyles";

function HeroComparison({ hero }: { hero: StorageHeroFitView }) {
  const { candidate } = hero;
  return <>
    <p className="mb-2 flex items-baseline justify-between gap-2"><strong>Pour {hero.heroName}</strong><strong className={verdictText[hero.verdict]}>{verdictLabel[hero.verdict]}</strong></p>
    {candidate && (candidate.statDeltas.length > 0
      ? <dl className="space-y-1">{candidate.statDeltas.map((delta) => <div key={delta.label} className="grid grid-cols-[minmax(0,1fr)_auto_4.75rem] items-baseline gap-2">
        <dt className="text-[#c9b496]">{delta.label}</dt>
        <dd className="font-mono text-[13px] text-[#a8937d]">{delta.before.toLocaleString("fr-FR")} → {delta.after.toLocaleString("fr-FR")}</dd>
        <dd className={`text-right font-mono font-bold ${delta.value > 0 ? "text-emerald-400" : "text-red-400"}`}>{delta.value > 0 ? "▲" : "▼"} {formatStorageDelta(delta.value)}</dd>
      </div>)}</dl>
      : <p className="text-[#b9a48d]">Aucune statistique ne change.</p>)}
    {candidate && candidate.displacedItems.length > 0 && <p className="mt-2 text-[13px] text-[#b9a48d]">Retour au coffre : {candidate.displacedItems.join(", ")}</p>}
    {hero.blockedReason && <p role="status" className="mt-2 font-semibold text-red-400">{hero.blockedReason}</p>}
  </>;
}

function ItemFacts({ item, className = "" }: { item: EquipmentItemView; className?: string }) {
  const facts = [...item.facts.filter((fact) => fact.id !== "required-level"), ...item.modifiers];
  return <div className={`space-y-3 text-[13px] text-[#a8937d] ${className}`}>
    {facts.length > 0 && <dl className="space-y-0.5">{facts.map((fact) => <div key={fact.id} className="flex justify-between gap-3"><dt>{fact.label}</dt><dd className="text-right font-semibold text-ui-text">{fact.value}</dd></div>)}</dl>}
    {item.description && <p>{item.description}</p>}
  </div>;
}

function HeroChoice({ row, onHeroChange }: { row: StorageRowView; onHeroChange: (heroId: string) => void }) {
  if (row.heroes.length === 0) return <p className="text-[#b9a48d]">Recrutez un héros pour l’équiper.</p>;
  return <>
    <strong className="mb-2 block">À qui le donner ?</strong>
    <div className="space-y-1">{sortByVerdict(row.heroes).map((entry) => <button key={entry.heroId} type="button" onClick={() => onHeroChange(entry.heroId)} className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-ui-control border border-ui-border-subtle bg-black/25 px-2 py-1 text-left leading-tight hover:border-ui-accent focus-visible:outline-ui-focus">
      <HeroFace hero={entry.portrait} />
      <span className="min-w-0 flex-1"><strong className="block">{entry.heroName}</strong><span className="text-[13px] text-[#a8937d]">porte : {entry.wornName ?? "rien"}</span></span>
      <strong className={`text-[13px] ${verdictText[entry.verdict]}`}>{verdictLabel[entry.verdict]}</strong>
    </button>)}</div>
  </>;
}

/** Right side of the chest: what the chosen hero wears, then the worn item or the chest item being looked at. */
export default function StorageItemDetail({ row, hero, viewedSlot, opened, canEquip, onHeroChange, onViewSlot, onEquip, onClose }: {
  row: StorageRowView | undefined;
  hero: StorageHeroView | undefined;
  viewedSlot: EquipmentSlot | null;
  /** False when nothing was asked for: phones then keep the list free. */
  opened: boolean;
  canEquip: boolean;
  onHeroChange: (heroId: string) => void;
  onViewSlot: (slot: EquipmentSlot | null) => void;
  onEquip: (heroId: string, row: StorageRowView) => void;
  onClose: () => void;
}) {
  const worn = hero?.gear.find((entry) => entry.slot === viewedSlot && entry.item);
  const fit = row?.heroes.find((entry) => entry.heroId === hero?.heroId);
  if (!hero && !row) return null;
  const level = worn?.item?.facts.find((fact) => fact.id === "required-level")?.value;
  const title = worn?.item?.name ?? row?.item.name ?? hero!.heroName;
  const subtitle = worn?.item
    ? [`Porté par ${hero!.heroName}`, worn.item.rarityLabel, level && `niveau ${level}`].filter(Boolean).join(" · ")
    : row ? `${row.item.rarityLabel} · ${row.typeLabel} · niveau ${row.requiredLevel}` : hero!.identityLabel;
  return <div className={`min-h-0 flex-col max-xl:fixed max-xl:inset-x-2 max-xl:bottom-2 max-xl:z-40 max-xl:max-h-[72dvh] ${opened ? "flex" : "hidden xl:flex"}`}>
    <Panel compact testId="storage-item-detail" title={title} subtitle={subtitle} className="flex min-h-0 flex-1 flex-col" contentClassName="flex min-h-0 flex-1 flex-col gap-2 text-sm">
      {hero && <StorageHeroGear hero={hero} viewedSlot={worn ? viewedSlot : null} targetSlot={fit?.slot ?? null} className="border-b border-ui-border-subtle pb-2" onView={(slot) => onViewSlot(slot === viewedSlot ? null : slot)} />}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {worn?.item ? <ItemFacts item={worn.item} />
          : row ? <>
            <div>{fit ? <HeroComparison hero={fit} /> : <HeroChoice row={row} onHeroChange={onHeroChange} />}</div>
            <ItemFacts item={row.item} className="border-t border-ui-border-subtle pt-2" />
          </> : <p className="text-[#b9a48d]">Cliquez sur un équipement pour voir ses détails.</p>}
      </div>
      {(worn || row) && <div className={`flex flex-wrap gap-2 border-t border-ui-border-subtle pt-2 ${row && fit && !worn ? "" : "xl:hidden"}`}>
        {!worn && row && fit && <Button type="button" variant="primary" className="flex-1 max-xl:order-first max-xl:basis-full" disabled={!canEquip || Boolean(fit.blockedReason)} onClick={() => onEquip(fit.heroId, row)}>Équiper {fit.heroName}</Button>}
        <Button type="button" className="flex-1 xl:hidden" onClick={onClose}>Fermer</Button>
      </div>}
    </Panel>
  </div>;
}
