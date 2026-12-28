import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ENCOUNTER_VISUAL_KEYS } from "../../assets/encounterVisuals";
import type { DungeonCombatSceneView } from "../../domain/dungeonCombatScene";
import { useEncounterVisualAsset } from "../../hooks/useEncounterVisualAsset";
import { PROP_IMAGE, type Point } from "./propParts";
import styles from "./ObstacleWall.module.css";

type Vars = CSSProperties & Record<`--${string}`, string | number>;
type Phase = NonNullable<DungeonCombatSceneView["obstaclePhase"]>;
/** x, y in pixels of the image, then a turn in degrees. */
type Move = readonly [number, number, number];
interface Piece {
  id: string;
  points: readonly Point[];
  center: Point;
  /** Gap opened by each blow. */
  loosen: Move;
  /** Where the piece lies once the way is open. */
  open: Move;
  /** Where it lies when the passage was forced badly; most pieces hold. */
  spilled?: Move;
}

/** The whole wall, shared out between its stones and the two halves of its beam. */
const PIECES: readonly Piece[] = [
  { id: "stone-a", center: [125, 318], loosen: [-4, 1, -0.6], open: [-8, 12, -8],
    points: [[72, 362], [79, 320], [82, 274], [100, 257], [142, 244], [184, 258], [188, 290], [182, 340], [168, 342], [163, 400], [145, 390], [90, 378]] },
  { id: "stone-b", center: [285, 345], loosen: [-3, 2, 0.8], open: [-88, 34, -22],
    points: [[235, 262], [345, 288], [348, 340], [338, 378], [334, 415], [310, 423], [248, 412], [222, 418], [234, 352], [228, 345], [236, 280]] },
  { id: "stone-c", center: [410, 375], loosen: [3, 2, -0.8], open: [150, 34, 20],
    points: [[345, 288], [474, 316], [500, 398], [492, 402], [484, 458], [460, 459], [410, 448], [334, 430], [332, 415], [338, 378], [348, 340]] },
  { id: "stone-d", center: [625, 410], loosen: [4, 1, 0.6], open: [40, 8, 6],
    points: [[550, 342], [560, 346], [640, 373], [666, 364], [691, 312], [696, 440], [690, 456], [655, 474], [608, 480], [566, 470], [570, 410], [556, 408]] },
  { id: "stone-e", center: [600, 195], loosen: [5, -3, 1], open: [92, 214, 38],
    points: [[526, 168], [552, 148], [594, 150], [656, 172], [668, 210], [674, 254], [632, 240], [628, 232], [600, 234], [524, 212], [520, 210]] },
  { id: "beam-left", center: [235, 220], loosen: [-4, -2, -0.9], open: [-36, 104, 9],
    points: [[84, 158], [105, 140], [112, 128], [140, 120], [150, 104], [175, 97], [204, 104], [214, 88], [236, 81], [258, 88], [256, 90], [244, 120], [248, 152],
      [262, 144], [284, 137], [280, 152], [294, 159], [300, 166], [344, 172], [385, 180], [372, 196], [390, 214], [376, 236], [396, 256], [384, 282], [388, 297],
      [235, 262], [236, 280], [228, 345], [234, 352], [222, 420], [163, 400], [168, 342], [182, 340], [188, 290], [184, 258], [93, 242], [103, 208], [92, 185]] },
  { id: "beam-right", center: [540, 300], loosen: [4, 2, 0.9], open: [96, 84, -13],
    points: [[385, 180], [400, 188], [440, 198], [460, 205], [468, 158], [500, 130], [530, 112], [562, 120], [574, 143], [594, 150], [552, 148], [526, 168],
      [520, 210], [524, 212], [600, 234], [628, 232], [632, 240], [686, 252], [688, 288], [674, 296], [693, 312], [666, 364], [640, 375], [560, 346], [550, 342],
      [556, 408], [570, 408], [566, 470], [552, 482], [482, 470], [492, 402], [500, 398], [474, 316], [388, 297], [384, 282], [396, 256], [376, 236], [390, 214], [372, 196]] },
  { id: "top-b", center: [430, 120], loosen: [5, -5, 1.6], open: [196, 262, 64], spilled: [168, 306, 74],
    points: [[344, 172], [344, 148], [352, 122], [366, 108], [382, 84], [404, 63], [424, 54], [426, 46], [492, 57], [504, 92], [518, 120], [500, 130], [468, 158], [460, 205], [440, 198], [400, 188], [385, 180]] },
  { id: "top-a", center: [335, 100], loosen: [-5, -5, -1.6], open: [-150, 296, -58], spilled: [-160, 306, -66],
    points: [[248, 152], [244, 120], [256, 90], [262, 60], [272, 42], [298, 30], [312, 26], [426, 46], [424, 54], [404, 63], [382, 84], [366, 108], [352, 122], [344, 148], [344, 172], [300, 166], [294, 159], [280, 152], [284, 137], [262, 144]] },
];
/** Two small stones of the wall, for what falls on the group. */
const CHIPS = [
  { id: "chip-a", center: [592, 383], points: [[566, 372], [584, 361], [612, 366], [618, 384], [604, 400], [584, 408], [568, 396]] },
  { id: "chip-b", center: [588, 442], points: [[566, 420], [596, 411], [612, 424], [610, 446], [604, 474], [574, 466]] },
] as const;
/** Inside of the wall, seen between its stones. */
const HEART = "186,300 190,182 260,170 345,184 460,212 640,250 665,310 670,440 560,450 470,430 350,410 230,392 176,384";

