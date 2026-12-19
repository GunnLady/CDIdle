import { useId, useRef, type CSSProperties } from "react";
import { BODY_UNITS, useVisibleBody } from "./visibleBody";
import styles from "./ShadowDrop.module.css";

type ShadowStyle = CSSProperties & Record<`--${string}`, string | number>;
const n = (value: number) => value.toFixed(1);
/** Deterministic variety, no randomness. */
const noise = (seed: number) => (Math.abs(Math.sin(seed * 78.2 + 12.9)) * 43758.5) % 1;

/** The falling shadow, then the paler echoes that catch up with it: delay in ms and strength. */
const SHADOWS = [[65, 0.22], [33, 0.42], [0, 0.94]] as const;

/** Flat puddle with uneven tongues, centred on 0. */
function tongues(rx: number, ry: number): string {
  const points = Array.from({ length: 22 }, (_, index) => {
    const angle = (index / 22) * Math.PI * 2;
    const reach = index % 2 ? 1 : 1.18 + noise(index * 3 + 1) * 0.42;
    return [Math.cos(angle) * rx * reach, Math.sin(angle) * ry * reach] as const;
  });
  const middle = (index: number) => {
    const [from, to] = [points[index % 22], points[(index + 1) % 22]];
    return `${n((from[0] + to[0]) / 2)} ${n((from[1] + to[1]) / 2)}`;
  };
  return `M${middle(21)}${points.map(([x, y], index) => `Q${n(x)} ${n(y)} ${middle(index)}`).join("")}Z`;
}

/**
 * Crippling shot (CDI-121): the hit knocks the shadow of the target out of its
 * body. It stands behind for a beat, drops flat, followed by its echoes and a
 * few threads, spills on the ground and draws back. The target is never deformed.
 */
export function ShadowDrop({ spriteLoaded, spriteUrl }: { spriteLoaded: boolean; spriteUrl: string }) {
  const anchor = useRef<SVGSVGElement>(null);
  const id = `shadow-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const box = useVisibleBody(anchor, spriteLoaded);
  const unit = BODY_UNITS.height / 100;
  const body = { cx: box.left + box.width / 2, feet: (box.top + box.height) * unit, width: box.width, height: box.height * unit };
  // Threads and puddle follow the size of the target, from a rat to a boss.
  const aside = Math.min(13, body.width * 0.17);
  const pool = { rx: body.width * 0.52, ry: Math.min(6, body.width * 0.075) };
  return (
    <svg ref={anchor} aria-hidden="true" className={styles.layer} data-spell-layer="shot-crippling" data-testid="dungeon-combat-spell-cast"
      preserveAspectRatio="none" viewBox={`0 0 ${BODY_UNITS.width} ${BODY_UNITS.height}`}>
      {/* Nearly black violet with a thin lighter edge, readable on the dark stages. */}
      <filter id={id} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius="0.8" result="wide" />
        <feFlood floodColor="#a77bf0" />
        <feComposite in2="wide" operator="in" result="edge" />
        <feColorMatrix in="SourceGraphic" result="core"
          values="0.13 0.13 0.06 0 0.045  0.07 0.07 0.04 0 0.015  0.22 0.22 0.1 0 0.1  0 0 0 1 0" />
        <feMerge><feMergeNode in="edge" /><feMergeNode in="core" /></feMerge>
      </filter>
      <g transform={`translate(${n(body.cx + aside * 0.8)} ${n(body.feet - 1)})`}>
        <path className={styles.spill} d={tongues(pool.rx, pool.ry)} />
        <ellipse className={styles.pool} rx={n(pool.rx)} ry={n(pool.ry)} />
      </g>
      <g transform={`translate(${n(body.cx)} ${n(body.feet)})`} style={{ "--aside": `${n(aside)}px` } as ShadowStyle}>
        {SHADOWS.map(([lag, strength]) => (
          <g key={lag} className={lag ? styles.echo : styles.shadow} style={{ "--lag": lag, "--strength": strength } as ShadowStyle}>
            <image href={spriteUrl} filter={`url(#${id})`} preserveAspectRatio="none"
              x={n(box.sprite.left - body.cx)} y={n(box.sprite.top * unit - body.feet)} width={n(box.sprite.width)} height={n(box.sprite.height * unit)} />
          </g>
        ))}
        {Array.from({ length: 9 }, (_, index) => {
          const length = body.height * (0.11 + noise(index * 9) * 0.12);
          const half = length / 2;
          return (
            <g key={index} transform={`translate(${n(aside + ((index + 0.5) / 9 - 0.5) * body.width * 1.02 + (noise(index) - 0.5) * 5)} 0)`}>
              <g className={styles.thread} style={{
                "--from": `${n(-body.height * (0.85 - noise(index * 7) * 0.25))}px`, "--wait": Math.round(noise(index * 3) * 60), "--fall": Math.round(150 + noise(index * 5) * 50),
              } as ShadowStyle}>
                <path className={styles.threadEdge} d={`M0 ${n(-length)}Q1.6 ${n(-half * 0.6)} 0 0Q-1.6 ${n(-half * 0.6)} 0 ${n(-length)}Z`} />
                <path className={styles.threadCore} d={`M0 ${n(-length * 0.9)}Q0.7 ${n(-half * 0.6)} 0 -0.8Q-0.7 ${n(-half * 0.6)} 0 ${n(-length * 0.9)}Z`} />
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
