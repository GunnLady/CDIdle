import { useId, useRef, type CSSProperties } from "react";
import { useStrikePoint } from "./visibleBody";
import { EdgeFilter } from "./EnemyIntent";
import type { DungeonCreatureAttack } from "../../domain/dungeonContactProfile";
import styles from "./CreatureStrike.module.css";

type StrikeStyle = CSSProperties & Record<`--${string}`, string | number>;
type Stop = readonly [offset: number, color: string, opacity?: number];

const n = (value: number) => value.toFixed(2);
const FULL_TURN = Math.PI * 2;
const lens = (length: number, half: number, belly = 0.5) => (
  `M0 0Q${n(length * belly)} ${n(-half)} ${n(length)} 0Q${n(length * belly)} ${n(half)} 0 0Z`
);

function Gradient({ id, stops }: { id: string; stops: readonly Stop[] }) {
  return <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    {stops.map(([offset, color, opacity = 1]) => <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
  </linearGradient>;
}

/** Short flying glints around the hit; the spread is fixed, never random. */
function Sparks({ count, colors, reach, length, delay = 0, start = 0, spread = 360 }: {
  count: number; colors: readonly string[]; reach: number; length: number; delay?: number; start?: number; spread?: number;
}) {
  return <>{Array.from({ length: count }, (_, index) => (
    <g key={index} transform={`rotate(${n(start + (spread * (index + 0.5)) / count + ((index * 37) % 17) - 8)})`}>
      <path className={styles.spark} d={lens(length * (0.7 + (index % 3) * 0.25), 0.9 + (index % 2) * 0.4, 0.7)} fill={colors[index % colors.length]}
        style={{ "--reach": `${n(reach * (0.65 + ((index * 53) % 40) / 100))}px`, "--span": 150 + (index % 4) * 20, "--wait": delay } as StrikeStyle} />
    </g>
  ))}</>;
}

const FANG_STOPS = [[0, "#f0b27a", 0], [0.3, "#ffdba6", 0.8], [0.62, "#fff4d8"], [1, "#ffffff"]] as const;
const FANG_SHADE_STOPS = [[0, "#b5623a", 0], [1, "#e0a468"]] as const;
/** Horizontal place, length and width of each fang; `sign` -1 is the lower jaw. */
const JAWS = [
  { sign: 1, open: 34, fangs: [[-17, 33, 11], [17, 33, 11]] },
  { sign: -1, open: 30, fangs: [[-11, 25, 9], [11, 25, 9]] },
] as const;
const PUNCTURES = [[-16, -5, 82, 13.75], [16, -5, 98, 13.75], [-12, 8, 92, 10], [12, 8, 88, 10]] as const;

/** One fang pointing down, its root fading into the dark. */
function Fang({ id, x, y, length, width, lean }: { id: string; x: number; y: number; length: number; width: number; lean: number; key?: number }) {
  const tip = `${n(x + lean)} ${n(y + length)}`;
  return <g>
    <path fill={`url(#${id}-fang)`} d={`M${n(x - width / 2)} ${n(y)}C${n(x - width * 0.5)} ${n(y + length * 0.45)} ${n(x + lean * 0.4 - width * 0.16)} ${n(y + length * 0.8)} ${tip}C${
      n(x + lean * 0.6 + width * 0.3)} ${n(y + length * 0.7)} ${n(x + width * 0.55)} ${n(y + length * 0.4)} ${n(x + width / 2)} ${n(y)}Z`} />
    <path fill={`url(#${id}-shade)`} opacity="0.55" d={`M${n(x + width * 0.12)} ${n(y + length * 0.12)}Q${n(x + width * 0.3 + lean * 0.3)} ${n(y + length * 0.55)} ${tip}Q${
      n(x + lean * 0.7 + width * 0.34)} ${n(y + length * 0.62)} ${n(x + width * 0.46)} ${n(y + length * 0.12)}Z`} />
  </g>;
}

/** Four long fangs snap shut and leave their marks. */
function Bite({ id }: { id: string }) {
  return <>
    <Gradient id={`${id}-fang`} stops={FANG_STOPS} />
    <Gradient id={`${id}-shade`} stops={FANG_SHADE_STOPS} />
    {PUNCTURES.map(([x, y, angle, length], index) => (
      <g key={index} transform={`translate(${x} ${y}) rotate(${angle}) translate(${n(-length / 2)} 0)`}>
        <g className={styles.puncture} style={{ "--wait": index * 6 } as StrikeStyle}>
          <path d={lens(length, length * 0.3)} fill="#7c0c22" />
          <path d={lens(length * 0.94, length * 0.2)} fill="#e02338" />
          <path d={lens(length * 0.7, length * 0.07, 0.4)} fill="#ffe0c8" />
        </g>
      </g>
    ))}
    {JAWS.map(({ sign, open, fangs }) => (
      <g key={sign} className={styles.jaw} style={{ "--sign": sign, "--open": `${open}px` } as StrikeStyle}>
        <g transform={`scale(1 ${sign})`}>
          {fangs.map(([x, length, width]) => (
            <Fang key={x} id={id} lean={-x * 0.07} length={length} width={width} x={x} y={-17 * (1 - (x / 40) ** 2) - 1} />
          ))}
        </g>
      </g>
    ))}
    <Sparks colors={["#fff3d6", "#ff9a63"]} count={7} length={7} reach={30} />
  </>;
}

const WOUND = { deep: "#5c0a1a", red: "#e02338", hot: "#ffd9b8", white: "#fffaf0" } as const;
/** Ragged streak: thin start, swollen middle, torn tail. */
function streak(length: number, half: number, seed: number, scale: number): string {
  const steps = 9;
  const side = (index: number, edge: number) => {
    const share = index / steps;
    const width = index === 0 || index === steps ? 0
      : half * scale * Math.sin(Math.PI * (share * 0.92 + 0.04)) ** 0.8 * (1 + 0.28 * Math.sin(seed * 3 + index * 2.3));
    return `${n(share * length)} ${n(edge < 0 ? -width : width * (0.8 + 0.3 * Math.sin(seed + index * 1.7)))}`;
  };
  const indexes = Array.from({ length: steps + 1 }, (_, index) => index);
  return `M${[...indexes.map((index) => side(index, -1)), ...indexes.reverse().map((index) => side(index, 1))].join("L")}Z`;
}
const RAKES = [[6, -31, 46], [23, -32, 62], [33, -20, 50]] as const;

/** Three claws rake the body, one just after the other. */
function Claws() {
  return <>
    {RAKES.map(([x, y, length], index) => (
      <g key={x} transform={`translate(${x} ${y}) rotate(126)`}>
        <g className={styles.rake} style={{ "--wait": index * 14, "--slide": `${n(length * 0.14)}px` } as StrikeStyle}>
          <path d={streak(length, 4, index, 1.25)} fill={WOUND.deep} />
          <path d={streak(length, 4, index, 1)} fill={WOUND.red} />
          <path d={streak(length, 4, index, 0.55)} fill={WOUND.hot} />
          <path d={streak(length * 0.94, 4, index, 0.24)} fill={WOUND.white} transform={`translate(${n(length * 0.03)} 0)`} />
        </g>
      </g>
    ))}
    <Sparks colors={["#fff0da", "#e02338", "#ff9a63"]} count={8} length={8} reach={32} spread={130} start={70} />
  </>;
}

/** Radius, number, length and width of the teeth of each ring, from the outside in. */
const TOOTH_RINGS = [[37, 10, 19, 7.5], [25, 8, 14, 6], [14, 6, 9, 4.6]] as const;

/** Rings of teeth close one after the other, like the mouth of a lamprey, and leave a round mark. */
function Suction({ id }: { id: string }) {
  return <>
    <Gradient id={`${id}-fang`} stops={FANG_STOPS} />
    <Gradient id={`${id}-shade`} stops={FANG_SHADE_STOPS} />
    {TOOTH_RINGS.map(([radius, count, length, width], ring) => (
      <g key={radius} className={styles.ring} style={{ "--wait": ring * 22.5, "--turn": ring % 2 ? 1 : -1 } as StrikeStyle}>
        {Array.from({ length: count }, (_, index) => (
          <g key={index} transform={`rotate(${n(((index + ring * 0.5) / count) * 360)}) translate(0 ${-radius})`}>
            <Fang id={id} lean={1} length={length} width={width} x={0} y={0} />
          </g>
        ))}
      </g>
    ))}
    <g className={styles.welt}>
      {Array.from({ length: 12 }, (_, index) => (
        <path key={index} d={lens(5.9, 1.4)} fill={index % 3 ? WOUND.red : WOUND.hot} transform={`rotate(${index * 30 + 8}) translate(8.7 0)`} />
      ))}
    </g>
  </>;
}

const SHELL_STOPS = [[0, "#1b5550"], [0.35, "#3fa59a"], [0.62, "#f3a25c"], [1, "#fff0cf"]] as const;
/** The upper finger is the larger one. */
const FINGERS = [{ sign: 1, size: 0.92 }, { sign: -1, size: 0.66 }] as const;
const GRIPS = [[-22, 4.2], [-13, 5], [-4, 4.4], [6, 5], [16, 4]] as const;

const finger = (size: number, grow: number) => `M36 ${n(-2 - grow)}C26 ${n(-24 * size - grow)} -10 ${n(-25 * size - grow)} -31 ${n(2 - grow * 0.2)}C-22 ${
  n(-9 * size + grow)} -10 ${n(-12 * size + grow)} -2 ${n(-9 * size + grow)}C4 ${n(-6 * size + grow)} 8 ${n(-10 * size + grow)} 14 ${n(-7 * size + grow)}C22 ${
  n(-4 * size + grow)} 30 -1 36 ${n(-2 + grow)}Z`;

const burst = (size: number) => `M${Array.from({ length: 18 }, (_, index) => {
  const radius = size * (index % 2 ? 3.4 : 8 + ((index * 29) % 13));
  return `${n(Math.cos((index / 18) * FULL_TURN) * radius)} ${n(Math.sin((index / 18) * FULL_TURN) * radius)}`;
}).join("L")}Z`;

/** Two fingers hinged on the side of the attacker close, hold, then crack. */
function Pinch({ id }: { id: string }) {
  return <>
    <Gradient id={`${id}-shell`} stops={SHELL_STOPS} />
    {FINGERS.map(({ sign, size }) => (
      <g key={sign} className={styles.finger} style={{ "--sign": sign } as StrikeStyle}>
        <g transform={`scale(1 ${sign})`}>
          <path d={finger(size, 1.4)} fill="#0d2a2c" opacity="0.85" />
          <path d={finger(size, 0)} fill={`url(#${id}-shell)`} />
          <path d={`M26 ${n(-13 * size)}C14 ${n(-21 * size)} -8 ${n(-21 * size)} -22 ${n(-8 * size)}C-8 ${n(-18.6 * size)} 12 ${n(-18.6 * size)} 26 ${n(-13 * size)}Z`} fill="#d7fff2" opacity="0.9" />
          {GRIPS.map(([x, height]) => {
            const y = -11 * size * (1 - ((x - 3) / 36) ** 2) + 0.5;
            return <path key={x} fill="#fff0cf" d={`M${n(x - 3.4)} ${n(y - 2)}Q${n(x - 1)} ${n(y + height)} ${n(x - 1.4)} ${n(y + height)}Q${
              n(x + 2.6)} ${n(y + height * 0.4)} ${n(x + 3.4)} ${n(y - 2)}Z`} />;
          })}
        </g>
      </g>
    ))}
    <g transform="translate(-12 0)">
      <g className={styles.crack}>
        <path d={burst(1)} fill="#f58a3c" />
        <path d={burst(0.66)} fill="#fff6d8" />
      </g>
      <Sparks colors={["#fffbe9", "#f3a25c", "#8fe0cf"]} count={9} delay={45} length={8} reach={32} />
    </g>
  </>;
}

const GOO = {
  green: { dark: "#0f4a22", mid: "#2fa83a", film: "#58cf3f", light: "#a8f24a", shine: "#f4ffd0" },
  blue: { dark: "#0b3550", mid: "#1f8fb4", film: "#3fb9d8", light: "#7de6f5", shine: "#eafcff" },
} as const;
const DROPS = [8, 45, 88, 130, 168, 205, 240, 275, 312, 345] as const;

/** A bubble of slime closes over the target and pops into drops of the same matter. */
function Bubble({ id, matter }: { id: string; matter: keyof typeof GOO }) {
  const goo = GOO[matter];
  return <>
    <radialGradient id={`${id}-film`}>
      <stop offset="0" stopColor={goo.light} stopOpacity="0.05" />
      <stop offset="0.62" stopColor={goo.film} stopOpacity="0.22" />
      <stop offset="0.86" stopColor={goo.light} stopOpacity="0.65" />
      <stop offset="0.95" stopColor={goo.shine} stopOpacity="0.95" />
      <stop offset="1" stopColor={goo.dark} stopOpacity="0.9" />
    </radialGradient>
    <g className={styles.bubble}>
      <ellipse fill={`url(#${id}-film)`} rx="30" ry="33" />
      <path d="M-20 -16Q-14 -28 -2 -29" fill="none" stroke={goo.shine} strokeLinecap="round" strokeWidth="3" />
      <circle cx="-22" cy="-8" fill={goo.shine} r="1.7" />
    </g>
    {DROPS.map((angle, index) => {
      const radius = 2.4 + (index % 3) * 0.9;
      const [x, y] = [Math.cos((angle / 360) * FULL_TURN), Math.sin((angle / 360) * FULL_TURN)];
      return <g key={angle}>
        <g transform={`rotate(${angle}) translate(33 0)`}><path className={styles.shred} d="M0 -9Q7 0 0 9Q3 0 0 -9Z" fill={goo.light} /></g>
        <g className={styles.drop} style={{ "--x": n(x), "--y": n(y) } as StrikeStyle}>
          <circle fill={goo.dark} r={n(radius)} />
          <circle cx={n(-radius * 0.06)} cy={n(-radius * 0.08)} fill={goo.mid} r={n(radius * 0.86)} />
          <ellipse cx={n(-radius * 0.18)} cy={n(-radius * 0.28)} fill={goo.light} rx={n(radius * 0.55)} ry={n(radius * 0.42)} />
          <ellipse cx={n(-radius * 0.3)} cy={n(-radius * 0.42)} fill={goo.shine} rx={n(radius * 0.22)} ry={n(radius * 0.15)} />
        </g>
      </g>;
    })}
  </>;
}

function Drawing({ attack, id }: { attack: DungeonCreatureAttack; id: string }) {
  switch (attack.style) {
    case "bite": return <Bite id={id} />;
    case "pinch": return <Pinch id={id} />;
    case "claw": return <Claws />;
    case "suction": return <Suction id={id} />;
    case "slime": return <Bubble id={id} matter={attack.matter ?? "green"} />;
  }
}

/**
 * Attack of a creature (CDI-120), drawn on its target: the body part that hits
 * gives the movement, the creature gives the matter and the size. The anchor is
 * the one of the weapon marks; the target itself is never deformed. During
 * a round of assault (CDI-126), outlines of the same drawing open outwards: the
 * lines that closed on the enemy when the round was announced, in reverse.
 */
export function CreatureStrike({ attack, delayMs, empowered, targetActorId, timingScale }: {
  attack: DungeonCreatureAttack; delayMs: number; empowered?: boolean; targetActorId: string; timingScale: number;
}) {
  const anchor = useRef<SVGSVGElement>(null);
  useStrikePoint(anchor, 0.4);
  const id = `strike-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      ref={anchor}
      aria-hidden="true"
      className={styles.strike}
      data-contact-style={attack.style}
      data-empowered={empowered || undefined}
      data-matter={attack.matter}
      data-target-actor-id={targetActorId}
      data-testid="dungeon-creature-strike"
      style={{ "--timing-scale": timingScale, "--contact": delayMs, "--size": attack.size } as StrikeStyle}
      viewBox="-50 -50 100 100"
    >
      {empowered && <EdgeFilter id={`${id}-edge`} />}
      {empowered && [0, 1].map((echo) => (
        <g key={echo} className={styles.echo} style={{ "--wait": echo * 40 } as StrikeStyle}>
          <g filter={`url(#${id}-edge)`}><Drawing attack={attack} id={`${id}-${echo}`} /></g>
        </g>
      ))}
      <Drawing attack={attack} id={id} />
    </svg>
  );
}
