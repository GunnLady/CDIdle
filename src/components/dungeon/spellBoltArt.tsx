import type { CSSProperties, ReactNode } from "react";
import type { ElementalEffect } from "../../domain/spellEffect";
import { arcaneHit, arcaneTravel, bulletHit, bulletTravel, soundHit, soundTravel } from "./weaponStrikeArt";
import styles from "./SpellBolt.module.css";

/** Drawings of the elemental attacks (CDI-122, CDI-123); SpellBolt measures the actors and places them. */
export type BoltStyle = CSSProperties & Record<`--${string}`, string | number>;
export interface Point { x: number; y: number }

export const n = (value: number) => value.toFixed(1);
/** Deterministic variety, no randomness. */
const noise = (seed: number) => Math.abs(Math.sin(seed * 78.2 + 12.9));
const FRAMES = [0, 1, 2];

/** Shared paints. Each bolt draws once, so fixed ids are enough. */
export const Paints = () => (
  <defs>
    <radialGradient id="bolt-heart">
      <stop offset="0" stopColor="#fffdf0" /><stop offset="0.34" stopColor="#fff0a8" /><stop offset="0.6" stopColor="#ffb43c" />
      <stop offset="0.84" stopColor="#ee5a17" /><stop offset="1" stopColor="#a8200c" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="bolt-halo">
      <stop offset="0" className={styles.haloStop} stopOpacity="0.55" /><stop offset="1" className={styles.haloStop} stopOpacity="0" />
    </radialGradient>
    <radialGradient id="bolt-frost">
      <stop offset="0" stopColor="#ffffff" /><stop offset="0.45" stopColor="#e4f8ff" stopOpacity="0.9" /><stop offset="1" stopColor="#8fd6f5" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="bolt-ball">
      <stop offset="0" stopColor="#ffffff" /><stop offset="0.38" stopColor="#efe9ff" /><stop offset="0.7" stopColor="#a48cff" stopOpacity="0.9" />
      <stop offset="1" stopColor="#5a35d6" stopOpacity="0.15" />
    </radialGradient>
    <linearGradient id="bolt-tongue" x1="0" x2="0" y1="1" y2="0">
      <stop offset="0" stopColor="#fff3b8" stopOpacity="0.2" /><stop offset="0.16" stopColor="#ffe17a" /><stop offset="0.42" stopColor="#ff9a2a" />
      <stop offset="0.74" stopColor="#dd3f12" /><stop offset="1" stopColor="#7d1408" stopOpacity="0.5" />
    </linearGradient>
    <linearGradient id="bolt-ice-lit" x1="0" x2="1"><stop offset="0" stopColor="#bfeaff" /><stop offset="1" stopColor="#ffffff" /></linearGradient>
    <linearGradient id="bolt-ice-body" x1="0" x2="1"><stop offset="0" stopColor="#2f78b8" /><stop offset="0.6" stopColor="#74c3ec" /><stop offset="1" stopColor="#d5f4ff" /></linearGradient>
    <linearGradient id="bolt-ice-shade" x1="0" x2="1"><stop offset="0" stopColor="#173f78" /><stop offset="1" stopColor="#4b9fd4" /></linearGradient>
    <linearGradient id="bolt-water" x1="0" x2="1">
      <stop offset="0" stopColor="#1c5fa8" stopOpacity="0" /><stop offset="0.35" stopColor="#2478c4" stopOpacity="0.8" /><stop offset="1" stopColor="#7fd0f7" />
    </linearGradient>
    <linearGradient id="bolt-drop" x1="0" x2="0" y1="1" y2="0">
      <stop offset="0" stopColor="#e9faff" /><stop offset="0.4" stopColor="#6cc4f2" /><stop offset="1" stopColor="#1f6db8" stopOpacity="0.7" />
    </linearGradient>
    <linearGradient id="bolt-rock-lit" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#d8b98c" /><stop offset="1" stopColor="#8b6a48" /></linearGradient>
    <linearGradient id="bolt-rock-mid" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#9a7650" /><stop offset="1" stopColor="#5d442e" /></linearGradient>
    <linearGradient id="bolt-rock-shade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#5c4430" /><stop offset="1" stopColor="#33241a" /></linearGradient>
    <radialGradient id="bolt-dust"><stop offset="0" stopColor="#b9a88f" stopOpacity="0.75" /><stop offset="1" stopColor="#7d6d58" stopOpacity="0" /></radialGradient>
    {/* Stone grain. */}
    <filter id="bolt-rough" x="-20%" y="-10%" width="140%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="2" seed="7" result="grain" />
      <feDisplacementMap in="SourceGraphic" in2="grain" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="rock" />
      <feColorMatrix in="grain" values="0 0 0 0 0.08  0 0 0 0 0.05  0 0 0 0 0.02  1.5 0 0 0 -0.62" />
      <feComposite in2="rock" operator="in" result="pits" />
      <feMerge><feMergeNode in="rock" /><feMergeNode in="pits" /></feMerge>
    </filter>
    {/* Ragged edges, like torn fire. */}
    <filter id="bolt-ragged" x="-20%" y="-30%" width="140%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency="0.09 0.16" numOctaves="3" seed="4" />
      <feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </defs>
);

/** Thin strand of fire leaving the head of the flame and streaming behind it. */
function strand(seed: number, reach: number, width: number): string {
  const lane = noise(seed) * 2 - 1;
  const x = -2 - noise(seed + 2) * 5;
  const y = lane * 8.6 * Math.sqrt(1 - (x / 12) ** 2);
  const length = reach * (0.5 + noise(seed + 4) * 0.5) * (1.1 - Math.abs(lane) * 0.4);
  const bend = (noise(seed + 6) - 0.5) * 9;
  const tipY = y * 0.45 + (noise(seed + 8) - 0.5) * 8;
  return `M${n(x + 5)} ${n(y - width)}C${n(x - length * 0.3)} ${n(y - width * 1.2)} ${n(x - length * 0.6)} ${n(tipY + bend - width * 0.5)} ${n(x - length)} ${n(tipY)}`
    + `C${n(x - length * 0.55)} ${n(tipY + bend * 0.8 + width * 0.6)} ${n(x - length * 0.25)} ${n(y + width * 1.1)} ${n(x + 5)} ${n(y + width)}Z`;
}
const STRANDS = [
  { paint: "#8f1a0a", count: 9, reach: 52, width: 2.6 }, { paint: "#e0440f", count: 11, reach: 44, width: 2.1 },
  { paint: "#ff8d22", count: 11, reach: 34, width: 1.6 }, { paint: "#ffd35c", count: 9, reach: 24, width: 1.1 }, { paint: "#fff6c4", count: 6, reach: 15, width: 0.8 },
];

