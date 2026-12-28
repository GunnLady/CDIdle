import { useRef, type CSSProperties } from "react";
import type { MeleeStrike } from "../../domain/weaponStrike";
import { useStrikePoint } from "./visibleBody";
import { MELEE_ART } from "./weaponStrikeArt";
import styles from "./WeaponStrike.module.css";

/** Basic attack of a melee weapon, drawn on the visible body of its target (CDI-162). */
export function WeaponStrike({ strike, delayMs, size = 1, contactStyle, critical, targetActorId, timingScale }: {
  strike: MeleeStrike; delayMs: number; size?: number; contactStyle: string; critical: boolean; targetActorId: string; timingScale: number;
}) {
  const anchor = useRef<SVGSVGElement>(null);
  useStrikePoint(anchor, 0.45);
  return (
    <svg
      ref={anchor}
      aria-hidden="true"
      className={styles.strike}
      data-contact-style={contactStyle}
      data-critical={critical}
      data-slash-pace="normal"
      data-strike={strike}
      data-target-actor-id={targetActorId}
      data-testid="dungeon-contact-mark"
      style={{ "--timing-scale": timingScale, "--contact": delayMs, "--size": size } as CSSProperties}
      viewBox="-50 -50 100 100"
    >{MELEE_ART[strike]()}</svg>
  );
}
