import type { CSSProperties, ReactNode } from "react";
import type { MeleeStrike } from "../../domain/weaponStrike";
import styles from "./WeaponStrike.module.css";

/**
 * Drawings of the basic attacks, one per type of weapon (CDI-162). Every time is
 * in base milliseconds around the hit, which is at 0. Attacks go along x.
 */
type Vars = CSSProperties & Record<`--${string}`, string | number>;
interface Palette { deep: string; mid: string; hot: string; white: string }
const RED: Palette = { deep: "#5c0a1a", mid: "#e02338", hot: "#ffd9b8", white: "#fffaf0" };
const VIOLET: Palette = { deep: "#241a6b", mid: "#6a55f0", hot: "#b7c4ff", white: "#f6f8ff" };
const POWDER: Palette = { deep: "#7a2608", mid: "#ff8a1f", hot: "#ffd873", white: "#fffbe6" };
const PINK: Palette = { deep: "#8f1f68", mid: "#e0529f", hot: "#ffb3d9", white: "#fff5fb" };
const SMOKE = ["#4b4642", "#837b73", "#b9b0a4"] as const;

const n = (value: number) => value.toFixed(2);
/** Sharp sliver along x, thickest at the share `belly` of its length. */
const lens = (length: number, half: number, belly = 0.6, from = 0) => (
  `M${n(from)} 0Q${n(from + length * belly)} ${n(-half * 2)} ${n(from + length)} 0Q${n(from + length * belly)} ${n(half * 2)} ${n(from)} 0Z`
);
const star = (points: number, outer: number, inner: number, seed = 0) => `M${Array.from({ length: points * 2 }, (_, index) => {
  const radius = index % 2 ? inner : outer * (0.68 + ((index * 37 + seed * 13) % 32) / 100);
  const angle = (index / (points * 2)) * 2 * Math.PI + seed;
  return `${n(Math.cos(angle) * radius)} ${n(Math.sin(angle) * radius)}`;
}).join("L")}Z`;

/** One movement: `at` is its start, `ms` its length. */
function Move({ name, at, ms, vars, children }: { name: string; at: number; ms: number; vars?: Vars; children: ReactNode; key?: string | number }) {
  return <g className={`${styles.move} ${styles[name]}`} style={{ "--at": at, "--ms": ms, ...vars } as Vars}>{children}</g>;
}
function Blade({ length, half, belly, from, palette }: { length: number; half: number; belly: number; from: number; palette: Palette }) {
  return <>{([[1.25, palette.deep], [1, palette.mid], [0.55, palette.hot], [0.26, palette.white]] as const).map(([share, color]) => (
    <path key={share} d={lens(length, half * share, belly, from)} fill={color} />
  ))}</>;
}
/** A star opens in `open` ms, then fades between `fade` and `end`. */
function Burst({ at, open, fade, end, points, outer, inner, seed, color }: {
  at: number; open: number; fade: number; end: number; points: number; outer: number; inner: number; seed?: number; color: string; key?: string | number;
}) {
  return <Move name="fade" at={at + fade} ms={end - fade}><Move name="grow" at={at} ms={open}><path d={star(points, outer, inner, seed)} fill={color} /></Move></Move>;
}
function Ring({ at, ms, from, to, width, color }: { at: number; ms: number; from: readonly [number, number]; to: readonly [number, number]; width: number; color: string; key?: string | number }) {
  return <ellipse className={`${styles.move} ${styles.ring}`} fill="none" stroke={color} style={{
    "--at": at, "--ms": ms, "--rx0": `${from[0]}px`, "--ry0": `${from[1]}px`, "--rx1": `${to[0]}px`, "--ry1": `${to[1]}px`, "--width": `${width}px`,
  } as Vars} />;
}
/** Short glints around the hit; the spread is fixed, never random. */
function Glints({ at, count, reach, colors, start = 0, spread = 360, length = 11 }: {
  at: number; count: number; reach: number; colors: readonly string[]; start?: number; spread?: number; length?: number;
}) {
  return <>{Array.from({ length: count }, (_, index) => (
    <g key={index} transform={`rotate(${n(start + (spread * (index + 0.5)) / count + ((index * 37) % 17) - 8)})`}>
      <Move name="glint" at={at} ms={190} vars={{ "--reach": `${n(8 + reach * (0.65 + ((index * 53) % 40) / 100))}px` }}>
        <path d={lens(length * (0.7 + (index % 3) * 0.25), 1.1)} fill={colors[index % colors.length]} />
      </Move>
    </g>
  ))}</>;
}

