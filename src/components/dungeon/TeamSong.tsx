import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./SpellCast.module.css";

type SongStyle = CSSProperties & Record<`--${string}`, string | number>;
interface Team { width: number; height: number; left: number; right: number; y: number; singer: number }

const PERIOD = 170;
const WAVE = 8;
const GAP = 6;
const n = (value: number) => value.toFixed(1);

/** Musical notes, drawn around the centre of their first head. */
const HEAD = "M-4.2 1.4C-4.6 -1.6 -0.6 -3.8 2.4 -2.8C4.8 -2 4.4 1 2 2.4C-0.6 3.8 -3.8 3.6 -4.2 1.4Z";
const QUAVER = `${HEAD}M2.4 -1V-18H3.9C4.4 -14 9.4 -13.4 7.6 -7.4C7.4 -10.4 5.4 -11.6 3.9 -12V-1Z`;
const BEAMED = `${HEAD}M2.4 -1V-17L16.4 -20V-3H14.9V-15.4L3.9 -13V-1Z`
  + "M8.3 -0.6C7.9 -3.6 11.9 -5.8 14.9 -4.8C17.3 -4 16.9 -1 14.5 0.4C11.9 1.8 8.7 1.6 8.3 -0.6Z";

/**
 * Soothing song (CDI-124): a group heal, so one staff of music runs from the
 * singer through the whole standing team, behind the characters. Allies keep
 * their own aura, which stays the main sign of the heal.
 */
export function TeamSong(_: { key?: string }) {
  const anchor = useRef<SVGSVGElement>(null);
  const [team, setTeam] = useState<Team | null>(null);

  useLayoutEffect(() => {
    const stage = anchor.current?.parentElement;
    const singer = stage?.querySelector<HTMLElement>("[data-actor-id][data-active='true']");
    if (!stage || !singer) return;
    const frame = stage.getBoundingClientRect();
    const boxes = [...stage.querySelectorAll<HTMLElement>("[data-actor-id]")]
      .filter((actor) => actor.dataset.team === singer.dataset.team && actor.dataset.state !== "ko")
      .map((actor) => actor.getBoundingClientRect());
    const centre = (box: DOMRect) => box.left + box.width / 2 - frame.left;
    const chests = boxes.map((box) => box.top + box.height * 0.36 - frame.top);
    setTeam({
      width: frame.width, height: frame.height, singer: centre(singer.getBoundingClientRect()),
      left: Math.min(...boxes.map((box) => box.left)) - frame.left - 34,
      right: Math.max(...boxes.map((box) => box.right)) - frame.left + 34,
      y: (Math.min(...chests) + Math.max(...chests)) / 2,
    });
  }, []);

  const wave = (x: number) => -WAVE * Math.sin((x / PERIOD) * Math.PI * 2);
  const length = team ? team.right - team.left : 0;
  const periods = Math.ceil(length / PERIOD) + 1;
  // One period before the team, because the staff slides by one period.
  const line = Array.from({ length: periods * 12 + 1 }, (_unused, index) => {
    const x = index * (PERIOD / 12);
    return `${index ? "L" : "M"}${n(x)} ${n(wave(x))}`;
  }).join("");
  const notes = team ? Math.max(3, Math.round(length / 95)) : 0;

  return (
    <svg ref={anchor} aria-hidden="true" className={`${styles.layer} ${styles.song}`} data-spell-layer="heal-song"
      data-testid="dungeon-combat-team-song" preserveAspectRatio="none" viewBox={`0 0 ${team?.width ?? 1} ${team?.height ?? 1}`}>
      {team && <>
        <defs>
          <linearGradient id="team-song-ends">
            <stop offset="0" stopColor="#000" /><stop offset="0.14" stopColor="#fff" />
            <stop offset="0.86" stopColor="#fff" /><stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id="team-song" maskUnits="userSpaceOnUse" x={team.left} y="0" width={length} height={team.height}>
            <rect className={styles.songReveal} style={{ transformOrigin: `${n(team.singer)}px 0` }}
              x={team.left} y="0" width={length} height={team.height} fill="url(#team-song-ends)" />
          </mask>
        </defs>
        <g mask="url(#team-song)">
          <g transform={`translate(${n(team.left - PERIOD)} ${n(team.y)})`}>
            <g className={styles.songFlow} style={{ "--period": `${PERIOD}px` } as SongStyle}>
              <g className={styles.songFade}>
                {[-1, 0, 1].map((row) => (
                  <path key={row} className={styles.staffLine} d={line} transform={`translate(0 ${row * GAP})`} />
                ))}
              </g>
              {Array.from({ length: notes }, (_unused, index) => {
                const x = PERIOD * 0.45 + ((index + 0.5) / notes) * length;
                const distance = Math.abs(team.left + x - PERIOD * 0.6 - team.singer) / length;
                return (
                  <g key={index} transform={`translate(${n(x)} ${n(wave(x) + (index % 3 - 1) * GAP)}) scale(0.8)`}>
                    <path className={styles.note} d={index % 3 === 1 ? BEAMED : QUAVER}
                      style={{ "--at": (0.12 + distance * 0.26).toFixed(3) } as SongStyle} />
                  </g>
                );
              })}
            </g>
          </g>
        </g>
      </>}
    </svg>
  );
}
