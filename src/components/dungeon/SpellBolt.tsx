import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { isShotEffect, type ElementalEffect } from "../../domain/spellEffect";
import { AT_FEET, HIT, n, Paints, TRAVEL, type BoltStyle, type Point } from "./spellBoltArt";
import { measureVisibleBody, type BodyBox } from "./visibleBody";
import styles from "./SpellBolt.module.css";

/** Chest height of a standing shooter, as a share of the actor box from its bottom. */
const SHOT_HEIGHT = 0.58;

/** Stage pixels; `unit` scales the drawings with the size of the actors. */
interface Flight { width: number; height: number; source: Point; targets: (Point & { feet: number; size: number })[]; unit: number }

/**
 * Elemental attacks (CDI-122, CDI-123): one rhythm (gather in the hand, reach the
 * target at the impact, dissipate), one silhouette and one speed per element.
 */
export function SpellBolt({ effect, missed = false }: { effect: ElementalEffect; missed?: boolean; key?: string }) {
  const anchor = useRef<SVGSVGElement>(null);
  const [flight, setFlight] = useState<Flight | null>(null);

  useLayoutEffect(() => {
    const stage = anchor.current?.parentElement;
    if (!stage) return;
    const visible = (actor: Element | null) => {
      const image = actor?.querySelector("img");
      const shell = image?.complete ? image.parentElement?.getBoundingClientRect() : null;
      if (!shell) return null;
      const frame = stage.getBoundingClientRect();
      const body: Pick<BodyBox, "left" | "top" | "width" | "height"> & Partial<BodyBox> = measureVisibleBody(image) ?? { left: 12, top: 4, width: 76, height: 94 };
      const team = image?.closest<HTMLElement>("[data-team]")?.dataset.team;
      const width = (body.width / 100) * shell.width;
      const height = (body.height / 100) * shell.height;
      const x = shell.left - frame.left + ((body.centre ?? body.left + body.width / 2) / 100) * shell.width;
      const tip = body.tips?.[team === "heroes" ? "right" : "left"];
      const point = tip && {
        x: shell.left - frame.left + (tip.x / 100) * shell.width, y: shell.top - frame.top + (tip.y / 100) * shell.height,
      };
      return { point, x, y: shell.top - frame.top + (body.top / 100) * shell.height, width, height, shell };
    };
    // Both sprites mount with the action: wait the few frames until they are there.
    let request = 0;
    const measure = () => {
      const caster = visible(stage.querySelector("[data-actor-id][data-active='true']"));
      const struck = [...stage.querySelectorAll("[data-actor-id][data-spell-cast]")].map(visible);
      const bodies = struck.flatMap((body) => body ?? []);
      if (!caster || bodies.length === 0 || bodies.length < struck.length) {
        request = requestAnimationFrame(measure);
        return;
      }
      const side = Math.sign(bodies[0].x - caster.x) || 1;
      const unit = caster.shell.height / 130;
      setFlight({
        width: stage.offsetWidth, height: stage.offsetHeight, unit,
        // Device attacks gather in front of the body, away from the weapon. Spells leave
        // from the raised staff or hand on the side of the target, at chest height when nothing is raised there.
        // Shots form at a fixed place of the actor box: neither the pose nor the weapon moves them.
        source: isShotEffect(effect) ? { x: caster.shell.left - stage.getBoundingClientRect().left + caster.shell.width / 2 + side * 56 * unit, y: caster.shell.bottom - stage.getBoundingClientRect().top - caster.shell.height * SHOT_HEIGHT }
          : effect === "arc" || effect === "flame-jet" ? { x: caster.shell.left - stage.getBoundingClientRect().left + caster.shell.width / 2 + side * 34 * unit, y: caster.y + caster.height * 0.52 }
          : caster.point && caster.point.y < caster.y + caster.height * 0.4
          ? caster.point : { x: caster.x + side * caster.width * 0.42, y: caster.y + caster.height * 0.36 },
        targets: bodies.map((body) => ({
          x: body.x, y: body.y + body.height * 0.45, feet: body.y + body.height - 3,
          // Rock and flames follow the height of the target: low for a rat, tall for a boss.
          size: Math.min(1.45, Math.max(0.5, body.height / unit / 105)) })),
      });
    };
    measure();
    return () => cancelAnimationFrame(request);
  }, [effect]);

  let drawing: ReactNode = null;
  if (flight) {
    const { source, targets, unit } = flight;
    const middle = (axis: "x" | "y") => targets.reduce((sum, target) => sum + target[axis], 0) / targets.length;
    const [dx, dy] = [middle("x") - source.x, middle("y") - source.y];
    const reach = Math.hypot(dx, dy);
    const distance = reach / unit;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    drawing = <>
      <Paints />
      <g transform={`translate(${n(source.x)} ${n(source.y)}) rotate(${n(angle)}) scale(${unit.toFixed(3)})`}
        style={{ "--distance": `${n(distance)}px` } as BoltStyle}>{TRAVEL[effect](distance, missed)}</g>
      {/* The hits stay upright: fire rises, blades fall. They only mirror with the side of the caster. */}
      {targets.map((target, index) => {
        const [y, scale] = AT_FEET.includes(effect) ? [target.feet, unit * target.size] : [target.y, unit];
        return (
          <g key={index} transform={`translate(${n(target.x)} ${n(y)}) scale(${(dx < 0 ? -scale : scale).toFixed(3)} ${scale.toFixed(3)})`}>{HIT[effect]()}</g>
        );
      })}
    </>;
  }
  return (
    <svg ref={anchor} aria-hidden="true" className={styles.bolt} data-spell-layer={effect} data-testid="dungeon-combat-spell-bolt"
      preserveAspectRatio="none" viewBox={`0 0 ${flight?.width ?? 1} ${flight?.height ?? 1}`}>{drawing}</svg>
  );
}