/** Upright flame standing on its base, leaning at the tip. */
function tongue(width: number, height: number, lean: number): string {
  const p = (x: number, y: number) => `${n(x)} ${n(-y * height)}`;
  return `M0 0C${p(-width, 0)} ${p(-width * 1.2, 0.34)} ${p(-width * 0.5, 0.56)}C${p(-width * 0.1, 0.7)} ${p(lean * 0.4, 0.8)} ${p(lean, 1)}`
    + `C${p(lean + width * 0.3, 0.76)} ${p(width * 0.7, 0.66)} ${p(width * 0.9, 0.36)}C${p(width * 1.1, 0.12)} ${p(width * 0.7, 0)} 0 0Z`;
}

function fire(distance: number): ReactNode {
  return <>
    <g className={styles.travel} style={{ "--start": 0.36 } as BoltStyle}>
      <g className={styles.grow}>
        <ellipse cx="-8" rx="46" ry="27" fill="url(#bolt-halo)" />
        {FRAMES.map((frame) => (
          <g key={frame} className={styles.frame} style={{ "--frame": frame } as BoltStyle}>
            <g filter="url(#bolt-ragged)">
              {STRANDS.map((layer, depth) => Array.from({ length: layer.count }, (_, index) => (
                <path key={`${depth}-${index}`} fill={layer.paint} d={strand(frame * 31 + depth * 13 + index * 3 + 1, layer.reach, layer.width)} />
              )))}
              <ellipse cx="1" rx={12.5 + frame * 0.4} ry="11" fill="url(#bolt-heart)" />
            </g>
          </g>
        ))}
      </g>
    </g>
    {Array.from({ length: 9 }, (_, index) => {
      const share = (index + 0.6) / 9.4;
      return (
        <g key={index} transform={`translate(${n(share * distance)} ${n((noise(index * 3) - 0.5) * 16)})`}>
          <path className={styles.lick} d="M4 0C2 -2.4 -3 -2 -9 -0.6C-4 0.4 -2 2.4 1 2C3 1.8 4 1 4 0Z" fill={index % 3 ? "#ff9a2e" : "#ffe08a"}
            style={{ "--at": (0.42 + Math.sqrt(share) * 0.62).toFixed(3), "--size": (0.5 + noise(index * 5) * 0.7).toFixed(2) } as BoltStyle} />
        </g>
      );
    })}
  </>;
}

/** The fireball splashes on the body: angle, length, width, lean. Uneven, mostly up and back. */
const SPLASH = [[-104, 27, 6.5, -5], [-62, 34, 7.5, 6], [-18, 30, 7, 5], [24, 25, 6, -5], [68, 19, 5, 4], [128, 15, 4.5, -3], [-146, 18, 5, 4]];
const fireHit = (): ReactNode => <>
  <circle className={styles.halo} r={44} fill="url(#bolt-halo)" />
  <g filter="url(#bolt-ragged)">
    {SPLASH.map(([angle, height, width, lean], index) => (
      <g key={angle} transform={`rotate(${angle})`}>
        <g className={styles.splash} style={{ "--order": index % 3 } as BoltStyle}>
          <path fill="url(#bolt-tongue)" d={tongue(width, height, lean)} />
          <path fill="#ffd974" opacity="0.85" d={tongue(width * 0.5, height * 0.55, lean * 0.4)} />
        </g>
      </g>
    ))}
    <circle className={styles.core} r={18} fill="url(#bolt-heart)" />
  </g>
  {/* Then only embers drift up. */}
  {Array.from({ length: 9 }, (_, index) => (
    <g key={index} transform={`translate(${n((index - 4) * 6 + noise(index) * 5)} ${n(noise(index * 3) * 34 - 16)})`}>
      <path className={styles.ember} d="M0 -2.6C1.4 -1 1.7 0.4 0 1.9C-1.7 0.4 -1.2 -0.9 0 -2.6Z" fill={index % 3 ? "#ff9a2e" : "#ffe08a"}
        style={{ "--order": (index * 4) % 9, "--drift": `${n((noise(index * 7) - 0.5) * 18)}px`, "--size": (1.1 + noise(index * 5) * 0.9).toFixed(2) } as BoltStyle} />
    </g>
  ))}
</>;

/** Cut crystal pointing right: three planes, inner veins and a bright ridge. */
const Crystal = ({ length, width }: { length: number; width: number }) => {
  const p = (x: number, y: number) => `${n(x * length)} ${n(y * width)}`;
  return <>
    <path fill="url(#bolt-ice-shade)" d={`M${p(1, 0)}L${p(0.34, 1)}L${p(-0.62, 0.72)}L${p(-1, 0.1)}L${p(-0.5, 0.18)}L${p(0.3, 0.24)}Z`} />
    <path fill="url(#bolt-ice-body)" d={`M${p(1, 0)}L${p(0.3, 0.24)}L${p(-0.5, 0.18)}L${p(-1, 0.1)}L${p(-0.72, -0.62)}L${p(0.1, -0.36)}Z`} />
    <path fill="url(#bolt-ice-lit)" d={`M${p(1, 0)}L${p(0.1, -0.36)}L${p(-0.72, -0.62)}L${p(-0.2, -0.96)}L${p(0.42, -0.86)}Z`} />
    <path fill="#0f3468" opacity="0.35" d={`M${p(0.34, 1)}L${p(0.02, 0.22)}L${p(-0.62, 0.72)}Z`} />
    <path className={styles.vein} d={`M${p(-0.5, 0.18)}L${p(-0.28, -0.48)}M${p(0.1, -0.36)}L${p(0.3, 0.24)}M${p(-0.1, 0.2)}L${p(0.12, 0.62)}M${p(0.42, -0.86)}L${p(0.5, -0.2)}`} />
    <path className={styles.ridge} d={`M${p(1, 0)}L${p(0.1, -0.36)}L${p(-0.72, -0.62)}`} />
  </>;
};

