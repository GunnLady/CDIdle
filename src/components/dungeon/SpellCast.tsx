import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import { isElementalEffect, isShotEffect, type SpellCastView } from "../../domain/spellEffect";
import { ShadowDrop } from "./ShadowDrop";
import { BODY_UNITS, useVisibleBody, type BodyBox } from "./visibleBody";
import styles from "./SpellCast.module.css";

type SpellStyle = CSSProperties & Record<`--${string}`, string | number>;
interface Body { cx: number; top: number; bottom: number; width: number; height: number; sprite: { x: number; y: number; width: number; height: number } }

const n = (value: number) => value.toFixed(1);
/** Deterministic variety, no randomness. */
const noise = (seed: number) => Math.abs(Math.sin(seed * 78.2 + 12.9));
const at = (share: number, extra: SpellStyle = {}): SpellStyle => ({ "--at": share.toFixed(3), ...extra });

function bodyUnits(box: BodyBox): Body {
  const unit = BODY_UNITS.height / 100;
  return {
    cx: box.left + box.width / 2, top: box.top * unit, bottom: (box.top + box.height) * unit,
    width: box.width, height: box.height * unit,
    sprite: { x: box.sprite.left, y: box.sprite.top * unit, width: box.sprite.width, height: box.sprite.height * unit },
  };
}

/** Four-pointed glint. */
const glint = (size: number) => `M0 ${n(-size)}L${n(size * 0.14)} ${n(-size * 0.14)}L${n(size * 0.6)} 0L${n(size * 0.14)} ${
  n(size * 0.14)}L0 ${n(size)}L${n(-size * 0.14)} ${n(size * 0.14)}L${n(-size * 0.6)} 0L${n(-size * 0.14)} ${n(-size * 0.14)}Z`;

/**
 * Light taken from the sprite's own outline. Positive reach: a thin halo around
 * the body; negative reach: light that has entered it. Each one is static, only
 * its opacity moves.
 */
function OutlineLight({ id, body, spriteUrl, reach, start, span, strength = 0.9 }: {
  id: string; body: Body; spriteUrl: string; reach: number; start: number; span: number; strength?: number; key?: number;
}) {
  const outside = reach > 0;
  const filterId = `${id}-light${outside ? "o" : "i"}${Math.abs(reach)}`;
  return <>
    <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
      <feMorphology in="SourceAlpha" operator={outside ? "dilate" : "erode"} radius={Math.abs(reach)} result="edge" />
      <feGaussianBlur in="edge" stdDeviation={outside ? 0.5 + reach * 0.45 : Math.abs(reach) * 0.9} result="soft" />
      <feFlood className={styles.flood} />
      <feComposite in2={outside ? "soft" : "SourceAlpha"} operator="in" result="light" />
      <feComposite in="light" in2={outside ? "SourceAlpha" : "soft"} operator="out" />
    </filter>
    <image className={styles.light} href={spriteUrl} {...body.sprite} preserveAspectRatio="none"
      filter={`url(#${filterId})`} style={at(start, { "--span": span, "--strength": strength })} />
  </>;
}

/** The whole body lit from within; blended, so the sprite keeps its shading. */
const bodyLight = (body: Body, id: string, className: string) => (
  <rect className={className} mask={`url(#${id}-body)`} x="-100" y={n(body.top - 10)} width="300" height={n(body.height + 20)} />
);

const bodyMask = (body: Body, id: string, spriteUrl: string) => (
  <mask id={`${id}-body`} maskUnits="userSpaceOnUse" x="-100" y="-100" width="300" height="330" style={{ maskType: "alpha" }}>
    <image href={spriteUrl} {...body.sprite} preserveAspectRatio="none" />
  </mask>
);

/** Basic heal and song: an aura closes in around the body, then sinks into it. */
function aura(body: Body, id: string, spriteUrl: string, glow: boolean): ReactNode {
  if (glow) return <>{bodyMask(body, id, spriteUrl)}{bodyLight(body, id, styles.settle)}</>;
  return ([[5, 0.02, 0.32, 0.34], [2.8, 0.12, 0.3, 0.55], [1.1, 0.22, 0.3, 0.9], [-1.1, 0.33, 0.28, 0.6], [-3, 0.4, 0.34, 0.3]] as const)
    .map(([reach, start, span, strength]) => (
      <OutlineLight key={reach} id={id} body={body} spriteUrl={spriteUrl} reach={reach} start={start} span={span} strength={strength} />
    ));
}

