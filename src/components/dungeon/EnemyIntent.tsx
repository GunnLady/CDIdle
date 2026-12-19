import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { DungeonCombatAssault, DungeonCombatGroupShield } from "../../domain/dungeonCombatScene";
import styles from "./EnemyIntent.module.css";

type IntentStyle = CSSProperties & Record<`--${string}`, string | number>;
const n = (value: number) => value.toFixed(1);

/** Crisp double line around whatever it is applied to, the inside left empty. */
export function EdgeFilter({ id }: { id: string }) {
  return (
    <filter id={id} x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
      <feMorphology in="SourceAlpha" operator="dilate" radius="1.7" result="wide" />
      <feMorphology in="SourceAlpha" operator="dilate" radius="0.5" result="thin" />
      <feFlood floodColor="#e0203a" /><feComposite in2="wide" operator="in" result="red" />
      <feFlood floodColor="#ffb3a6" /><feComposite in2="thin" operator="in" result="core" />
      <feMerge result="line"><feMergeNode in="red" /><feMergeNode in="core" /></feMerge>
      <feComposite in="line" in2="SourceAlpha" operator="out" />
    </filter>
  );
}

/**
 * Round of assault (CDI-126). The rules announce it before the heroes act and
 * it lasts the whole round: outlines close onto the enemy before the first blow
 * of the round lands, one stays lit, then goes out at the next announcement.
 */
export function AssaultOutline({ motion, fit, spriteStyle, url }: {
  motion: DungeonCombatAssault; fit: string; spriteStyle: CSSProperties; url: string;
}) {
  const id = `assault-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const sprite = <img alt="" className={styles.sprite} data-visual-fit={fit} draggable={false} src={url}
    style={{ ...spriteStyle, filter: `url(#${id})` }} />;
  return (
    <div aria-hidden="true" className={styles.assault} data-motion={motion} data-testid="dungeon-combat-assault">
      <svg height="0" width="0"><EdgeFilter id={id} /></svg>
      <div className={styles.lit}>{sprite}</div>
      {motion === "start" && [0, 1, 2].map((index) => (
        <div key={index} className={styles.closing} style={{ "--wait": index * 20 } as IntentStyle}>{sprite}</div>
      ))}
    </div>
  );
}

interface Group { width: number; height: number; cx: number; cy: number; rx: number; ry: number; floor: number }
const noise = (seed: number) => Math.abs(Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1;

/**
 * One honeycomb shield over the whole enemy group while it is protected. It
 * builds up from the ground and settles to a faint rim. When the protection is
 * lost its cells come loose and drop. No blocked hit is ever suggested: the
 * rule only raises the defence.
 */
export function GroupShield({ motion }: { motion: DungeonCombatGroupShield }) {
  const anchor = useRef<SVGSVGElement>(null);
  const [group, setGroup] = useState<Group | null>(null);

  useLayoutEffect(() => {
    const stage = anchor.current?.parentElement;
    if (!stage) return;
    const measure = () => {
      const frame = stage.getBoundingClientRect();
      // The dead protector counts too: the shield keeps its size until it breaks.
      const boxes = [...stage.querySelectorAll("[data-team='enemies'] [data-testid='dungeon-combat-visual']")]
        .map((visual) => visual.getBoundingClientRect());
      if (boxes.length === 0 || frame.width === 0) return;
      const left = Math.min(...boxes.map((box) => box.left)) - frame.left;
      const right = Math.max(...boxes.map((box) => box.right)) - frame.left;
      const top = Math.min(...boxes.map((box) => box.top)) - frame.top;
      const floor = Math.max(...boxes.map((box) => box.bottom)) - frame.top;
      setGroup({
        width: frame.width, height: frame.height, floor,
        cx: (left + right) / 2, cy: (top + floor) / 2,
        rx: (right - left) * 0.58 + 16, ry: (floor - top) * 0.58 + 10,
      });
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(stage);
    return () => observer?.disconnect();
  }, []);

  const size = group ? Math.max(11, Math.sqrt(group.rx * group.ry) / 11) : 0;
  const hexagon = `M${Array.from({ length: 6 }, (_, corner) => {
    const angle = (Math.PI / 3) * corner - Math.PI / 2;
    return `${n(Math.cos(angle) * size)} ${n(Math.sin(angle) * size)}`;
  }).join("L")}Z`;
  const cells = [];
  if (group) {
    const rows = Math.ceil(group.ry / (size * 1.5));
    const columns = Math.ceil(group.rx / (size * Math.sqrt(3))) + 1;
    for (let row = -rows; row <= rows; row += 1) {
      for (let column = -columns; column <= columns; column += 1) {
        const x = group.cx + (column + (Math.abs(row) % 2) / 2) * size * Math.sqrt(3);
        const y = group.cy + row * size * 1.5;
        const [across, down] = [(x - group.cx) / group.rx, (y - group.cy) / group.ry];
        const rim = Math.hypot(across, down);
        if (rim > 1 || y > group.floor + size * 0.4) continue;
        const chance = noise(row * 31 + column);
        const turn = noise(column * 17 + row);
        cells.push(
          <g key={`${row}:${column}`} transform={`translate(${n(x)} ${n(y)})`}>
            <path className={styles.cell} d={hexagon} style={{
              "--rim": rim.toFixed(2),
              "--up": Math.round((1 - down) * 130 + chance * 55),
              "--sweep": Math.round(410 + (across - down) * 75),
              "--gone": Math.round(70 + (1 + down) * 60 + chance * 210),
              "--drift": `${n((chance - 0.5) * 26)}px`,
              "--fall": `${n(50 + noise(column + row * 9) * 60)}px`,
              "--turn": `${Math.round((turn - 0.5) * 150)}deg`,
            } as IntentStyle} />
          </g>,
        );
      }
    }
  }
  return (
    <svg ref={anchor} aria-hidden="true" className={styles.shield} data-motion={motion}
      data-testid="dungeon-combat-group-shield" preserveAspectRatio="none"
      viewBox={`0 0 ${group?.width ?? 1} ${group?.height ?? 1}`}>
      {cells}
    </svg>
  );
}