const ice = (distance: number): ReactNode => <>
  <g className={styles.travel} style={{ "--start": 0.62 } as BoltStyle}>
    <ellipse cx="-4" rx="36" ry="11" fill="url(#bolt-halo)" className={styles.grow} />
    {/* Cold mist drawn behind it once it leaves. */}
    <g className={styles.wake}>
      {Array.from({ length: 5 }, (_, index) => (
        <path key={index} fill={index % 2 ? "#dff6ff" : "#7cc4ea"} opacity={0.3 + noise(index) * 0.4}
          d={`M-14 ${n((index - 2) * 1.1)}Q${n(-34 - noise(index * 3) * 16)} ${n((index - 2) * 1.5 - 1)} ${n(-48 - noise(index * 5) * 38)} ${n((index - 2) * 1)}Q-34 ${n((index - 2) * 1.4 + 0.8)} -14 ${n((index - 2) * 1.1 + 0.9)}Z`} />
      ))}
    </g>
    <g className={styles.grow}><Crystal length={27} width={3.6} /></g>
  </g>
  {Array.from({ length: 4 }, (_, index) => {
    const share = (index + 0.7) / 4.6;
    return (
      <g key={index} transform={`translate(${n(share * distance)} ${n((noise(index * 3 + 1) - 0.5) * 18)})`}>
        <path className={styles.lick} d="M0 -3.4L0.7 -0.7L3.4 0L0.7 0.7L0 3.4L-0.7 0.7L-3.4 0L-0.7 -0.7Z" fill="#e8f9ff"
          style={{ "--at": (0.66 + Math.sqrt(share) * 0.38).toFixed(3), "--size": (0.6 + noise(index * 5) * 0.7).toFixed(2) } as BoltStyle} />
      </g>
    );
  })}
</>;

/** The crystal breaks into a few thin pieces: thrown x, y, length, width, angle. */
const PIECES = [[-40, -20, 10, 1.9, 205], [-20, -42, 8.5, 1.6, 245], [17, -38, 9.5, 1.8, 295], [-42, 6, 7, 1.4, 172], [36, -10, 7.5, 1.5, 345]];
const iceHit = (): ReactNode => <>
  <circle className={styles.halo} r={32} fill="url(#bolt-halo)" />
  <g className={styles.frost}><circle r={13} fill="url(#bolt-frost)" filter="url(#bolt-ragged)" /></g>
  {PIECES.map(([x, y, length, width, angle], index) => (
    <g key={angle} className={styles.blade} style={{
      "--x": `${x}px`, "--y": `${y}px`, "--fall": `${34 + index * 4}px`, "--spin": `${index % 2 ? 120 : -100}deg`,
    } as BoltStyle}>
      <g transform={`rotate(${angle})`}><Crystal length={length} width={width} /></g>
    </g>
  ))}
</>;

/** Jagged line along x, broken twice at uneven places; the ends stay on the axis. */
function zigzag(length: number, height: number, steps: number, seed: number): Point[] {
  let points = Array.from({ length: steps + 1 }, (_, index): Point => ({
    x: (length * (index + (index > 0 && index < steps ? (noise(seed + index * 3) - 0.5) * 0.8 : 0))) / steps,
    y: index === 0 || index === steps ? 0 : (noise(seed * 3 + index * 7) * 2 - 1) * height,
  }));
  for (const share of [0.3, 0.26]) {
    points = points.flatMap((point, index) => {
      const next = points[index + 1];
      if (!next) return [point];
      const [dx, dy] = [next.x - point.x, next.y - point.y];
      const along = 0.3 + noise(seed + index * 5 + share) * 0.4;
      const off = (noise(seed * 7 + index * 11 + share * 100) * 2 - 1) * share;
      return [point, { x: point.x + dx * along - dy * off, y: point.y + dy * along + dx * off }];
    });
  }
  return points;
}
const line = (points: Point[]) => `M${points.map((point) => `${n(point.x)} ${n(point.y)}`).join("L")}`;

const Arc = ({ d, className }: { d: string; className: string; key?: string | number }) => (
  <g className={className}>
    <path className={styles.arcDeep} d={d} /><path className={styles.arcMid} d={d} /><path className={styles.arcLight} d={d} />
  </g>
);

/** Arc hugging the surface of the ball. */
const around = (radius: number, from: number, sweep: number, seed: number) => line(Array.from({ length: 7 }, (_, index) => {
  const angle = ((from + (sweep * index) / 6) * Math.PI) / 180;
  const far = radius * (0.82 + noise(seed + index * 3) * 0.42);
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far };
}));

/** Crackling ball: steady heart, arcs that change at every drawing. */
const lightning = (): ReactNode => (
  <g className={styles.travel} style={{ "--start": 0.4 } as BoltStyle}>
    <g className={styles.grow}>
      <circle r={30} fill="url(#bolt-halo)" />
      <circle r={12} fill="url(#bolt-ball)" />
      {FRAMES.map((frame) => (
        <g key={frame} className={styles.frame} style={{ "--frame": frame } as BoltStyle}>
          {[0, 1, 2].map((arm) => <Arc key={arm} className={styles.small} d={around(12, frame * 53 + arm * 120, 95, frame * 17 + arm * 5)} />)}
          <Arc className={styles.small} d={line(zigzag(11, 4, 2, frame * 5 + 2))} />
          {/* Short discharges trail behind. */}
          {[158, 204].map((angle, index) => (
            <g key={angle} transform={`rotate(${angle + frame * 9 - 9}) translate(11 0)`}>
              <Arc className={styles.small} d={line(zigzag(15 + noise(frame + index * 3) * 11, 4, 2, frame * 9 + index * 4 + 1))} />
            </g>
          ))}
        </g>
      ))}
    </g>
  </g>
);