/** Blade: one clean cut across the body. */
const slash = (): ReactNode => <>
  <g transform="rotate(52)">
    <Move name="fade" at={170} ms={100}><Move name="cut" at={-35} ms={55} vars={{ "--origin": "-56px" }}><Move name="thin" at={60} ms={210}>
      <Blade length={112} half={5.6} belly={0.6} from={-56} palette={RED} />
    </Move></Move></Move>
  </g>
  <Glints at={10} count={8} reach={34} colors={[RED.hot, RED.white, RED.mid]} start={-70} spread={140} length={14} />
</>;
/** Point: it goes through, and rings open where it comes out. */
const stab = (): ReactNode => <>
  <Move name="fade" at={140} ms={100}><Move name="cut" at={-60} ms={65} vars={{ "--origin": "-78px" }}><Move name="pierce" at={20} ms={210}>
    <Blade length={104} half={4} belly={0.85} from={-78} palette={RED} />
  </Move></Move></Move>
  {[0, 1, 2].map((index) => (
    <g key={index} transform={`translate(${6 + index * 15} 0)`}><Ring at={index * 28} ms={200} from={[4, 9]} to={[9, 26]} width={3.6} color={index ? RED.mid : RED.hot} /></g>
  ))}
</>;
/** Weight: a burst and a round shock. */
const smash = (): ReactNode => <>
  {([[46, 16, 0, RED.deep], [38, 14, 0, RED.mid], [24, 10, 0.2, RED.hot], [13, 7, 0, RED.white]] as const).map(([outer, inner, seed, color]) => (
    <Burst key={outer} at={-8} open={53} fade={98} end={198} points={outer === 13 ? 8 : 9} outer={outer} inner={inner} seed={seed} color={color} />
  ))}
  <Ring at={10} ms={240} from={[16, 16]} to={[58, 58]} width={7} color={RED.mid} />
  <Ring at={10} ms={240} from={[13, 13]} to={[52, 52]} width={2.6} color={RED.hot} />
</>;
export const MELEE_ART: Record<MeleeStrike, () => ReactNode> = { slash, stab, smash };

const SHARDS = [0, 1, 2] as const;
const shardAt = (index: number) => (index - 2) * 38;
/** Magic: three shards gather, leave one after the other and meet on the target. */
export const arcaneTravel = (): ReactNode => <>
  {SHARDS.map((index) => {
    const at = shardAt(index);
    return <Move key={index} name="until" at={at - 330} ms={330}><Move name="cross" at={at - 220} ms={220}>
      <Move name="bend" at={at - 220} ms={220} vars={{ "--rest": `${(index - 1) * 12}px`, "--bend": `${(index - 1) * 40}px` }}>
        <Move name="cut" at={at - 220} ms={220} vars={{ "--origin": "0px" }}><path d={lens(30, 4, 0.2, -30)} fill={VIOLET.mid} opacity="0.8" /></Move>
        <Move name="grow" at={at - 330} ms={110}><path d={lens(15, 5, 0.6, -9)} fill={VIOLET.hot} /><path d={lens(10, 2.6, 0.6, -6)} fill={VIOLET.white} /></Move>
      </Move>
    </Move></Move>;
  })}
