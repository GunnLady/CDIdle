import type { BossRoomView } from "../../domain/bossRoomPresentation";
import Button from "../../ui/primitives/Button";

export default function DungeonBossRoomNotice(props: { view: BossRoomView | null; canMutate: boolean; onReturnToTown: () => void }) {
  if (!props.view) return null;
  const { advice, closed, floor, present, required } = props.view;
  return <div data-testid="dungeon-boss-room-notice" role="status" className={`flex flex-wrap items-center justify-between gap-3 rounded-ui-control border p-3 text-sm ${closed ? "border-amber-600/60 bg-amber-950/30 text-amber-100" : "border-ui-border-subtle bg-ui-surface text-ui-text-muted"}`}>
    <p className="min-w-0 flex-1 basis-60">
      <strong>{closed ? "Salle du boss fermée" : `Salle du boss de l’étage ${floor}`} : {required} héros requis ({present}/{required}).</strong> {advice}
    </p>
    {closed && <Button type="button" size="sm" variant="primary" disabled={!props.canMutate} onClick={props.onReturnToTown}>Retourner en ville</Button>}
  </div>;
}