/** The ball bursts and throws a few sparks outwards, mostly up and back: nothing stays on the body. */
const SPARKS = [[-168, 20], [-128, 26], [-84, 22], [-38, 25], [14, 17], [146, 16]];
const lightningHit = (): ReactNode => <>
  <circle className={styles.halo} r={40} fill="url(#bolt-halo)" />
  <circle className={styles.core} r={16} fill="url(#bolt-ball)" />
  {SPARKS.map(([angle, length], index) => (
    <g key={angle} transform={`rotate(${angle})`}>
      <g className={styles.spark} style={{ "--order": index % 3 } as BoltStyle}>
        <Arc className={styles.small} d={line(zigzag(length, 4.5, 2, index * 4 + 1))} />
      </g>
    </g>
  ))}
</>;

/** Ribbon along x from 0 back to -length, swaying, thickest near its head. */
function ribbon(length: number, width: number, sway: number, phase: number): string {
  const steps = 24;
  const side = (sign: number) => Array.from({ length: steps + 1 }, (_, index) => {
    const share = index / steps;
    const thick = width * Math.sin(Math.PI * Math.min(1, 0.06 + (1 - share) * 0.62)) * (1 - share * 0.35);
    return `${n(-share * length)} ${n(Math.sin(share * 9 + phase) * sway * (0.25 + share) + sign * thick)}`;
  });
  return `M${[...side(-1), ...side(1).reverse()].join("L")}Z`;
}
const WATER_LENGTH = 220;
/** One connected stream: its head reaches the target at the impact, the rest keeps pouring in. */
const water = (distance: number): ReactNode => <>
  <clipPath id="bolt-lane"><rect x="-4" y="-70" width={n(distance + 4)} height="140" /></clipPath>
  <g clipPath="url(#bolt-lane)">
    <g className={styles.pour} style={{
      "--start": 0.42, "--past": ((distance + WATER_LENGTH) / distance).toFixed(3), "--end": `${n(distance + WATER_LENGTH)}px`,
    } as BoltStyle}>
      {FRAMES.map((frame) => {
        const phase = frame * 2.1;
        return (
          <g key={frame} className={styles.frame} style={{ "--frame": frame, "--loops": 8 } as BoltStyle}>
            <path fill="url(#bolt-water)" opacity="0.75" d={ribbon(WATER_LENGTH, 4.2, 2.6, phase)} />
            <path fill="#1b64ad" opacity="0.5" d={ribbon(WATER_LENGTH * 0.9, 1.8, 3.6, phase + 2.6)} />
            <path fill="#8fdcff" opacity="0.85" d={ribbon(WATER_LENGTH * 0.8, 1.2, 3.2, phase + 0.5)} />
            <path fill="#f4fdff" d={ribbon(WATER_LENGTH * 0.6, 0.6, 2.4, phase + 1.3)} />
            <path fill="#e2f7ff" d="M12 0C8 -2.6 1 -4.3 -9 -4.2C-3 -2.8 -1 -1.5 -2 0C-1 1.5 -3 2.8 -9 4.2C1 4.3 8 2.6 12 0Z" />
            {[0, 1, 2, 3, 4].map((index) => (
              <circle key={index} cx={n(-16 - index * 34 - noise(index + frame) * 12)} fill="#bdeaff"
                cy={n((index % 2 ? 1 : -1) * (6 + noise(index * 3 + frame) * 4))} r={n(0.7 + noise(index * 5) * 0.8)} />
            ))}
          </g>
        );
      })}
    </g>
  </g>
</>;

/** Thrown piece: opens quickly, then falls. */
const thrown = (x: number, y: number, fall: number, spin: number): BoltStyle => ({
  "--x": `${n(x)}px`, "--y": `${n(y)}px`, "--fall": `${n(fall)}px`, "--spin": `${spin}deg`,
});
/** The stream breaks on the body: torn sheets thrown back and up, foam, then drops. */
const waterHit = (): ReactNode => <>
  <g className={styles.frost}><circle r={17} fill="url(#bolt-frost)" filter="url(#bolt-ragged)" /></g>
  <g filter="url(#bolt-ragged)">
    {[[-158, 34, 4, -9], [-134, 40, 4.5, -8], [-106, 33, 4, 6], [-70, 27, 3.4, 8], [-30, 22, 3, 6], [170, 24, 3, -6]].map(([angle, height, width, lean], index) => (
      <g key={angle} transform={`rotate(${angle + 90})`}>
        <path className={styles.splash} style={{ "--order": index % 3 } as BoltStyle} fill="url(#bolt-drop)" d={tongue(width, height, lean)} />
      </g>
    ))}
  </g>
  {Array.from({ length: 12 }, (_, index) => {
    const angle = Math.PI * (0.98 + (index / 11) * 0.9);
    const far = 26 + noise(index * 3) * 26;
    return (
      <g key={index} className={styles.blade} style={thrown(Math.cos(angle) * far, Math.sin(angle) * far * 0.5, 42 + noise(index * 5) * 18, 0)}>
        <ellipse rx={n(0.7 + noise(index * 7) * 0.8)} ry={n(1.3 + noise(index * 7) * 1.5)} fill={index % 3 ? "#9fdcfa" : "#eefbff"} />
      </g>
    );
  })}
</>;

