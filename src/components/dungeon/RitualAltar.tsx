import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { DungeonCombatSceneView } from "../../domain/dungeonCombatScene";
import { cutOut, PROP_IMAGE, withHoles, type Point } from "./propParts";
import styles from "./RitualAltar.module.css";

type Vars = CSSProperties & Record<`--${string}`, string | number>;
type Phase = NonNullable<DungeonCombatSceneView["ritualPhase"]>;
interface Hero { id: string; x: number; feet: number; height: number; active: boolean }
interface Place { width: number; height: number; x: number; feet: number; size: number; heroes: Hero[] }

const FLAME: readonly Point[] = [[330, 24], [482, 24], [482, 178], [470, 202], [448, 219], [434, 221], [372, 220], [354, 219], [334, 204], [322, 184], [322, 110]];
/** Heart of the bowl in the image, where the flame stands. */
const BOWL = { x: 401, y: 205 };

/** The flame of the altar lives apart from its stones. */
export const RITUAL_PARTS = [
  { id: "base", className: "", clip: withHoles(FLAME) },
  { id: "flame", className: styles.flame, clip: cutOut(FLAME) },
] as const;

const GLYPHS = ["M-6 9V-9L6 -3L-6 3", "M0 9V-9M-7 -2L0 -9L7 -2", "M0 -9L7 0L0 9L-7 0Z", "M-6 9V-9M6 9V-9M-6 -3L6 3", "M-6 -9L6 9M6 -9L-6 9M0 -9V9", "M-6 9L0 -9L6 9M-3 2H3"];

/** Circle drawn on the ground, seen at an angle: the altar in its middle, everybody on its line. */
function Circle({ place }: { place: Place }) {
  const reach = Math.max(...place.heroes.map((hero) => Math.abs(hero.x - place.x)));
  const radius = reach * 1.06;
  const y = place.heroes.reduce((sum, hero) => sum + hero.feet, 0) / place.heroes.length + place.height * 0.012;
  const count = 14;
  return <>
    <g transform={`translate(${place.x} ${y}) scale(1 .2)`}>
      <g className={styles.circle}>
        <circle className={styles.line} r={radius} pathLength={100} transform="rotate(90)" />
        <circle className={styles.thin} r={radius * 0.95} pathLength={100} transform="rotate(-90)" />
        <circle className={styles.line} r={radius * 0.74} pathLength={100} transform="rotate(-90)" />
        {Array.from({ length: count }, (_, index) => (
          <g key={index} transform={`rotate(${(index * 360) / count + 13}) translate(0 ${radius * 0.845}) scale(${radius / 120})`}>
            <path className={styles.glyph} d={GLYPHS[index % GLYPHS.length]} style={{ "--start": 140 + index * 62, "--order": (index * 5) % count } as Vars} />
          </g>
        ))}
      </g>
    </g>
    {place.heroes.map((hero, index) => (
      <g key={hero.id} transform={`translate(${hero.x} ${hero.feet}) scale(1 .3)`} className={styles.circle}>
        <circle className={styles.seal} r={hero.height * 0.34} pathLength={100} style={{ "--start": 260 + index * 200 } as Vars} />
      </g>
    ))}
  </>;
}

/**
 * The altar at work (CDI-131). While the chosen hero feeds its flame, a circle
 * draws itself on the ground around it, with a ring under everybody. Held, it
 * turns blue and gives its mana to the group; broken, the flame falls and
 * drinks the mana of the chosen hero alone.
 */
export function RitualAltar({ phase, settled }: { phase: Phase; settled?: boolean }) {
  const anchor = useRef<SVGSVGElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  useLayoutEffect(() => {
    const stage = anchor.current?.parentElement;
    if (!stage) return;
    const update = () => {
      const frame = stage.getBoundingClientRect();
      const device = stage.querySelector<HTMLElement>("[data-testid='dungeon-non-combat-accessory']");
      if (!device) return;
      setPlace({
        // Layout sizes: the arrival animation of the altar does not count.
        width: frame.width, height: frame.height, x: device.offsetLeft, feet: device.offsetTop, size: device.offsetWidth,
        heroes: [...stage.querySelectorAll<HTMLElement>("[data-actor-id]")].map((element) => {
          const box = (element.querySelector("img") ?? element).getBoundingClientRect();
          return { id: element.dataset.actorId ?? "", x: box.left + box.width / 2 - frame.left, height: box.height,
            feet: box.bottom - box.height * 0.07 - frame.top, active: element.dataset.active === "true" };
        }),
      });
    };
    update();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(stage);
    return () => observer?.disconnect();
  }, []);

  const unit = (place?.size ?? 1) / PROP_IMAGE.width;
  const bowl = place && { x: place.x + (BOWL.x - 384) * unit, y: place.feet - (0.94 * 512 / 0.72 - 0.28 * 512 / 0.72 - BOWL.y) * unit };
  const chosen = place?.heroes.find((hero) => hero.active);
  return <>
    <svg ref={anchor} aria-hidden="true" className={styles.ground} data-phase={phase} data-testid="dungeon-ritual-effects"
      viewBox={`0 0 ${place?.width ?? 1} ${place?.height ?? 1}`}>
      {/* Inside of the bowl, seen when the flame is low. */}
      {bowl && <g transform={`translate(${bowl.x} ${bowl.y}) scale(${unit})`}><ellipse className={styles.bowl} cy="-6" rx="82" ry="34" /></g>}
      {place && !settled && <Circle place={place} />}
    </svg>
    {place && bowl && !settled && <svg aria-hidden="true" className={styles.front} data-phase={phase} viewBox={`0 0 ${place.width} ${place.height}`}>
      {phase === "release" && place.heroes.map((hero, index) => (
        <g key={hero.id} data-ritual-gift={hero.id} transform={`translate(${hero.x} ${hero.feet}) scale(${hero.height / 150})`}>
          {[[-40, 60, 0], [-22, 92, 90], [0, 70, 180], [21, 96, 40], [39, 64, 130]].map(([x, length, delay]) => (
            <path key={x} className={styles.rise} d={`M${x} 0L${x - 2} ${-length * 0.4}L${x} ${-length}L${x + 2} ${-length * 0.4}Z`} style={{ "--start": delay + index * 20 } as Vars} />
          ))}
        </g>
      ))}
      {phase === "drain" && chosen && [-1, 0, 1].map((lane, index) => {
        const from = { x: chosen.x + chosen.height * 0.06, y: chosen.feet - chosen.height * (0.52 - lane * 0.11) };
        const [dx, dy] = [bowl.x - from.x, bowl.y - 6 * unit - from.y];
        const wave = chosen.height * (0.22 - lane * 0.1);
        const thread = `M${from.x} ${from.y}C${from.x + dx * 0.35} ${from.y - wave} ${from.x + dx * 0.6} ${from.y + dy + wave * 0.5} ${bowl.x} ${bowl.y - 6 * unit}`;
        return <g key={lane} data-ritual-drain={chosen.id} className={styles.thread} style={{ "--start": index * 70 } as Vars}>
          <path className={styles.threadEdge} pathLength={100} d={thread} /><path className={styles.threadCore} pathLength={100} d={thread} />
        </g>;
      })}
    </svg>}
  </>;
}
