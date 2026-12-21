import type { CSSProperties } from "react";
import type { DungeonCombatSceneView } from "../../domain/dungeonCombatScene";
import styles from "./AmbushAttack.module.css";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** Pairs of eyes hidden in the arches and behind the gate: place in % of the room, size, moment they open. */
const EYES = [
  { x: 10.5, y: 42, size: 1, opens: 300 }, { x: 89, y: 45, size: 1.08, opens: 460 }, { x: 45.5, y: 33, size: 0.72, opens: 600 },
  { x: 15.5, y: 33, size: 0.74, opens: 700 }, { x: 83.5, y: 35, size: 0.78, opens: 790 }, { x: 54, y: 37, size: 0.84, opens: 860 },
  { x: 5, y: 53, size: 1.22, opens: 930 }, { x: 95, y: 56, size: 1.26, opens: 990 },
] as const;

/**
 * The ambush (CDI-130). The room darkens and eyes open all around the group,
 * whatever the outcome. Surprised, the eyes leap and the claws of the creature
 * attacks hit everybody; found out, the light comes back and they go out.
 */
export function AmbushAttack({ phase }: { phase: NonNullable<DungeonCombatSceneView["ambushPhase"]> }) {
  return (
    <div aria-hidden="true" className={styles.ambush} data-phase={phase} data-testid="dungeon-ambush-effects">
      {EYES.map(({ x, y, size, opens }, index) => (
        <svg key={x} className={styles.eyes} viewBox="-30 -14 60 28" data-ambush-eyes
          style={{ left: `${x}%`, top: `${y}%`, "--size": size, "--opens": opens, "--order": index, "--leap": `${(50 - x) * 0.5}cqi` } as Vars}>
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(${side * 14} 0) scale(${side} 1) rotate(-14)`}>
              <g className={styles.eye}>
                <path className={styles.rim} d="M-10 1Q-3 -8 11 -4Q6 7 -3 6Q-8 5 -10 1Z" />
                <path className={styles.iris} d="M-8 1Q-2 -6 9 -3Q5 5 -3 4.5Q-7 4 -8 1Z" />
                <path className={styles.core} d="M-4 1Q0 -4 6 -2Q3 3 -1 3Q-3 3 -4 1Z" />
                <path className={styles.slit} d="M1 -4.6Q2.6 0 0.6 4.4Q-0.8 0 1 -4.6Z" />
              </g>
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}