/** A crisp puff: three flat tones, no blur. */
function Puff({ x, y, size, start }: { x: number; y: number; size: number; start: number; key?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className={styles.puff} style={{ "--start": start } as Vars}>
        <path fill="#574939" d="M-40 0C-46-14-32-24-24-18C-20-32-2-34 4-22C14-32 32-24 30-13C42-14 46-4 40 0C28 9-28 9-40 0Z" />
        <path fill="#8d7a61" d="M-34 0C-38-10-28-18-21-13C-16-25-3-26 2-15C12-24 26-18 25-9C34-10 37-3 33 0C22 6-22 6-34 0Z" />
        <path fill="#c0ab8b" d="M-24-5C-22-13-15-12-14-9C-10-18-3-17-1-11C-8-12-14-8-15-4ZM8-9C13-16 20-13 20-8C15-10 11-8 9-5Z" />
      </g>
    </g>
  );
}

const move = ([x, y, turn]: Move, name: string) => ({ [`--${name}-x`]: `${x}px`, [`--${name}-y`]: `${y}px`, [`--${name}-r`]: `${turn}deg` });

/**
 * The blocked passage (CDI-132): the wall is made of the pieces of its validated image.
 * Three blows loosen it. It bursts and opens the way, or drops its top stones in front.
 */
export function ObstacleWall({ phase, settled }: { phase?: Phase; settled?: boolean }) {
  const { url, loading, descriptor } = useEncounterVisualAsset(ENCOUNTER_VISUAL_KEYS.encounters.obstacle.prop);
  const id = useId();
  if (!url && !loading) return <span aria-hidden="true">{descriptor.fallbackGlyph || "?"}</span>;
  return (
    <svg aria-hidden="true" className={styles.wall} data-phase={phase} data-settled={settled || undefined}
      data-testid="dungeon-obstacle-wall" viewBox={`0 0 ${PROP_IMAGE.width} ${PROP_IMAGE.height}`}>
      <defs>{PIECES.map((piece) => <clipPath key={piece.id} id={`${id}${piece.id}`}><polygon points={piece.points.join(" ")} /></clipPath>)}</defs>
      {url && <g>
        <polygon className={styles.heart} points={HEART} />
        {PIECES.map((piece) => (
          <g key={piece.id} className={styles.piece} data-obstacle-piece={piece.id}
            data-spilled={piece.spilled ? "true" : undefined}
            style={{
              transformOrigin: `${piece.center[0]}px ${piece.center[1]}px`,
              ...move(piece.loosen, "loosen"), ...move(piece.open, "open"), ...move(piece.spilled ?? [0, 0, 0], "spill"),
            } as Vars}>
            <image href={url} width={PROP_IMAGE.width} height={PROP_IMAGE.height} clipPath={`url(#${id}${piece.id})`} />
          </g>
        ))}
      </g>}
      {!settled && phase === "attempt" && [250, 590, 930].map((start, index) =>
        <Puff key={start} x={110 + index * 22} y={330} size={1.3 + index * 0.35} start={start} />)}
      {!settled && phase === "solved" && [[110, 420, 2.2, 190], [330, 450, 2.6, 130], [560, 470, 2.8, 170], [700, 465, 2, 230]].map(([x, y, size, start]) =>
        <Puff key={x} x={x} y={y} size={size} start={start} />)}
      {!settled && phase === "failed" && [[150, 420, 2.2, 200], [390, 455, 2.4, 170], [620, 480, 2.2, 230]].map(([x, y, size, start]) =>
        <Puff key={x} x={x} y={y} size={size} start={start} />)}
    </svg>
  );
}

interface Hero { id: string; x: number; feet: number; height: number }
interface Place { width: number; height: number; heroes: Hero[] }

/** Stones of the wall come down on everybody; drawn only when the damage lands. */
export function ObstacleBacklash() {
  const { url } = useEncounterVisualAsset(ENCOUNTER_VISUAL_KEYS.encounters.obstacle.prop);
  const id = useId();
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
          return { id: element.dataset.actorId ?? "", x: box.left + box.width / 2 - frame.left, height: box.height, feet: box.bottom - box.height * 0.07 - frame.top };
        }),
      });
    };
    update();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(stage);
    return () => observer?.disconnect();
  }, []);

  return (
    <svg ref={anchor} aria-hidden="true" className={styles.backlash} data-testid="dungeon-obstacle-effects" viewBox={`0 0 ${place?.width ?? 1} ${place?.height ?? 1}`}>
      <defs>{CHIPS.map((chip) => <clipPath key={chip.id} id={`${id}${chip.id}`}><polygon points={chip.points.join(" ")} /></clipPath>)}</defs>
      {place && url && place.heroes.map((hero) => {
        return (
          <g key={hero.id} data-obstacle-hit={hero.id} transform={`translate(${hero.x} ${hero.feet}) scale(${hero.height / 150})`}>
            {([[-20, 0, 0.5, 0], [16, 1, 0.42, 40], [2, 0, 0.34, 90]] as const).map(([x, chip, size, start]) => (
              <g key={start} transform={`translate(${x} 0)`}>
                <g className={styles.chip} style={{ "--start": start, "--side": x < 0 ? -1 : 1 } as Vars}>
                  <image href={url} width={PROP_IMAGE.width} height={PROP_IMAGE.height} clipPath={`url(#${id}${CHIPS[chip].id})`}
                    transform={`scale(${size}) translate(${-CHIPS[chip].center[0]} ${-CHIPS[chip].center[1]})`} />
                </g>
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
