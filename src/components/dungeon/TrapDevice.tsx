import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ENCOUNTER_VISUAL_KEYS } from "../../assets/encounterVisuals";
import { useEncounterVisualAsset } from "../../hooks/useEncounterVisualAsset";
import styles from "./TrapDevice.module.css";

type Point = readonly [number, number];
interface Hero { id: string; x: number; feet: number; width: number }
interface Place { width: number; height: number; heroes: Hero[] }

/** The drawing of the trap, 768 × 512, sits at the bottom of a box of ratio 1.08. */
const IMAGE = { width: 768, height: 512, top: 1 - 1.08 / 1.5 };
const LEFT: readonly Point[] = [[133, 184], [150, 115], [188, 50], [245, 24], [278, 34], [302, 92], [266, 160], [240, 206], [237, 221], [205, 226], [170, 206], [160, 190], [158, 178]];
const RIGHT: readonly Point[] = [[470, 112], [490, 46], [518, 32], [578, 68], [618, 130], [642, 190], [642, 229], [612, 234], [608, 256], [562, 262], [544, 252], [548, 214], [508, 182], [506, 122]];
const percent = ([x, y]: Point) => `${((x / IMAGE.width) * 100).toFixed(2)}% ${((IMAGE.top + (y / IMAGE.height) * (1 - IMAGE.top)) * 100).toFixed(2)}%`;
const outline = (points: readonly Point[]) => points.map(percent).join(",");

/** The two jaws are cut out of the validated image, so that they can move without a new drawing. */
export const TRAP_PARTS = [
  { id: "left", className: styles.left, clip: `polygon(${outline(LEFT)})` },
  { id: "right", className: styles.right, clip: `polygon(${outline(RIGHT)})` },
  { id: "base", className: "", clip: `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${outline([...LEFT, LEFT[0]])},0 0,${outline([...RIGHT, RIGHT[0]])},0 0)` },
] as const;

/** Hinge of each jaw in the image, and its side of the bitten hero. */
const JAWS = [
  { id: "left", points: LEFT, hinge: [150, 199], side: -1 },
  { id: "right", points: RIGHT, hinge: [622, 242], side: 1 },
] as const;

/** The jaws of the trap itself, hinged at the feet, shut on the legs of everybody. */
function Bites({ place, image }: { place: Place; image: string }) {
  const id = useId();
  return <>
    <defs>{JAWS.map((jaw) => <clipPath key={jaw.id} id={`${id}${jaw.id}`}><polygon points={jaw.points.join(" ")} /></clipPath>)}</defs>
    {place.heroes.map((hero) => (
      <g key={hero.id} data-trap-bite={hero.id} transform={`translate(${hero.x} ${hero.feet}) scale(${hero.width / 150})`}>
        {JAWS.map(({ id: jaw, hinge: [x, y], side }) => (
          <g key={jaw} transform={`translate(${side * 64} 2)`}>
            <g className={styles.bite} style={{ "--side": side } as CSSProperties}>
              <image href={image} width={IMAGE.width} height={IMAGE.height} clipPath={`url(#${id}${jaw})`} transform={`scale(.42) translate(${-x} ${-y})`} />
            </g>
          </g>
        ))}
      </g>
    ))}
  </>;
}

/**
 * A sprung trap bites the whole group (CDI-115). It is drawn only when the
 * damage lands: nothing shows on the ground while the outcome is unknown.
 */
export function TrapBite() {
  const { url } = useEncounterVisualAsset(ENCOUNTER_VISUAL_KEYS.encounters.trap.prop);
  const anchor = useRef<SVGSVGElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  useLayoutEffect(() => {
    const stage = anchor.current?.parentElement;
    if (!stage) return;
    const update = () => {
      const frame = stage.getBoundingClientRect();
      setPlace({
        width: frame.width, height: frame.height,
        heroes: [...stage.querySelectorAll<HTMLElement>("[data-actor-id]")].map((element) => {
          const box = (element.querySelector("img") ?? element).getBoundingClientRect();
          return { id: element.dataset.actorId ?? "", x: box.left + box.width / 2 - frame.left, width: box.height * 0.62,
            feet: box.bottom - box.height * 0.07 - frame.top };
        }),
      });
    };
    update();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(stage);
    return () => observer?.disconnect();
  }, []);

  return (
    <svg ref={anchor} aria-hidden="true" className={styles.layer} data-testid="dungeon-trap-effects"
      viewBox={`0 0 ${place?.width ?? 1} ${place?.height ?? 1}`}>
      {place && url && <Bites place={place} image={url} />}
    </svg>
  );
}