/** Rough rock standing on its base: facets lit from the left, dark outline, a few cracks. */
const Rock = ({ height, width, lean }: { height: number; width: number; lean: number }) => {
  const shape = (...points: [number, number][]) => `M${points.map(([x, y]) => `${n(x * width + lean * y)} ${n(-y * height)}`).join("L")}`;
  return <>
    <path fill="#2a1f16" stroke="#1a120b" strokeWidth="1.6" strokeLinejoin="round"
      d={`${shape([0.1, 1], [0.34, 0.8], [0.3, 0.66], [0.62, 0.5], [0.58, 0.34], [0.92, 0.18], [1.1, -0.1], [-1.1, -0.1], [-0.8, 0.16], [-0.86, 0.3], [-0.5, 0.46], [-0.54, 0.6], [-0.2, 0.78])}Z`} />
    <path fill="url(#bolt-rock-lit)" d={`${shape([0.1, 1], [-0.2, 0.78], [-0.54, 0.6], [-0.3, 0.56], [-0.02, 0.7])}Z`} />
    <path fill="url(#bolt-rock-mid)" d={`${shape([0.1, 1], [-0.02, 0.7], [0.06, 0.52], [0.3, 0.66], [0.34, 0.8])}Z`} />
    <path fill="url(#bolt-rock-lit)" d={`${shape([-0.54, 0.6], [-0.5, 0.46], [-0.86, 0.3], [-0.44, 0.26], [-0.12, 0.4], [-0.3, 0.56])}Z`} />
    <path fill="url(#bolt-rock-mid)" d={`${shape([-0.3, 0.56], [-0.12, 0.4], [0.12, 0.28], [0.06, 0.52], [-0.02, 0.7])}Z`} />
    <path fill="url(#bolt-rock-shade)" d={`${shape([0.06, 0.52], [0.12, 0.28], [0.58, 0.34], [0.62, 0.5], [0.3, 0.66])}Z`} />
    <path fill="url(#bolt-rock-lit)" d={`${shape([-0.86, 0.3], [-0.8, 0.16], [-1.1, -0.1], [-0.5, -0.1], [-0.44, 0.26])}Z`} />
    <path fill="url(#bolt-rock-mid)" d={`${shape([-0.44, 0.26], [-0.5, -0.1], [0.2, -0.1], [0.12, 0.28], [-0.12, 0.4])}Z`} />
    <path fill="url(#bolt-rock-shade)" d={`${shape([0.12, 0.28], [0.2, -0.1], [1.1, -0.1], [0.92, 0.18], [0.58, 0.34])}Z`} />
    <path fill="none" stroke="#f3e2c2" strokeWidth="0.8" strokeLinejoin="round" opacity="0.8"
      d={`${shape([0.1, 1], [-0.2, 0.78], [-0.54, 0.6])}${shape([-0.5, 0.46], [-0.86, 0.3])}`} />
  </>;
};
/** Drawn at the feet: the ground cracks, one spike thrusts up, then sinks in rubble. */
const stoneHit = (): ReactNode => <>
  <g transform="scale(1 0.32)">
    <path className={styles.crack} pathLength={1} d="M0 0L-12 5L-19 -3L-34 6M0 0L9 -9L22 -6L35 -15M0 0L8 10L20 12L30 22M-12 5L-18 16" />
  </g>
  <ellipse className={styles.dust} cy="-3" rx="40" ry="12" fill="url(#bolt-dust)" />
  <clipPath id="bolt-ground"><path d="M-60 -120H60V0L24 1L17 4L8 2L-2 5L-11 2L-19 4L-26 1L-60 0Z" /></clipPath>
  <g clipPath="url(#bolt-ground)">
    {[[-17, 24, 8, -6, 1], [17, 30, 9, 6, 2], [0, 66, 15, 4, 0]].map(([x, height, width, lean, order]) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <g className={styles.thrust} style={{ "--order": order, "--deep-y": `${height + 8}px` } as BoltStyle}><g filter="url(#bolt-rough)"><Rock height={height} width={width} lean={lean} /></g></g>
      </g>
    ))}
  </g>
  {/* Broken ground around the base. */}
  <g className={styles.thrust} style={{ "--order": 0, "--deep-y": "3px" } as BoltStyle}>
    <g filter="url(#bolt-rough)">
      {[[-27, 2, 4.5], [-19, 4, 3.6], [-9, 5, 4.8], [2, 6, 3.8], [12, 5, 4.6], [22, 4, 3.6], [29, 2, 4]].map(([x, y, size], index) => (
        <path key={x} fill={index % 2 ? "url(#bolt-rock-shade)" : "url(#bolt-rock-mid)"} stroke="#1a120b" strokeWidth="0.25"
          transform={`translate(${x} ${y - 2}) scale(${size} ${n(size * 0.75)}) rotate(${index * 50})`} d="M-1 0.4L-0.7 -0.7L0.3 -1L1 -0.2L0.6 0.8L-0.3 1Z" />
      ))}
    </g>
  </g>
  {[[-27, -20, 3.4], [-17, -42, 2.2], [20, -36, 2.8], [31, -14, 2.1], [8, -52, 1.8]].map(([x, y, size], index) => (
    <g key={x} transform={`translate(${n(x * 0.35)} ${n(y * 0.7)})`}><g className={styles.rubble} style={thrown(x * 0.65, y * 0.3, -y, index % 2 ? 160 : -140)}>
      <path fill="url(#bolt-rock-mid)" stroke="#1a120b" strokeWidth="0.5" transform={`scale(${size})`} vectorEffect="non-scaling-stroke"
        d="M-1 0.5L-0.6 -0.8L0.5 -1L1 0.2L0.2 1Z" />
    </g></g>
  ))}
</>;

