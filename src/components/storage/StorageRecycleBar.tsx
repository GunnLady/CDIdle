import { useState } from "react";
import type { StorageMaterialAmountView, StorageQuickPickView } from "../../domain/storagePresentation";
import Button from "../../ui/primitives/Button";
import { choiceClass } from "./storageStyles";

export default function StorageRecycleBar({ selection, count, valuableCount, betterCount, gains, quickPicks, tickedIds, canMutate, onToggleGroup, onClear, onRecycle }: {
  /** Names the ticked items, so that the question never carries over to others. */
  selection: string;
  count: number;
  /** Rare items or better among those ticked. */
  valuableCount: number;
  /** Items that would improve a hero among those ticked. */
  betterCount: number;
  gains: StorageMaterialAmountView[];
  quickPicks: StorageQuickPickView[];
  tickedIds: ReadonlySet<string>;
  canMutate: boolean;
  onToggleGroup: (instanceIds: string[], ticked: boolean) => void;
  onClear: () => void;
  onRecycle: () => void;
}) {
  const [askedFor, setAskedFor] = useState("");
  const asking = count > 0 && askedFor === selection;
  const gainText = gains.map((gain) => `+${gain.count} ${gain.name}`).join(" · ");
  const warnings = [valuableCount > 0 && `${valuableCount} de qualité rare ou plus`, betterCount > 0 && `${betterCount} mieux pour un héros`].filter(Boolean).join(", ");
  const small = "text-[13px]!";
  // On phones the groups come before the long list, and the summary stays at the bottom of the screen.
  return <div data-testid="storage-recycle-bar" className="contents">
    {!asking && quickPicks.length > 0 && <div role="group" aria-label="Cocher pour recycler" className="flex min-h-11 flex-wrap items-center gap-1.5 border-t border-ui-border-subtle pt-1">
      <span className="text-[13px] text-[#b9a48d]">À recycler :</span>
      {quickPicks.map((pick) => {
        const ticked = pick.instanceIds.every((id) => tickedIds.has(id));
        return <button key={pick.id} type="button" title={pick.hint} aria-pressed={ticked} disabled={!canMutate} onClick={() => onToggleGroup(pick.instanceIds, !ticked)} className={`min-h-10 text-[13px] disabled:cursor-default disabled:opacity-50 ${choiceClass(ticked)}`}>{pick.label} <span className="font-mono">{pick.count}</span></button>;
      })}
    </div>}
    {count > 0 && <div className="flex min-h-11 flex-wrap items-center gap-2 border-t border-ui-border-subtle pt-1 max-xl:order-2 max-xl:sticky max-xl:bottom-0 max-xl:bg-ui-panel max-xl:pb-1">
      <span role="status" className="mr-auto text-sm">
        <strong>{asking ? `Recycler ${count} objet${count > 1 ? "s" : ""} ? C’est définitif.` : `${count} objet${count > 1 ? "s" : ""}`}</strong>{" "}
        {warnings && <strong className="text-amber-400">dont {warnings} </strong>}
        <span className="text-[13px] text-[#c9b496]">→ {gainText}</span>
      </span>
      {/* « Non » takes the place of « Recycler », so that a double click recycles nothing. */}
      {asking ? <>
        <Button type="button" size="sm" className={small} variant="danger" disabled={!canMutate} onClick={() => { setAskedFor(""); onRecycle(); }}>Oui, recycler</Button>
        <Button type="button" size="sm" className={small} onClick={() => setAskedFor("")}>Non</Button>
      </> : <>
        <Button type="button" size="sm" className={small} onClick={onClear}>Tout décocher</Button>
        <Button type="button" size="sm" className={small} variant="danger" disabled={!canMutate} onClick={() => setAskedFor(selection)}>Recycler</Button>
      </>}
    </div>}
  </div>;
}
