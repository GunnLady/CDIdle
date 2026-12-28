import { Lock, LockOpen } from "lucide-react";
import { getStorageVerdict, type StorageRowView } from "../../domain/storagePresentation";
import { rarityEdge, rarityText, verdictLabel, verdictText } from "./storageStyles";

function RowVerdict({ row, heroId }: { row: StorageRowView; heroId: string | null }) {
  if (row.heroes.length === 0) return null;
  const verdict = getStorageVerdict(row, heroId);
  const hero = row.heroes.find((entry) => entry.heroId === heroId);
  const improved = row.heroes.filter((entry) => entry.verdict === "better");
  if (!hero && improved.length > 0) return <>
    <strong className="block text-[14px] text-emerald-400">▲ Mieux pour</strong>
    <span className="text-[13px] text-[#dfceb5]">{improved.length === row.heroes.length && improved.length > 1 ? "tous les héros" : improved.map((entry) => entry.heroName).join(", ")}</span>
  </>;
  return <>
    <strong className={`block text-[14px] ${verdictText[verdict]}`}>{!hero && (verdict === "same" || verdict === "worse") ? "Aucun gain" : verdictLabel[verdict]}</strong>
    {hero && <span className="text-[13px] text-[#b9a48d]">{hero.headline}</span>}
  </>;
}

function TickBox({ name, ticked, total, onChange }: { name: string; ticked: number; total: number; onChange: (ticked: boolean) => void }) {
  // Half ticked: only some of the copies on this line will be recycled.
  return <input type="checkbox" ref={(box) => { if (box) box.indeterminate = ticked > 0 && ticked < total; }} className="h-5 w-5 cursor-pointer accent-ui-accent" checked={ticked === total} onChange={() => onChange(ticked < total)} aria-label={`Cocher ${name}`} />;
}

function CopiesButton({ label, title, onClick }: { label: string; title: string; onClick: () => void }) {
  return <button type="button" title={title} onClick={onClick} className="pointer-events-auto relative z-10 ml-2 inline-block cursor-pointer whitespace-nowrap rounded-ui-control border border-ui-border-subtle bg-black/40 px-2 text-[13px] text-ui-text hover:border-ui-accent focus-visible:outline-ui-focus">{label}</button>;
}

export default function StorageItemList({ rows, heroId, openId, tickedIds, splitIds, canRecycle, canLock, onOpen, onTick, onSplit, onLock }: {
  rows: StorageRowView[];
  heroId: string | null;
  openId: string | null;
  tickedIds: ReadonlySet<string>;
  /** Items shown one line per copy. */
  splitIds: ReadonlySet<string>;
  canRecycle: boolean;
  canLock: boolean;
  onOpen: (rowId: string) => void;
  onTick: (instanceIds: string[], ticked: boolean) => void;
  onSplit: (row: StorageRowView) => void;
  onLock: (row: StorageRowView) => void;
}) {
  return <ul data-testid="storage-item-list" className="max-xl:order-1 min-h-0 flex-1 space-y-0.5 xl:overflow-y-auto xl:pr-1">
    {rows.map((row, index) => <li key={row.id} data-testid={`storage-item-${row.id}`} className={`relative flex min-h-11 items-stretch rounded-ui-control border border-l-4 ${rarityEdge[row.rarity]} ${openId === row.id
      ? "border-y-ui-accent border-r-ui-accent bg-[#3a2513]"
      : "border-y-ui-border-subtle border-r-ui-border-subtle bg-black/30 hover:bg-black/10"}`}>
      {canRecycle && (row.locked
        ? <span className="w-10 shrink-0" />
        : <label className="relative z-10 flex w-10 shrink-0 cursor-pointer items-center justify-center" title="Cocher pour recycler">
          <TickBox name={row.item.name} ticked={row.instanceIds.filter((id) => tickedIds.has(id)).length} total={row.instanceIds.length} onChange={(ticked) => onTick(row.instanceIds, ticked)} />
        </label>)}
      {/* The whole line opens the item; the other controls lie above it. */}
      <button type="button" aria-pressed={openId === row.id} aria-labelledby={`storage-line-${row.id}`} onClick={() => onOpen(row.id)} className="absolute inset-0 cursor-pointer rounded-ui-control focus-visible:outline-ui-focus" />
      <div className={`pointer-events-none relative flex min-w-0 flex-1 items-center gap-3 py-0.5 pr-1 text-left leading-tight ${canRecycle ? "" : "pl-3"}`}>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px]">
            <strong id={`storage-line-${row.id}`} className={`break-words ${rarityText[row.rarity]}`}>{row.item.name}</strong>
            {row.instanceIds.length > 1 && <CopiesButton label={`×${row.instanceIds.length} Séparer`} title="Une ligne par exemplaire, pour en protéger ou en recycler un seul" onClick={() => onSplit(row)} />}
            {splitIds.has(row.copiesId) && rows[index + 1]?.copiesId === row.copiesId && rows[index - 1]?.copiesId !== row.copiesId && <CopiesButton label="Regrouper" title="Remettre les exemplaires identiques sur une seule ligne" onClick={() => onSplit(row)} />}
          </span>
          <span className="text-[13px] text-[#a8937d]">{row.typeLabel} · niveau {row.requiredLevel}</span>
        </span>
        <span className="max-w-[50%] shrink-0 text-right"><RowVerdict row={row} heroId={heroId} /></span>
      </div>
      <button
        type="button"
        aria-pressed={row.locked}
        aria-label={`Protéger ${row.item.name}`}
        title={row.locked ? "Protégé : ne peut pas être recyclé. Cliquer pour libérer." : "Protéger du recyclage"}
        disabled={!canLock}
        onClick={() => onLock(row)}
        className={`relative z-10 flex w-11 shrink-0 cursor-pointer items-center justify-center focus-visible:outline-ui-focus disabled:cursor-default ${row.locked ? "text-ui-accent" : "text-[#8f7a67] enabled:hover:text-ui-text"}`}
      >{row.locked ? <Lock aria-hidden="true" className="h-5 w-5" strokeWidth={2.5} /> : <LockOpen aria-hidden="true" className="h-5 w-5" />}</button>
    </li>)}
  </ul>;
}
