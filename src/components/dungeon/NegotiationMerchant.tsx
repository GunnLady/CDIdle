import { useId, type CSSProperties } from "react";
import { ENCOUNTER_VISUAL_KEYS } from "../../assets/encounterVisuals";
import type { DungeonCombatSceneView } from "../../domain/dungeonCombatScene";
import { useEncounterVisualAsset } from "../../hooks/useEncounterVisualAsset";
import { NegotiationTalk } from "./NegotiationTalk";
import styles from "./NegotiationMerchant.module.css";

type Phase = NonNullable<DungeonCombatSceneView["negotiationPhase"]>;
/** Poses of the sheet, from left to right. */
const POSES = ["offer", "coat", "purse", "fist", "leave"] as const;
type Pose = typeof POSES[number];
/** Each pose and the moment it is taken, in the time of the scene. */
type Acting = readonly (readonly [Pose, number])[];
/** Size of one pose, and its place in the drawing it was cut from. */
const CELL = { width: 264, height: 352, x: 170, y: 90, scale: 2.5 };
/** The purse alone, cut out of the pose that holds it. */
const PURSE = "176,500 200,484 224,488 226,436 272,436 274,488 294,494 322,560 304,628 250,648 196,632 174,580";

const acting = (phase?: Phase, loss?: boolean): Acting => {
  switch (phase) {
    case "attempt": return [["offer", 0], ["coat", 200]];
    case "solved": return [["coat", 0], ["purse", 60], ["offer", 230]];
    case "failed": return [["coat", 0], ["fist", 90]];
    case "strike": return loss ? [["offer", 0], ["fist", 330], ["leave", 470]] : [["fist", 0], ["leave", 160]];
    default: return [["offer", 0]];
  }
};

/**
 * The shady merchant (CDI-133): he opens his coat, then tosses a purse to the hero, or refuses and leaves.
 * He only helps himself when the resolver really took gold.
 */
export function NegotiationMerchant({ phase, settled, loss }: { phase?: Phase; settled?: boolean; loss?: boolean }) {
  const { url, loading, descriptor } = useEncounterVisualAsset(ENCOUNTER_VISUAL_KEYS.encounters.negotiation.prop);
  const id = useId();
  if (!url && !loading) return <span aria-hidden="true">{descriptor.fallbackGlyph || "?"}</span>;
  const poses = acting(phase, loss);
  const drawing = (pose: Pose) => (
    <svg x={CELL.x} y={CELL.y} width={CELL.width * CELL.scale} height={CELL.height * CELL.scale} viewBox={`${POSES.indexOf(pose) * CELL.width} 0 ${CELL.width} ${CELL.height}`}>
      <image href={url ?? undefined} width={CELL.width * POSES.length} height={CELL.height} />
    </svg>
  );
  const purse = <g transform="scale(.6) translate(-250 -545)"><g clipPath={`url(#${id}purse)`}>{drawing("purse")}</g></g>;
  return (
    <>
      <svg aria-hidden="true" className={styles.stage} data-phase={phase} data-loss={loss || undefined} data-settled={settled || undefined}
        data-testid="dungeon-negotiation-merchant" viewBox="0 0 768 512">
        <defs><clipPath id={`${id}purse`}><polygon points={PURSE} /></clipPath></defs>
        {url && <g className={styles.merchant}>
          <ellipse cx={420} cy={446} rx={165} ry={19} fill="#050302" opacity={0.55} />
          <g transform="translate(420 448) scale(.6) translate(-520 -955)">
            {poses.map(([pose, from], index) => (
              <g key={`${phase}-${pose}`} className={styles.pose} data-pose={pose} data-last={index === poses.length - 1 || undefined}
                style={{ "--from": from, "--to": poses[index + 1]?.[1] ?? 99999 } as CSSProperties}>{drawing(pose)}</g>
            ))}
          </g>
        </g>}
        {url && !settled && phase === "solved" && <g className={styles.given} data-negotiation-purse="given">{purse}</g>}
        {url && !settled && phase === "strike" && loss && <g className={styles.taken} data-negotiation-purse="taken">{purse}</g>}
      </svg>
      {phase && !settled && <NegotiationTalk phase={phase} loss={loss} />}
    </>
  );
}