</>;
export const arcaneHit = (): ReactNode => <>
  {SHARDS.map((index) => (
    <g key={index} transform={`translate(${(index - 1) * 9} ${(index - 1) * -11})`}>
      <Burst at={shardAt(index)} open={40} fade={50} end={170} points={6} outer={20 + index * 5} inner={5} seed={index} color={VIOLET.mid} />
      <Burst at={shardAt(index)} open={40} fade={50} end={140} points={6} outer={11 + index * 3} inner={3} seed={index} color={VIOLET.white} />
    </g>
  ))}
  <Ring at={0} ms={230} from={[12, 12]} to={[42, 42]} width={4} color={VIOLET.hot} />
</>;

/** Iron ball lit from the upper left. */
function Ball({ radius, colors }: { radius: number; colors: readonly [string, string, string, string] }) {
  return <>{([[0, 0, 1], [0.08, 0.1, 0.8], [0.22, 0.3, 0.42], [0.3, 0.4, 0.17]] as const).map(([x, y, share], index) => (
    <circle key={share} cx={n(-radius * x)} cy={n(-radius * y)} r={n(radius * share)} fill={colors[index]} />
  ))}</>;
}
const IRON = ["#17120f", "#3d3430", "#7d6c62", "#d8c8bc"] as const;
const EMBER = ["#4a1206", "#a82c0c", "#e8641e", "#ffc27a"] as const;
const GLOWING = ["#8c2a08", "#ff7a1a", "#ffd873", "#fffbe6"] as const;
const PUFFS = [[0, 2, 8], [11, -5, 10], [23, 1, 9], [15, 6, 8], [32, -7, 6.5], [5, -7, 7]] as const;
/** The ball leaves this long before the hit. */
const FIRED = -165;
const HEATING = 245;
/** Bullet: the iron ball heats up among the sparks it draws in, then the powder throws it forward. */
export const bulletTravel = (): ReactNode => <>
  <Move name="until" at={FIRED - HEATING} ms={HEATING}><Move name="shake" at={FIRED - 110} ms={110}><Move name="swell" at={FIRED - HEATING} ms={HEATING}>
    <Move name="reveal" at={FIRED - 135} ms={75}><g className={styles.flicker}><path d={star(9, 19, 9)} fill={POWDER.deep} opacity="0.8" /></g></Move>
    <Ball radius={8} colors={IRON} />
    <Move name="reveal" at={FIRED - 215} ms={75}><Ball radius={8} colors={EMBER} /></Move>
    <Move name="reveal" at={FIRED - 122} ms={75}><Ball radius={8} colors={GLOWING} /></Move>
  </Move></Move></Move>
  {Array.from({ length: 9 }, (_, index) => (
    <g key={index} transform={`rotate(${(index * 137) % 360})`}><Move name="gather" at={FIRED - HEATING + index * 18} ms={83}>
      <path d={lens(9, 1.2)} fill={index % 3 ? POWDER.mid : POWDER.hot} />
    </Move></g>
  ))}
  <Move name="cloud" at={FIRED + 5} ms={425}>
    {([[1, 0, 0], [0.76, -0.14, -0.2], [0.4, -0.3, -0.42]] as const).map(([share, offsetX, offsetY], tone) => PUFFS.map(([x, y, radius]) => (
      <Move key={`${tone}:${x}`} name="puff" at={FIRED + 5} ms={425} vars={{ "--x": `${x}px`, "--y": `${y}px` }}>
        <circle cx={n(offsetX * radius)} cy={n(offsetY * radius)} r={n(radius * share)} fill={SMOKE[tone]} />
      </Move>
    )))}
  </Move>
  {([[1, POWDER.deep], [0.72, POWDER.mid], [0.42, POWDER.white]] as const).map(([share, color]) => (
    ([[0, 58, 7.5], [-24, 40, 5.5], [24, 40, 5.5], [-50, 25, 4], [50, 25, 4]] as const).map(([angle, length, half]) => (
      <g key={`${share}:${angle}`} transform={`rotate(${angle})`}><Move name="blast" at={FIRED - 6} ms={101}><path d={lens(length * share, half * share, 0.38)} fill={color} /></Move></g>
    ))
  ))}
  <Ring at={FIRED - 6} ms={101} from={[5, 12]} to={[12, 29]} width={3.4} color={POWDER.hot} />
  <Move name="until" at={FIRED} ms={-FIRED}><Move name="cross" at={FIRED} ms={-FIRED}>
    <Move name="cut" at={FIRED} ms={41} vars={{ "--origin": "0px" }}>
      {([POWDER.deep, POWDER.mid, POWDER.hot] as const).map((color, index) => <path key={color} d={lens(30 - index * 7, 7.5 - index * 2, 0.65, -(30 - index * 7))} fill={color} />)}
    </Move>
    <Ball radius={8} colors={GLOWING} />
  </Move></Move>
