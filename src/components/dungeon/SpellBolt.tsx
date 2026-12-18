import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { ElementalEffect } from "../../domain/spellEffect";
import { measureVisibleBody, type BodyBox } from "./visibleBody";
import styles from "./SpellBolt.module.css";

type BoltStyle = CSSProperties & Record<`--${string}`, string | number>;
interface Point { x: number; y: number }
/** Stage pixels; `unit` scales the drawings with the size of the actors. */
interface Flight { width: number; height: number; source: Point; target: Point; unit: number }

const n = (value: number) => value.toFixed(1);
/** Deterministic variety, no randomness. */
const noise = (seed: number) => Math.abs(Math.sin(seed * 78.2 + 12.9));
const FRAMES = [0, 1, 2];

/** Shared paints. Each bolt draws once, so fixed ids are enough. */
const Paints = () => (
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

const TRAVEL: Record<ElementalEffect, (distance: number) => ReactNode> = { fire, ice, lightning };
const HIT: Record<ElementalEffect, () => ReactNode> = { fire: fireHit, ice: iceHit, lightning: lightningHit };

/**
 * Elemental attack spells (CDI-122): one rhythm (gather in the hand, reach the
 * target at the impact, dissipate), one silhouette and one speed per element.
 */
export function SpellBolt({ effect }: { effect: ElementalEffect; key?: string }) {
  const anchor = useRef<SVGSVGElement>(null);
  const [flight, setFlight] = useState<Flight | null>(null);

  useLayoutEffect(() => {
    const stage = anchor.current?.parentElement;
    if (!stage) return;
    const visible = (actor: string) => {
      const image = stage.querySelector<HTMLImageElement>(`${actor} img`);
      const shell = image?.complete ? image.parentElement?.getBoundingClientRect() : null;
      if (!shell) return null;
      const frame = stage.getBoundingClientRect();
      const body: Pick<BodyBox, "left" | "top" | "width" | "height" | "tips"> = measureVisibleBody(image) ?? { left: 12, top: 4, width: 76, height: 94 };
      const team = image?.closest<HTMLElement>("[data-team]")?.dataset.team;
      const width = (body.width / 100) * shell.width;
      const height = (body.height / 100) * shell.height;
      const x = shell.left - frame.left + (body.left / 100) * shell.width + width / 2;
      const tip = body.tips?.[team === "heroes" ? "right" : "left"];
      const point = tip && {
        x: shell.left - frame.left + (tip.x / 100) * shell.width, y: shell.top - frame.top + (tip.y / 100) * shell.height,
      };
      return { point, x, y: shell.top - frame.top + (body.top / 100) * shell.height, width, height, shell };
    };
    // Both sprites mount with the action: wait the few frames until they are there.
    let request = 0;
    const measure = () => {
      const caster = visible("[data-actor-id][data-active='true']");
      const struck = visible("[data-actor-id][data-spell-cast]");
      if (!caster || !struck) {
        request = requestAnimationFrame(measure);
        return;
      }
      const side = Math.sign(struck.x - caster.x) || 1;
      setFlight({
        width: stage.offsetWidth, height: stage.offsetHeight, unit: caster.shell.height / 130,
        // From the raised staff or hand on the side of the target, at chest height when nothing is raised there.
        source: caster.point && caster.point.y < caster.y + caster.height * 0.4
          ? caster.point : { x: caster.x + side * caster.width * 0.42, y: caster.y + caster.height * 0.36 },
        target: { x: struck.x, y: struck.y + struck.height * 0.45 },
      });
    };
    measure();
    return () => cancelAnimationFrame(request);
  }, []);

  let drawing: ReactNode = null;
  if (flight) {
    const { source, target, unit } = flight;
    const [dx, dy] = [target.x - source.x, target.y - source.y];
    const distance = Math.hypot(dx, dy) / unit;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    drawing = <>
      <Paints />
      <g transform={`translate(${n(source.x)} ${n(source.y)}) rotate(${n(angle)}) scale(${unit.toFixed(3)})`}
        style={{ "--distance": `${n(distance)}px` } as BoltStyle}>{TRAVEL[effect](distance)}</g>
      {/* The hit stays upright: fire rises, blades fall. It only mirrors with the side of the caster. */}
      <g transform={`translate(${n(target.x)} ${n(target.y)}) scale(${(dx < 0 ? -unit : unit).toFixed(3)} ${unit.toFixed(3)})`}>
        {HIT[effect]()}
      </g>
    </>;
  }
  return (
    <svg ref={anchor} aria-hidden="true" className={styles.bolt} data-spell-layer={effect} data-testid="dungeon-combat-spell-bolt"
      preserveAspectRatio="none" viewBox={`0 0 ${flight?.width ?? 1} ${flight?.height ?? 1}`}>{drawing}</svg>
  );
}