/** Crescent of air along a circle: a long thin tail, thickest near its leading point. */
function crescent(radius: number, thickness: number, from: number, span: number): string {
  const steps = 18;
  const edge = (inset: number) => Array.from({ length: steps + 1 }, (_, index) => {
    const share = index / steps;
    const angle = ((from + span * share) * Math.PI) / 180;
    const r = radius - inset * Math.sin(Math.PI * share ** 2);
    return `${n(Math.cos(angle) * r)} ${n(Math.sin(angle) * r)}`;
  });
  return `M${[...edge(0), ...edge(thickness).reverse()].join("L")}Z`;
}
/** Wind blade: a flat ring of whirling air, hollow and uneven so it never reads as a thrown weapon. */
const AIR_RING = [
  { d: crescent(35, 3, 170, 120), fill: "#8fd0bb", opacity: 0.55 }, { d: crescent(31, 15, 0, 200), fill: "#a9dfcb", opacity: 0.5 },
  { d: crescent(31, 8.5, 25, 175), fill: "#f6fffb", opacity: 0.95 }, { d: crescent(25, 5.5, 215, 115), fill: "#d3f5e8", opacity: 0.8 },
  { d: crescent(15, 3.5, 100, 150), fill: "#bfe9d8", opacity: 0.5 },
];
const wind = (distance: number): ReactNode => (
  <g className={styles.through} style={{ "--start": 0.5, "--past": `${n(distance + 46)}px` } as BoltStyle}>
    <g className={styles.wake}>
      {[[-13, 70], [-5, 120], [4, 92], [12, 58]].map(([y, length], index) => (
        <path key={y} fill="#d3f5e8" opacity={n(0.5 + noise(index) * 0.35)}
          d={`M-20 ${y}Q${n(-20 - length * 0.4)} ${n(y - 5)} ${n(-20 - length)} ${n(y + 1)}Q${n(-20 - length * 0.4)} ${n(y - 1.4)} -20 ${n(y + 3.2)}Z`} />
      ))}
    </g>
    <g className={styles.grow}>
      <g transform="rotate(-10) scale(1.35 0.5)">
        <g className={styles.spin}>{AIR_RING.map(({ d, fill, opacity }) => <path key={d} d={d} fill={fill} opacity={opacity} />)}</g>
      </g>
    </g>
  </g>
);
/** One clean cut as the ring goes through. */
const windHit = (): ReactNode => <path className={styles.slit} fill="#ffffff" d="M-34 5Q0 -3 36 -7Q2 2 -34 5Z" />;

/** Closed smooth outline through points. */
const smooth = (points: Point[]) => {
  const middle = (index: number) => {
    const [p, q] = [points[index % points.length], points[(index + 1) % points.length]];
    return `${n((p.x + q.x) / 2)} ${n((p.y + q.y) / 2)}`;
  };
  return `M${middle(0)}${points.map((_, index) => {
    const p = points[(index + 1) % points.length];
    return `Q${n(p.x)} ${n(p.y)} ${middle(index + 1)}`;
  }).join("")}Z`;
};
const FLAME_PAINTS = ["#a3230c", "#ee5f17", "#ffae36", "#fff1b5"];

/** One flame around the line `middle`, opening to `half`, with a licked end. */
function longFlame(length: number, half: number, phase: number, middle: (x: number) => number): string {
  const steps = 13;
  const edge = (sign: number) => Array.from({ length: steps }, (_, index): Point => {
    const share = index / steps;
    const wave = Math.sin(share * 17 - phase * 2.1 + sign) * (0.8 + half * 0.26 * share);
    const x = share * length * 0.9;
    return { x, y: middle(x) + sign * (1.6 + half * share ** 1.1 + wave) };
  });
  const licks = [-0.95, -0.55, -0.3, 0.05, 0.32, 0.6, 0.95].map((lane, index): Point => ({
    x: length * (index % 2 ? 0.8 : 0.97 + noise(phase * 7 + index) * 0.16), y: middle(length) + lane * half,
  }));
  return smooth([...edge(-1), ...licks, ...edge(1).reverse()]);
}
/** Fire gathers in front of the caster, then one jet falls towards the feet of the targets and leaves the faces visible. */
const flameJet = (distance: number): ReactNode => {
  const reach = distance * 0.98;
  const middle = (x: number) => 40 * (x / reach) ** 2;
  return <>
    <g className={styles.jet}>
      {FRAMES.map((frame) => (
        <g key={frame} className={styles.frame} style={{ "--frame": frame, "--loops": 7 } as BoltStyle}>
          {[[1, 1], [0.91, 0.72], [0.74, 0.46], [0.5, 0.22]].map(([long, wide], layer) => (
            <path key={long} fill={FLAME_PAINTS[layer]} opacity={layer === 0 ? 0.72 : 0.9}
              d={longFlame(reach * long, 12 * wide, frame * 1.4 + layer * 0.5, middle)} />
          ))}
        </g>
      ))}
    </g>
    <g className={styles.gather}>
      {FRAMES.map((frame) => (
        <g key={frame} className={styles.frame} style={{ "--frame": frame, "--loops": 6 } as BoltStyle}><g filter="url(#bolt-ragged)">
          {[0, 1, 2, 3, 4, 5, 6].map((index) => (
            <path key={index} transform={`rotate(${index * 51 + frame * 17})`} fill={FLAME_PAINTS[1 + (index % 2)]} d={tongue(6.5, 9 + noise(index + frame * 5) * 6, 6)} />
          ))}
          <circle r="9" fill="url(#bolt-heart)" />
        </g></g>
      ))}
    </g>
  </>;
};
/** Uneven flames standing at the feet of each target: no glowing ball on the body. */
const FLAMES = [[-31, 20, 8, -4], [29, 24, 8.5, 5], [-19, 40, 10.5, 6], [17, 33, 10, -6], [-3, 56, 12, 7], [7, 27, 9, -4]];
const flameHit = (): ReactNode => (
  <g>
    {FLAMES.map(([x, height, width, lean], index) => (
      <g key={x} transform={`translate(${x} 0)`}>
        {/* The filter stays inside the animated group: around it, hidden flames leave dark specks. */}
        <g className={styles.blaze} style={{ "--order": index } as BoltStyle}><g filter="url(#bolt-ragged)">
          {[1, 0.72, 0.46, 0.22].map((size, layer) => (
            <path key={size} fill={FLAME_PAINTS[layer]} opacity={layer === 0 ? 0.7 : 0.9} d={tongue(width * (0.35 + size * 0.65), height * size, lean * size)} />
          ))}
        </g></g>
      </g>
    ))}
  </g>
);