</>;
export const bulletHit = (): ReactNode => <>
  <Burst at={0} open={55} fade={90} end={220} points={7} outer={38} inner={18} color={POWDER.deep} />
  <Burst at={0} open={55} fade={80} end={200} points={7} outer={31} inner={14} seed={0.2} color={POWDER.mid} />
  <Burst at={0} open={55} fade={70} end={180} points={7} outer={18} inner={9} seed={0.4} color={POWDER.hot} />
  <Glints at={5} count={7} reach={30} colors={[POWDER.hot, POWDER.mid]} start={-60} spread={120} length={12} />
</>;

const NOTES = [{ x: -6, y: -14 }, { x: 6, y: 13 }, { x: 0, y: 0 }] as const;
const noteAt = (index: number) => (index - 1) * 50;
function Note({ pair }: { pair: boolean }) {
  const stems = pair ? "M3 -1V-17L15 -20V-4H13.4V-14.6L4.6 -12.4V-1Z" : "M3 -1V-18Q5 -13 10 -11.5Q12 -9 9.6 -5Q9.6 -9 4.6 -11V-1Z";
  return <g transform={`scale(1.05) translate(${pair ? -6 : -3} 8)`}>{([[PINK.deep, 3.6], [PINK.mid, 1.6], [PINK.white, 0]] as const).map(([color, edge]) => (
    <g key={edge} fill={color} stroke={color} strokeLinejoin="round" strokeWidth={edge}>
      <ellipse rx="4.6" ry="3.3" transform="rotate(-22)" /><path d={stems} />
      {pair && <ellipse cx="10.8" cy="-3.4" rx="4.4" ry="3.2" transform="rotate(-22 10.8 -3.4)" />}
    </g>
  ))}</g>;
}
/** Instrument: three notes dance across the room and burst one after the other. */
export const soundTravel = (): ReactNode => <>
  {NOTES.map((note, index) => {
    const at = noteAt(index);
    const drift = (share: number) => `${n(note.y * share + Math.sin(share * 7 + index * 2) * 9 * (1 - share))}px`;
    return <Move key={index} name="until" at={at - 330} ms={330}><Move name="cross" at={at - 240} ms={240} vars={{ "--shift": `${note.x}px` }}>
      <Move name="drift" at={at - 240} ms={240} vars={{ "--y0": drift(0), "--y1": drift(0.2), "--y2": drift(0.4), "--y3": drift(0.6), "--y4": drift(0.8), "--y5": drift(1) }}>
        <Move name="sway" at={at - 330} ms={330} vars={{ "--sway": index % 2 ? -1 : 1 }}><Move name="grow" at={at - 330} ms={90}><Note pair={index === 1} /></Move></Move>
      </Move>
    </Move></Move>;
  })}
</>;
export const soundHit = (): ReactNode => <>
  {NOTES.map((note, index) => (
    <g key={index} transform={`translate(${note.x} ${note.y})`}>
      <Burst at={noteAt(index)} open={45} fade={60} end={180} points={8} outer={21} inner={7.6} seed={index} color={PINK.mid} />
      <Burst at={noteAt(index)} open={45} fade={50} end={150} points={8} outer={12.2} inner={5} seed={index} color={PINK.white} />
    </g>
  ))}
</>;
