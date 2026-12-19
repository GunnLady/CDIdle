import { useRef, type CSSProperties } from "react";
import { BODY_UNITS, useVisibleBody } from "./visibleBody";
import styles from "./StaticTrap.module.css";

type TrapStyle = CSSProperties & Record<`--${string}`, string | number>;
/** Deterministic variety, no randomness. */
const jitter = (seed: number) => Math.abs(Math.sin(seed * 78.2 + 12.9));

/** Short forked bolts rising from the ground. */
function groundBolts(from: { x: number; y: number }, rx: number, ry: number): { trunk: string; forks: string }[] {
  return [[-0.92, 0.95], [-0.5, 1.62], [0.06, 1.86], [0.56, 1.55], [0.92, 0.85]].map(([side, rise], bolt) => {
    const steps = 13;
    const points = Array.from({ length: steps + 1 }, (_, index) => {
      const share = index / steps;
      const sway = index === 0 || index === steps ? 0 : (jitter(bolt * 11 + index * 3) - 0.5) * 9;
      // Opens out quickly, then climbs along the side.
      return [from.x + rx * side * Math.sin((share * Math.PI) / 2) + sway, from.y - ry * rise * share ** 1.25 + (jitter(bolt * 5 + index) - 0.5) * 3];
    });
    const path = (line: number[][]) => `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
    const forks = [5, 9].map((index) => {
      const [x, y] = points[index];
      const turn = (index + bolt) % 2 ? 1 : -1;
      return path([[x, y], [x + turn * 4, y - 2], [x + turn * 4.5, y - 6], [x + turn * 9, y - 8]]);
    });
    return { trunk: path(points), forks: forks.join("") };
  });
}

/** Angular signs drawn in a 10 x 14 box. */
const RUNES = ["M0 -7L4 0L0 7L-4 0Z", "M-4 -7H4L-4 7H4Z", "M3 -7L-3 -3V3L3 7M3 -2V2", "M-3 -7V7M-3 -4L4 0L-3 4", "M-4 -7V7M4 -7V7M-4 -3L4 3", "M0 -7V7M-4 -4L4 4", "M-4 -1L0 -6L4 -1L0 4ZM0 4V8"];

/**
 * Static trap (CDI-123): it only weakens magic, so a ward of signs around the target
 * goes out, sign after sign, under short discharges from the ground.
 */
export function StaticTrap({ spriteLoaded }: { spriteLoaded: boolean; key?: string }) {
  const anchor = useRef<SVGSVGElement>(null);
  const body = useVisibleBody(anchor, spriteLoaded);
  const unit = BODY_UNITS.height / 100;
  const [cx, top, height] = [body.left + body.width / 2, body.top * unit, body.height * unit];
  const bottom = top + height;
  const size = height / 105;
  const bolts = groundBolts({ x: cx, y: bottom }, body.width / 2 + 2, height * 0.15);
  return (
    <svg ref={anchor} aria-hidden="true" className={styles.trap} data-spell-layer="trap" data-testid="dungeon-combat-static-trap"
      preserveAspectRatio="none" viewBox={`0 0 ${BODY_UNITS.width} ${BODY_UNITS.height}`}>
      <g transform={`translate(${cx.toFixed(1)} ${(top + height * 0.46).toFixed(1)})`}>
          {/* Signs behind the body are smaller and dimmer. */}
          {Array.from({ length: 12 }, (_, index) => {
            const angle = ((index + 0.5) / 12) * Math.PI * 2;
            const [x, y] = [Math.cos(angle) * (body.width / 2 + 13 * size), Math.sin(angle) * 13 * size];
            const front = y > 0;
            return (
              <g key={index} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(size * (front ? 0.95 : 0.7) * (0.55 + 0.45 * Math.abs(Math.sin(angle)))).toFixed(2)} ${(size * (front ? 0.95 : 0.7)).toFixed(2)})`} opacity={front ? 1 : 0.5}>
                <g className={styles.rune} style={{ "--order": (index * 5) % 12 } as TrapStyle}>
                  <path className={styles.runeGlow} d={RUNES[index % RUNES.length]} /><path className={styles.runeLine} d={RUNES[index % RUNES.length]} />
                </g>
              </g>
            );
          })}
        </g>
      {bolts.map(({ trunk, forks }) => (
        <g key={trunk} className={styles.bolt}>
          <path className={styles.boltGlow} d={trunk + forks} /><path className={styles.boltLine} d={trunk + forks} />
        </g>
      ))}
    </svg>
  );
}