/** Filled bolt: sharp, uneven, thinner towards its end. */
function blade(points: Point[], width: number, end: number): string {
  const side = (sign: number) => points.map((point, index) => {
    const [p, q] = [points[Math.max(0, index - 1)], points[Math.min(points.length - 1, index + 1)]];
    const long = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const share = index / (points.length - 1);
    const half = sign * width * (1 - share * (1 - end)) * (0.55 + noise(index * 3) * 0.7);
    return `${n(point.x - ((q.y - p.y) / long) * half)} ${n(point.y + ((q.x - p.x) / long) * half)}`;
  });
  return `M${[...side(1), ...side(-1).reverse()].join("L")}Z`;
}
const Blade = ({ points, size, end }: { points: Point[]; size: number; end: number; key?: number }) => <>
  <path fill="#6b4be0" opacity="0.5" d={blade(points, 4.6 * size, end)} /><path fill="#b9a6ff" d={blade(points, 2.3 * size, end)} />
  <path fill="#ffffff" d={blade(points, 1.15 * size, end)} />
</>;
/** Bolt with forks. */
const Forked = ({ distance, seed }: { distance: number; seed: number }) => {
  const points = zigzag(distance, 9, Math.max(5, Math.round(distance / 34)), seed);
  return <>
    {[0.22, 0.41, 0.6, 0.8].map((share, index) => {
      const from = points[Math.round(share * (points.length - 1))];
      return (
        <g key={share} transform={`translate(${n(from.x)} ${n(from.y)}) rotate(${(index + seed) % 2 ? 34 : -32})`}>
          <Blade points={zigzag(26 + noise(seed + index) * 26, 5, 2, seed + index * 5)} size={0.55} end={0} />
        </g>
      );
    })}
    <Blade points={points} size={1} end={0.7} />
  </>;
};
/** Violet star where the current bursts. */
const Spark = ({ size }: { size: number }) => (
  <g transform={`scale(${size})`}>
    {[[1, "#6b4be0", 0.55], [0.72, "#b9a6ff", 1], [0.42, "#ffffff", 1]].map(([scale, color, opacity]) => (
      <path key={scale} fill={color as string} opacity={opacity} transform={`scale(${scale})`}
        d={`M${Array.from({ length: 18 }, (_, index) => {
          const angle = (index / 18) * Math.PI * 2;
          const far = index % 2 ? 6 : 15 + noise(index * 3) * 13;
          return `${n(Math.cos(angle) * far)} ${n(Math.sin(angle) * far)}`;
        }).join("L")}Z`} />
    ))}
  </g>
);

/** Torn pieces of lightning around (0, 0): uneven lengths, gaps and thickness. Each piece is [start, sweep] in degrees. */
const Torn = ({ rx, ry, pieces, turn, seed, size }: { rx: number; ry: number; pieces: number[][]; turn: number; seed: number; size: number }) => <>
  {pieces.map(([from, sweep], piece) => {
    const steps = Math.max(5, Math.round(sweep / 8));
    const points = Array.from({ length: steps + 1 }, (_, index): Point => {
      const key = seed + piece * 17 + index * 3;
      const angle = ((from + turn + (sweep * (index + (noise(key + 1) - 0.5) * 0.9)) / steps) * Math.PI) / 180;
      const far = 0.84 + noise(key) * 0.34;
      return { x: Math.cos(angle) * rx * far, y: Math.sin(angle) * ry * far };
    });
    return <g key={from}><Blade points={points} size={size * (0.75 + noise(seed + piece) * 0.5)} end={0.1} /></g>;
  })}
</>;
/** Current gathers in front of the caster; the forked bolt is redrawn at each of its three flashes. */
const arc = (distance: number): ReactNode => <>
  {[3, 14, 25].map((seed, flash) => (
    <g key={seed} className={styles.flash} style={{ "--order": flash } as BoltStyle}><Forked distance={distance} seed={seed} /></g>
  ))}
  <g className={styles.gather}>
    <circle r="7" fill="url(#bolt-ball)" />
    {FRAMES.map((frame) => (
      <g key={frame} className={styles.frame} style={{ "--frame": frame, "--loops": 6 } as BoltStyle}>
        <Torn rx={11} ry={11} pieces={[[0, 100], [140, 80], [250, 70]]} turn={frame * 50} seed={frame * 5} size={0.4} />
        <g transform={`rotate(${frame * 25})`}><Spark size={0.4} /></g>
      </g>
    ))}
  </g>
</>;
const arcHit = (): ReactNode => <g className={styles.core}><Spark size={1.15} /></g>;

/** Sharp sliver along x, thickest at the share `middle` of its length. */
const lens = (from: number, to: number, half: number, middle = 0.5) => {
  const x = n(from + (to - from) * middle);
  return `M${n(from)} 0Q${x} ${(-half).toFixed(2)} ${n(to)} 0Q${x} ${half.toFixed(2)} ${n(from)} 0Z`;
};
const AIR = { deep: "#8fd0cb", wake: "#d6f3ee", pale: "#cdeee8", light: "#ffffff", ring: "#f4fffc" };
/** One colour per special shot, to tell them apart at a glance; the basic one stays neutral. */
const GOLD: typeof AIR = { deep: "#d99a2b", wake: "#ffd978", pale: "#ffe49a", light: "#fffbe8", ring: "#fff0c2" };
const CRIMSON: typeof AIR = { deep: "#c4203a", wake: "#ff7a7f", pale: "#ff9a98", light: "#fff0ec", ring: "#ffc9c4" };
/** The colours of the shadow that the crippling shot knocks out (ShadowDrop). */
const SHADE: typeof AIR = { deep: "#7a4fd0", wake: "#b08af2", pale: "#b796f5", light: "#f1e9ff", ring: "#d9c6ff" };
/** Pieces of air thrown along x, inside a cone of the given half angle. */
const AirShards = ({ count, cone, reach, length, air }: { count: number; cone: number; reach: number; length: number; air: typeof AIR }) => <>
  {Array.from({ length: count }, (_, index) => {
    const long = length * (0.7 + noise(index * 5) * 0.6);
    return (
      <g key={index} transform={`rotate(${n((((index + 0.5) / count) * 2 - 1) * cone + (noise(index * 7) - 0.5) * 14)})`}>
        <path className={styles.airShard} style={{ "--reach": `${n(reach * (0.55 + noise(index * 3) * 0.6))}px` } as BoltStyle}
          fill={[air.light, air.pale, air.deep][index % 3]} d={`M5 0L${n(5 + long * 0.35)} -1.5L${n(5 + long)} 0L${n(5 + long * 0.3)} 1.1Z`} />
      </g>
    );
  })}