/** Wild regrowth: green life rises smoothly from the old health level to the new one. */
function regrowth(body: Body, cast: SpellCastView, id: string, spriteUrl: string, glow: boolean): ReactNode {
  // A small heal still shows a readable rise.
  const gain = Math.max(cast.to - cast.from, 0.12);
  const to = Math.max(cast.to, gain);
  const soft = body.height * 0.35;
  const level = (share: number) => `${n(-(body.height * share + soft * 0.5))}px`;
  return <>
    {bodyMask(body, id, spriteUrl)}
    <linearGradient id={`${id}-life`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={n(body.height * 1.3)}>
      <stop className={styles.lifeNone} offset="0" /><stop className={styles.lifeTop} offset="0.27" />
      <stop className={styles.lifeLow} offset="1" />
    </linearGradient>
    <g mask={`url(#${id}-body)`}>
      <g transform={`translate(0 ${n(body.bottom)})`}>
        <rect className={styles.level} style={{ "--from": level(to - gain), "--to": level(to) } as SpellStyle}
          fill={`url(#${id}-life)`} x="-100" width="300" height={n(body.height * 2)} />
      </g>
    </g>
    {!glow && Array.from({ length: 7 }, (_, index) => {
      const size = 0.7 + noise(index * 7) * 0.8;
      return (
        <g key={index} transform={`translate(${n(body.cx + ((index + 0.5) / 7 - 0.5) * body.width * 1.15)} ${
          n(body.bottom - body.height * (0.15 + noise(index * 3) * 0.5))})`}>
          <circle className={styles.mote} r={size.toFixed(2)} style={at(0.3 + noise(index * 5) * 0.25, { "--side": index % 2 ? -1 : 1 })} />
        </g>
      );
    })}
  </>;
}

/** Holy smite, an early attack spell: light gathers, one thin shaft strikes, a flash, then a ring of light breaks up at the feet. */
function smite(body: Body, id: string, spriteUrl: string, glow: boolean): ReactNode {
  if (glow) return <>{bodyMask(body, id, spriteUrl)}{bodyLight(body, id, styles.flash)}</>;
  const gather = { x: body.cx, y: body.top - 17 };
  const strike = body.bottom - 3 - gather.y;
  return (
    <>
      {/* Curved filaments swirl into a point. */}
      <g transform={`translate(${n(gather.x)} ${n(gather.y)})`}>
        <g className={styles.gather}>
          {Array.from({ length: 7 }, (_, index) => (
            <path key={index} transform={`rotate(${n(index * 51.4)}) scale(${(0.75 + noise(index) * 0.45).toFixed(2)})`}
              d="M2 -0.3C8 -4.6 15 -4 20 3C14.6 -2.4 8 -3 2 0.4Z" />
          ))}
        </g>
        <path className={styles.gatherCore} d={glint(7.5)} />
      </g>
      {/* The shaft: a long needle with two thinner strands. */}
      <g transform={`translate(${n(gather.x)} ${n(gather.y)})`}>
        {[[0, 2.5], [-4.2, 0.8], [3.8, 0.7]].map(([lane, width], index) => (
          <path key={lane} className={index ? styles.strand : styles.shaft}
            d={`M${n(lane)} ${n(index * 5 - 3)}L${n(lane + width)} ${n(strike * 0.72)}L${n(lane * 0.5)} ${n(strike + 3)}L${n(lane - width)} ${n(strike * 0.72)}Z`} />
        ))}
      </g>
      <OutlineLight id={id} body={body} spriteUrl={spriteUrl} reach={1} start={0.4} span={0.3} strength={0.7} />
      {/* Thin ring on the ground: opens, then only its fragments remain. */}
      <g transform={`translate(${n(body.cx)} ${n(body.bottom - 3)}) scale(1 0.26)`}>
        <circle className={styles.ring} r={n(body.width * 0.66)} pathLength={1} style={at(0.41)} />
      </g>
      {Array.from({ length: 6 }, (_, index) => (
        <g key={index} transform={`translate(${n(body.cx + ((index + 0.5) / 6 - 0.5) * body.width * 1.3)} ${n(body.bottom - 6 - noise(index * 3) * body.height * 0.35)})`}>
          <path className={styles.mote} d={glint(1.6 + noise(index * 7) * 1.4)} style={at(0.5 + noise(index * 5) * 0.12, { "--side": index % 2 ? -1 : 1 })} />
        </g>
      ))}
    </>
  );
}

/** Body struck by an elemental spell: lit in the colour of the element; SpellBolt draws the rest. */
function struck(body: Body, id: string, spriteUrl: string, glow: boolean): ReactNode {
  if (glow) return <>{bodyMask(body, id, spriteUrl)}{bodyLight(body, id, styles.flash)}</>;
  return <OutlineLight id={id} body={body} spriteUrl={spriteUrl} reach={1} start={0.4} span={0.36} strength={0.8} />;
}

type SpellCastProps = { cast: SpellCastView; spriteLoaded: boolean; spriteUrl: string; key?: string };

/** Drawing on the target's sprite, fitted to its visible body. */
export function SpellCast(props: SpellCastProps) {
  if (props.cast.effect === "shot-crippling") return <ShadowDrop spriteLoaded={props.spriteLoaded} spriteUrl={props.spriteUrl} />;
  // A shot brings no light of its own: the shared hit flash is enough.
  return isShotEffect(props.cast.effect) ? null : <BodyCast {...props} />;
}

function BodyCast({ cast, spriteLoaded, spriteUrl }: SpellCastProps) {
  const anchor = useRef<SVGSVGElement>(null);
  const id = `spell-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const body = bodyUnits(useVisibleBody(anchor, spriteLoaded));
  const viewBox = `0 0 ${BODY_UNITS.width} ${BODY_UNITS.height}`;
  const draw = (layerId: string, glow: boolean) => (
    cast.effect === "smite" ? smite(body, layerId, spriteUrl, glow)
      : isElementalEffect(cast.effect) ? struck(body, layerId, spriteUrl, glow)
      : cast.effect === "heal-nature" ? regrowth(body, cast, layerId, spriteUrl, glow)
        : aura(body, layerId, spriteUrl, glow)
  );
  return <>
    <svg aria-hidden="true" className={`${styles.layer} ${styles.glow}`} data-spell-layer={cast.effect}
      preserveAspectRatio="none" viewBox={viewBox}>{draw(`${id}-glow`, true)}</svg>
    <svg ref={anchor} aria-hidden="true" className={styles.layer} data-spell-layer={cast.effect}
      data-testid="dungeon-combat-spell-cast" preserveAspectRatio="none" viewBox={viewBox}>{draw(id, false)}</svg>
  </>;
}
