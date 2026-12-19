import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { DungeonCombatSceneView } from "../../domain/dungeonCombatScene";
import styles from "./EnigmaRunes.module.css";

type Vars = CSSProperties & Record<`--${string}`, string | number>;
type Phase = NonNullable<DungeonCombatSceneView["enigmaPhase"]>;
interface Place { width: number; height: number; x: number; crystal: number; ground: number; scale: number; heroX: number; heroHead: number }

const GLYPHS = ["M-6 10V-10L6 -4L-6 3", "M0 10V-10M-7 -3L0 -10L7 -3", "M0 -10L7 0L0 10L-7 0Z", "M-6 10V-10M6 10V-10M-6 -4L6 4"];
/** Moment each rune finds its place, in ms. */
const LOCKS = [160, 400, 640, 880];
/** Device width, in pixels, at which the drawing was made. */
const DEVICE_WIDTH = 160;

function Glyph({ index, className, style }: { index: number; className?: string; style?: Vars; key?: number }) {
  const d = GLYPHS[index % GLYPHS.length];
  return <g className={className} style={style}><path className={styles.glyphEdge} d={d} /><path className={styles.glyph} d={d} /></g>;
}

/** The answer of a failed device: a broken line from its crystal to the mind of the chosen hero. */
function Backlash({ place }: { place: Place }) {
  const dx = place.heroX - place.x;
  const dy = place.heroHead - place.crystal;
  const line = "M" + [[0, 0], [0.18, -13], [0.36, 11], [0.55, -13], [0.74, 11], [1, 0]]
    .map(([along, side]) => `${place.x + dx * along} ${place.crystal + dy * along + side * place.scale}`).join("L");
  return <>
    <path className={styles.boltEdge} d={line} pathLength={100} />
    <path className={styles.bolt} d={line} pathLength={100} />
    <g transform={`translate(${place.heroX} ${place.heroHead}) scale(${place.scale})`}>
      {[120, 250, 380].map((delay) => (
        <circle key={delay} className={styles.mind} r="34" pathLength={100} style={{ "--start": delay } as Vars} />
      ))}
    </g>
  </>;
}

/**
 * The riddle device at work (CDI-129): four runes spin above it, then lock one
 * by one. Solved, they light the crystal and its mana reaches the whole group.
 * Failed, they turn violet and the device strikes the chosen hero alone.
 */
export function EnigmaRunes({ phase }: { phase: Phase }) {
  const anchor = useRef<SVGSVGElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  useLayoutEffect(() => {
    const stage = anchor.current?.parentElement;
    if (!stage) return;
    const update = () => {
      const device = stage.querySelector<HTMLElement>("[data-testid='dungeon-non-combat-accessory']");
      const hero = stage.querySelector<HTMLElement>("[data-actor-id][data-active='true']")?.getBoundingClientRect();
      if (!device || !hero) return;
      const frame = stage.getBoundingClientRect();
      // Layout sizes: the arrival animation of the device does not count. Its feet stand on offsetTop.
      const size = device.offsetWidth;
      const feet = device.offsetTop;
      setPlace({
        width: frame.width, height: frame.height, scale: size / DEVICE_WIDTH,
        x: device.offsetLeft, ground: feet - size * 0.17, crystal: feet - size * 0.471,
        heroX: hero.left + hero.width / 2 - frame.left, heroHead: hero.top + hero.height * 0.16 - frame.top,
      });
    };
    update();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(stage);
    return () => observer?.disconnect();
  }, [phase]);

  const box = `0 0 ${place?.width ?? 1} ${place?.height ?? 1}`;
  return <>
    <svg ref={anchor} aria-hidden="true" className={`${styles.layer} ${styles.back}`} viewBox={box}>
      {place && phase === "release" && (
        <g transform={`translate(${place.x} ${place.ground}) scale(${place.scale})`}>
          {[0, 160].map((delay) => (
            <ellipse key={delay} className={styles.wave} rx="430" ry="96" style={{ "--start": delay } as Vars} />
          ))}
        </g>
      )}
    </svg>
    <svg aria-hidden="true" className={styles.layer} data-phase={phase} data-testid="dungeon-enigma-runes" viewBox={box}>
      {place && (phase === "backlash" ? <Backlash place={place} /> : phase !== "release" && (
        <g transform={`translate(${place.x} ${place.crystal}) scale(${place.scale})`}>
          {LOCKS.map((lock, index) => (
            <g key={lock} transform={`translate(${(index - 1.5) * 38} -72) scale(1.3)`}>
              <g className={styles.rune} style={{ "--home": `${(1.5 - index) * 29}px` } as Vars}>
                {phase === "attempt" && [1, 2, 3].map((shift) => (
                  <Glyph key={shift} index={index + shift} className={styles.search} style={{ "--start": lock, "--shift": shift } as Vars} />
                ))}
                <Glyph index={index} className={styles.lock} style={{ "--start": lock } as Vars} />
              </g>
            </g>
          ))}
          {phase !== "attempt" && <path className={styles.crystal} d="M0 -12L9 -3L0 12L-9 -3Z" />}
        </g>
      ))}
    </svg>
  </>;
}