</>;
/** Strength sets the length of the thread, the size and the moment of the release. */
const SHOTS = {
  shot: { start: 0.74, size: 0.9, thread: 34, air: AIR },
  "shot-precise": { start: 0.9, size: 1, thread: 52, air: GOLD },
  "shot-piercing": { start: 0.81, size: 1.3, thread: 44, air: CRIMSON },
  // The basic shot, in other colours.
  "shot-crippling": { start: 0.74, size: 0.9, thread: 34, air: SHADE },
} as const;
/**
 * A shot is air under tension, whatever the weapon: a thread of light is pulled
 * back, snaps and kicks the air behind it, then one straight streak cuts the
 * target. A piercing one comes out behind it; a dodged one flies past. The
 * precise one is exact instead of quick: a held aim, one line, one bright point.
 */
const shot = (kind: keyof typeof SHOTS) => (distance: number, missed: boolean): ReactNode => {
  const { start, size, thread, air } = SHOTS[kind];
  const piercing = kind === "shot-piercing";
  const precise = kind === "shot-precise";
  const end = distance + (missed ? 150 : 0);
  return (
    <g style={{ "--start": start, "--end": `${n(end)}px`, "--past": (end / distance).toFixed(3) } as BoltStyle}>
      <clipPath id="bolt-shot-lane"><rect x="-6" y="-40" width={n(end + 26)} height="80" /></clipPath>
      {precise ? (
        <g className={styles.sightline}>
          <path fill={air.deep} opacity="0.5" d={lens(-4, end + 5, 2.6, 0.8)} /><path fill={air.light} d={lens(-2, end + 3, 1.2, 0.85)} />
        </g>
      ) : <g clipPath="url(#bolt-shot-lane)">
        <g className={styles.streak}><g transform={`scale(${size})`}>
          <path fill={air.deep} opacity="0.45" d={lens(-96, 16, 4.6, 0.8)} />
          <path fill={air.wake} opacity="0.9" d={lens(-74, 15, 2.5, 0.82)} />
          <path fill={air.light} d={lens(-42, 14, 1.3, 0.85)} />
          <path fill="none" stroke={air.pale} strokeWidth="0.7" opacity="0.7" d="M-30 -7Q-54 -10 -84 -6M-38 7Q-62 10 -78 8" />
        </g></g>
      </g>}
      <g transform={`scale(${size})`}>
        <g className={precise ? styles.threadHeld : styles.thread}>
          <path fill={air.deep} opacity="0.55" d={lens(-thread, 5, 1.9, 0.9)} /><path fill={air.light} d={lens(-thread * 0.92, 4, 0.8, 0.9)} />
        </g>
        <g className={precise ? styles.aimGlint : styles.tension}><g transform={precise ? "scale(2)" : undefined}>
          <path fill={air.light} d={lens(-5, 6, 1.5)} /><path fill={air.light} transform="rotate(90)" d={lens(-7, 7, 0.9)} />
        </g></g>
        <g className={styles.snap}>
          <path fill={air.deep} opacity="0.6" d={lens(-11, 20, 4.6, 0.35)} /><path fill={air.light} d={lens(-8, 17, 2.5, 0.35)} />
        </g>
        <g className={styles.kick} transform="scale(-1 1)"><AirShards air={air} count={piercing ? 6 : 4} cone={44} reach={12} length={piercing ? 17 : 13} /></g>
      </g>
      {!missed && precise && (
        <g transform={`translate(${n(distance)} 0)`}><g className={styles.star}>
          {[[0, 34, 3.4], [90, 25, 3], [45, 12, 2], [-45, 12, 2]].map(([angle, length, half]) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <path fill={air.deep} opacity="0.55" d={lens(-length, length, half * 1.9)} /><path fill={air.light} d={lens(-length * 0.86, length * 0.86, half)} />
            </g>
          ))}
        </g></g>
      )}
      {!missed && !precise && (
        <g transform={`translate(${n(distance)} 0) scale(${size})`}>
          <g className={styles.gash}>
            <path fill={air.deep} opacity="0.6" d={lens(piercing ? -62 : -58, piercing ? 94 : 44, 4.4)} />
            <path fill={air.light} d={lens(piercing ? -50 : -46, piercing ? 80 : 34, 2.2)} />
          </g>
          <ellipse className={styles.airRing} rx="4" ry="14" fill="none" stroke={air.ring} strokeWidth="1.2" />
          <g className={styles.recoil}>
            <g transform="scale(-1 1)"><AirShards air={air} count={piercing ? 7 : 5} cone={40} reach={22} length={15} /></g>
            {piercing && <AirShards air={air} count={7} cone={24} reach={46} length={22} />}
          </g>
        </g>
      )}
    </g>
  );
};

/** From the caster along x. */
export const TRAVEL: Record<ElementalEffect, (distance: number, missed: boolean) => ReactNode> = {
  bullet: bulletTravel, arcane: arcaneTravel, sound: soundTravel,
  shot: shot("shot"), "shot-precise": shot("shot-precise"), "shot-piercing": shot("shot-piercing"), "shot-crippling": shot("shot-crippling"),
  fire, ice, lightning, water, wind, arc, "flame-jet": flameJet, stone: () => null,
};
/** Around the body of each target, or at its feet (see AT_FEET). */
export const HIT: Record<ElementalEffect, () => ReactNode> = {
  fire: fireHit, ice: iceHit, lightning: lightningHit, water: waterHit, stone: stoneHit, wind: windHit,
  "flame-jet": flameHit, arc: arcHit,
  bullet: bulletHit, arcane: arcaneHit, sound: soundHit,
  // The cut follows the line of the shot: see TRAVEL.
  shot: () => null, "shot-precise": () => null, "shot-piercing": () => null, "shot-crippling": () => null,
};
/** Hits that rise from the ground. */
export const AT_FEET: readonly ElementalEffect[] = ["stone", "flame-jet"];
