import { Dices, Shirt } from "lucide-react";
import { useRef } from "react";
import type { Hero } from "../../../shared/contracts/game";
import { createRecruitmentOfferView, type RecruitRerollView } from "../../domain/recruitmentPresentation";
import type { RecruitAction } from "../../hooks/useEntryLifecycleActions";
import Alert from "../../ui/components/Alert";
import Dialog from "../../ui/components/Dialog";
import Button from "../../ui/primitives/Button";
import HeroCandidateCard from "./HeroCandidateCard";

export interface RecruitmentOfferDialogProps {
  candidate: Hero;
  editedName: string;
  heroCount: number;
  rerolls: RecruitRerollView;
  pendingAction: RecruitAction | null;
  readOnly: boolean;
  blockReason?: string;
  onNameChange: (name: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onReroll: () => void;
  onChangeLook: () => void;
}

export default function RecruitmentOfferDialog({
  candidate,
  editedName,
  heroCount,
  rerolls,
  pendingAction,
  readOnly,
  blockReason,
  onNameChange,
  onConfirm,
  onCancel,
  onReroll,
  onChangeLook,
}: RecruitmentOfferDialogProps) {
  const nameInput = useRef<HTMLInputElement>(null);
  const offer = createRecruitmentOfferView(candidate, heroCount, editedName);
  const pending = pendingAction === "confirm";
  const commandsDisabled = pendingAction !== null || readOnly;
  const confirmDisabled = commandsDisabled || editedName.trim().length === 0;
  return <Dialog
    title="Nouveau Pacte de Recrutement"
    description="Si vous déclinez, ce candidat vous attendra."
    onDismiss={onCancel}
    initialFocusRef={nameInput}
    dismissDisabled={commandsDisabled}
    className="max-w-md select-none"
    footer={<>
      <Button type="button" className="flex-1" onClick={onCancel} disabled={commandsDisabled}>Décliner l'Offre</Button>
      <Button type="button" variant="primary" className="flex-1" busy={pending} onClick={onConfirm} disabled={confirmDisabled && !pending}>
        {pending ? "CONFIRMATION…" : `SCELLER (🪙 ${offer.cost.toLocaleString("fr-FR")})`}
      </Button>
    </>}
  >
      <HeroCandidateCard candidate={offer} nameLabel="Prénom de l'aventurier" nameInputRef={nameInput} onRename={onNameChange} action={
        <button type="button" onClick={onChangeLook} disabled={commandsDisabled} aria-busy={pendingAction === "look" || undefined} title="Gratuit : ne change que l’image" className="flex min-h-11 cursor-pointer items-center gap-2 rounded-ui-control border border-ui-border-subtle bg-black/40 px-3 text-[13px] font-semibold text-ui-text enabled:hover:border-ui-accent focus-visible:outline-ui-focus disabled:cursor-default disabled:opacity-45"><Shirt aria-hidden="true" className="h-4 w-4 shrink-0" />Autre apparence</button>
      } />
      <div className="mt-3 flex items-center gap-3">
        <Button type="button" size="sm" className="shrink-0 px-4" busy={pendingAction === "reroll"} onClick={onReroll} disabled={commandsDisabled || rerolls.available === 0}><Dices aria-hidden="true" className="h-4 w-4 shrink-0" />Autre candidat</Button>
        <p className="min-w-0 text-[13px] leading-tight text-ui-text-muted"><strong className={rerolls.available > 0 ? "text-ui-accent" : "text-amber-300"}>{rerolls.countLabel}</strong><span className="block">{rerolls.nextLabel}</span></p>
      </div>
      {readOnly && blockReason && <Alert variant="locked" live="polite" className="mb-3 text-center">{blockReason}</Alert>}
  </Dialog>;
}
