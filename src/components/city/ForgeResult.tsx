import { useState } from "react";
import { Hammer, Sparkles } from "lucide-react";
import type { ForgePendingView } from "../../domain/forgePresentation";
import Alert from "../../ui/components/Alert";
import Button from "../../ui/primitives/Button";
import Checkbox from "../../ui/primitives/Checkbox";
import Select from "../../ui/primitives/Select";
import { rarityText } from "../storage/storageStyles";
import ForgeCosts from "./ForgeCosts";

/** The item just forged: keep it as it is, pay for the better quality, or give it up. */
export default function ForgeResult({ pending, canMutate, onFinalize, onCancel }: {
  pending: ForgePendingView; canMutate: boolean;
  onFinalize: (previewId: string, acceptUpgrade: boolean, modifier?: string) => void;
  onCancel: (previewId: string) => void;
}) {
  const [acceptUpgrade, setAcceptUpgrade] = useState(false);
  const [modifier, setModifier] = useState(pending.modifierOptions[0]?.stat ?? "");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const accepted = acceptUpgrade && pending.upgradeAvailable;
  const validModifier = pending.modifierOptions.some((entry) => entry.stat === modifier);
  const finalLabel = accepted ? pending.rarityLabel : pending.baseRarityLabel;
  return <section aria-label="Résultat de fabrication" className="flex min-h-0 flex-1 flex-col gap-3">
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-ui-accent/50 bg-black/40 text-ui-accent"><Hammer aria-hidden="true" className="h-7 w-7" /></span>
        <div className="min-w-0">
          <h3 className="break-words font-serif text-xl font-bold text-[#f3e5ca]">{pending.itemName}</h3>
          <p className="flex flex-wrap gap-x-3 text-sm"><span>Niveau {pending.itemLevel}</span><strong className={rarityText[accepted ? pending.offeredRarity : pending.baseRarity]}>Qualité finale : {finalLabel}</strong></p>
        </div>
      </div>
      <p className="text-sm text-[#b9a48d]">La fabrication est payée. Finalisez pour récupérer votre objet et découvrir son nom définitif.</p>
      {pending.upgradeAvailable && <div className="space-y-3 rounded-ui-panel border border-ui-accent/40 bg-black/25 p-3">
        <h4 className="flex items-center gap-2 font-serif font-bold text-ui-accent"><Sparkles aria-hidden="true" className="h-5 w-5" /><span>Qualité supérieure proposée : <span className={rarityText[pending.offeredRarity]}>{pending.rarityLabel}</span></span></h4>
        <p className="text-sm text-[#b9a48d]">Payez ce supplément pour améliorer la rareté et choisir une infusion. Sinon, l’objet garde la qualité {pending.baseRarityLabel.toLocaleLowerCase("fr")}.</p>
        <ForgeCosts costs={pending.upgradeCosts} />
        <Checkbox label="Accepter l’amélioration" checked={accepted} disabled={!canMutate || (!accepted && !pending.upgradeAffordable)} onChange={(event) => setAcceptUpgrade(event.target.checked)} />
        {!pending.upgradeAffordable && <p className="text-sm text-amber-300">Matériaux insuffisants pour l’amélioration. La version de base reste récupérable.</p>}
        {accepted && <Select label="Modificateur d’infusion" description="La puissance du bonus dépend du niveau et de la qualité de l’objet." value={modifier} disabled={!canMutate} onChange={(event) => setModifier(event.target.value)}>
          {pending.modifierOptions.map((entry) => <option key={entry.stat} value={entry.stat}>{entry.label}</option>)}
        </Select>}
      </div>}
    </div>
    <div className="shrink-0 space-y-2 border-t border-ui-border-subtle pt-2">
      {!canMutate && <p className="text-[13px] text-amber-300">Lecture seule</p>}
      {confirmCancel ? <Alert variant="warning" title="Abandonner cette fabrication ?">
        <p>L’objet sera perdu et l’or et les matériaux déjà dépensés ne seront pas remboursés.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setConfirmCancel(false)}>Garder l’objet</Button>
          <Button variant="danger" disabled={!canMutate} onClick={() => onCancel(pending.previewId)}>Confirmer l’abandon</Button>
        </div>
      </Alert> : <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <Button block variant="primary" disabled={!canMutate || (accepted && (!pending.upgradeAffordable || !validModifier))} onClick={() => onFinalize(pending.previewId, accepted, accepted ? modifier : undefined)}>Finaliser · {finalLabel}</Button>
        <Button variant="ghost" className="shrink-0" disabled={!canMutate} onClick={() => setConfirmCancel(true)}>Abandonner la fabrication</Button>
      </div>}
    </div>
  </section>;
}
