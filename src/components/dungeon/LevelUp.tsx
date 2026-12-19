import type { CSSProperties } from "react";
import styles from "./LevelUp.module.css";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

const STAR = "M0 -6L1.3 -1.3L6 0L1.3 1.3L0 6L-1.3 1.3L-6 0L-1.3 -1.3Z";
/** x, y and delay in ms. Fixed places, no randomness. */
const STARS = [[4, 40, 260], [98, 26, 380], [8, 118, 460], [94, 108, 520]] as const;

/** Level reached after a fight (CDI-161): a sunburst opens behind the hero, under the new level. */
export function LevelUp({ level }: { level: number; key?: string }) {
  return <>
    <svg aria-hidden="true" className={`${styles.layer} ${styles.back}`} viewBox="0 0 104 164" preserveAspectRatio="xMidYMax meet">
      <g transform="translate(52 84)"><g className={styles.burst}>
        {Array.from({ length: 16 }, (_unused, index) => (
          <path key={index} className={index % 2 ? styles.rayShort : styles.rayLong} transform={`rotate(${index * 22.5})`}
            d={index % 2 ? "M-1.6 -8L-4 -30L0 -72L4 -30L1.6 -8Z" : "M-2 -8L-5.5 -34L0 -96L5.5 -34L2 -8Z"} />
        ))}
      </g></g>
    </svg>
    <svg aria-hidden="true" className={styles.layer} viewBox="0 0 104 164" preserveAspectRatio="xMidYMax meet">
      {STARS.map(([x, y, delay]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path className={styles.star} d={STAR} style={{ "--delay": delay } as Vars} />
        </g>
      ))}
    </svg>
    <strong className={styles.label} data-testid="dungeon-combat-level-up">Niveau {level}</strong>
  </>;
}
