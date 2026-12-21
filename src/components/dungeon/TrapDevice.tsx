import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ENCOUNTER_VISUAL_KEYS } from "../../assets/encounterVisuals";
import { useEncounterVisualAsset } from "../../hooks/useEncounterVisualAsset";
import { cutOut, PROP_IMAGE as IMAGE, withHoles, type Point } from "./propParts";
import styles from "./TrapDevice.module.css";

interface Hero { id: string; x: number; feet: number; width: number }
interface Place { width: number; height: number; heroes: Hero[] }

const LEFT: readonly Point[] = [[133, 184], [150, 115], [188, 50], [245, 24], [278, 34], [302, 92], [266, 160], [240, 206], [237, 221], [205, 226], [170, 206], [160, 190], [158, 178]];
const RIGHT: readonly Point[] = [[470, 112], [490, 46], [518, 32], [578, 68], [618, 130], [642, 190], [642, 229], [612, 234], [608, 256], [562, 262], [544, 252], [548, 214], [508, 182], [506, 122]];

/** The two jaws are cut out of the validated image, so that they can move without a new drawing. */
export const TRAP_PARTS = [
  { id: "left", className: styles.left, clip: cutOut(LEFT) },
  { id: "right", className: styles.right, clip: cutOut(RIGHT) },
  { id: "base", className: "", clip: withHoles(LEFT, RIGHT) },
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
