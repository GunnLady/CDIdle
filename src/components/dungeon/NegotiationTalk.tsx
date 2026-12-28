import type { CSSProperties, ReactNode } from "react";
import type { DungeonCombatSceneView } from "../../domain/dungeonCombatScene";
import styles from "./NegotiationTalk.module.css";

type Phase = NonNullable<DungeonCombatSceneView["negotiationPhase"]>;
type Emote = "tempting" | "unimpressed" | "insisting" | "happy" | "humming" | "angry" | "shocked" | "silent";
interface Line { who: "merchant" | "hero"; from: number; to: number; letters: number; emote: Emote }

/** What is said, in the time of the scene. Nobody can read it: the emote carries the meaning. */
const lines = (phase: Phase, loss?: boolean): readonly Line[] => {
  switch (phase) {
    case "attempt": return [
      { who: "merchant", from: 60, to: 460, letters: 5, emote: "tempting" },
      { who: "hero", from: 480, to: 860, letters: 3, emote: "unimpressed" },
      { who: "merchant", from: 880, to: 1300, letters: 6, emote: "insisting" },
    ];
    case "solved": return [{ who: "hero", from: 0, to: 500, letters: 4, emote: "happy" }];
    case "release": return [{ who: "merchant", from: 60, to: 860, letters: 3, emote: "humming" }];
    case "failed": return [{ who: "merchant", from: 0, to: 500, letters: 5, emote: "angry" }];
    case "strike": return loss
      ? [{ who: "hero", from: 230, to: 900, letters: 2, emote: "shocked" }]
      : [{ who: "merchant", from: 0, to: 300, letters: 0, emote: "silent" }];
  }
};

/** Letters of a language nobody reads. */
const LETTERS = ["M1 1V11M1 3L6 6L1 8", "M1 11V2L6 11V1", "M3 1V11M0 4L6 8", "M1 1L6 6L1 11", "M1 11V1L6 4M1 6L6 9", "M3 1V11M3 1L6 4M3 1L0 4", "M1 1V11M6 1V11M1 4L6 8", "M0 2H6M3 2V11"];

const face = <circle cx="12" cy="13" r="9.2" />;
const dot = (x: number, y: number, r = 1.4) => <circle className={styles.ink} cx={x} cy={y} r={r} />;
/** Ink faces, 32 × 24, with one mark of colour. */
const EMOTES: Record<Emote, ReactNode> = {
  tempting: <>{face}<path d="M6 9.5L10 10.5M14 8L18 7" />{dot(8.6, 12.6)}<path d="M13.6 12.4H17.4M7.6 16.6Q13 20.6 17.4 15" /><circle className={styles.gold} cx="26.5" cy="9" r="4.4" /><path d="M26.5 6.8V11.2" /></>,
  unimpressed: <>{face}<path d="M6.4 9.4H10.4M13.6 9.4H17.6M8 18.2L16 16.6" />{dot(8.8, 12.2)}{dot(15.6, 12.2)}<path className={styles.water} d="M26 5Q30 11 26 13Q22 11 26 5Z" /></>,
  insisting: <>{face}<path d="M6 8.6L10.4 10.6M18 8.6L13.6 10.6M7.6 16H16.4Q12 21 7.6 16Z" />{dot(8.8, 12.8)}{dot(15.2, 12.8)}<path className={styles.red} d="M25 3H28.4L27.6 12H25.8ZM25.6 14.4H27.8V16.8H25.6Z" /></>,
  happy: <>{face}<path d="M6.8 12.4Q8.8 8.8 10.8 12.4M13.2 12.4Q15.2 8.8 17.2 12.4" /><path className={styles.ink} d="M6.8 15H17.2Q12 22.6 6.8 15Z" /><path className={styles.gold} d="M27 3L28.3 7L32 8.5L28.3 10L27 14L25.7 10L22 8.5L25.7 7Z" /></>,
  humming: <>{face}<path d="M6.8 12Q8.8 14.4 10.8 12M13.2 12Q15.2 14.4 17.2 12M8 16.4Q12 19.6 16 16.4" /><path className={styles.green} d="M25 14V4L31 3V12M25 6.6L31 5.6" /><circle className={styles.greenFill} cx="23.6" cy="14" r="1.9" /><circle className={styles.greenFill} cx="29.6" cy="12" r="1.9" /></>,
  angry: <>{face}<path d="M5.8 8.2L10.6 11.2M18.2 8.2L13.4 11.2M7.8 18.6Q12 14.4 16.2 18.6" />{dot(8.8, 13.2)}{dot(15.2, 13.2)}<path className={styles.anger} d="M23 6.4Q26 6.6 26 3.4M28.4 3.4Q28.4 6.6 31.4 6.4M31.4 8.8Q28.4 8.8 28.4 12M26 12Q26 8.8 23 8.8" /></>,
  shocked: <>{face}<circle cx="8.6" cy="11" r="2.3" /><circle cx="15.4" cy="11" r="2.3" />{dot(8.6, 11, 0.8)}{dot(15.4, 11, 0.8)}<ellipse className={styles.ink} cx="12" cy="17.8" rx="2.4" ry="3" /><path className={styles.red} d="M23.4 3H26.2L25.6 12H24ZM23.9 14.4H25.7V16.8H23.9ZM28.4 3H31.2L30.6 12H29ZM28.9 14.4H30.7V16.8H28.9Z" /></>,
  silent: <>{dot(7, 13, 2)}{dot(16, 13, 2)}{dot(25, 13, 2)}</>,
};

export function NegotiationTalk({ phase, loss }: { phase: Phase; loss?: boolean }) {
  return (
    <div aria-hidden="true" className={styles.talk} data-testid="dungeon-negotiation-talk">
      {lines(phase, loss).map(({ who, from, to, letters, emote }) => (
        <span key={`${phase}-${from}`} className={styles.bubble} data-who={who} data-emote={emote} style={{ "--from": from, "--for": to - from } as CSSProperties}>
          {letters > 0 && <svg width={letters * 9} height="12" viewBox={`0 0 ${letters * 9} 12`}>
            {Array.from({ length: letters }, (_, index) => <path key={index} transform={`translate(${index * 9 + 1} 0)`} d={LETTERS[(index * 3 + from + letters) % LETTERS.length]} />)}
          </svg>}
          <svg className={styles.emote} viewBox="0 0 33 24">{EMOTES[emote]}</svg>
        </span>
      ))}
    </div>
  );
}
