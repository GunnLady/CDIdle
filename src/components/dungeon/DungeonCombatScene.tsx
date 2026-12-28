import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ENCOUNTER_VISUAL_KEYS, loadEncounterVisualAsset, peekEncounterVisualAsset } from "../../assets/encounterVisuals";
import { getUndercityBackgroundVisualKey } from "../../assets/undercityVisualManifest";
import {
  DUNGEON_COMBAT_ACTION_EFFECT_DURATION_MS,
  DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS,
  DUNGEON_COMBAT_CONTACT_TIMELINE,
  DUNGEON_COMBAT_EFFECT_DURATION_MS,
  DUNGEON_COMBAT_EFFECT_LIMIT,
  DUNGEON_COMBAT_CONTACT_NUMBER_DELAY_MS,
  DUNGEON_COMBAT_EFFECT_STAGGER_MS,
  DUNGEON_COMBAT_STATUS_MARKER_LIMIT,
  getDungeonCombatEffectDurationMs,
  getDungeonCombatEffectPresentation,
  type DungeonCombatSceneActorView,
  type DungeonCombatSceneEffectView,
  type DungeonCombatSceneView,
} from "../../domain/dungeonCombatScene";
import { isElementalEffect, type SpellCastView } from "../../domain/spellEffect";
import type { StatusEffectCategory } from "../../domain/statusEffectCategory";
import { useEncounterVisualAsset } from "../../hooks/useEncounterVisualAsset";
import { useDungeonCombatEffectStream } from "../../hooks/useDungeonCombatEffectStream";
import { CreatureStrike } from "./CreatureStrike";
import { WeaponStrike } from "./WeaponStrike";
import { AssaultOutline, GroupShield } from "./EnemyIntent";
import { FormChange, formChangeClass } from "./FormChange";
import { SpellBolt } from "./SpellBolt";
import { StaticTrap } from "./StaticTrap";
import { SpellCast } from "./SpellCast";
import { TeamSong } from "./TeamSong";
import { BODY_UNITS, readOutline, useStrikePoint, useVisibleBody, type BodyBox } from "./visibleBody";
import { EnigmaRunes } from "./EnigmaRunes";
import { TRAP_PARTS, TrapBite } from "./TrapDevice";
import { AmbushAttack } from "./AmbushAttack";
import { RITUAL_PARTS, RitualAltar } from "./RitualAltar";
import { NegotiationMerchant } from "./NegotiationMerchant";
import { ObstacleBacklash, ObstacleWall } from "./ObstacleWall";
import { LevelUp } from "./LevelUp";
import { XpGain } from "./XpGain";
import styles from "./DungeonCombatScene.module.css";

type SceneStyle = CSSProperties & Record<`--${string}`, string | number>;
/** Rooms whose device is drawn in several moving parts. */
const DEVICE_PARTS = { trap: TRAP_PARTS, ritual: RITUAL_PARTS } as const;
type TimedEffect<T> = T & { timingScale: number; delayMs: number };

function getBackgroundKey(environment: DungeonCombatSceneView["environment"]): string {
  if (environment === "fallback") return ENCOUNTER_VISUAL_KEYS.fallback.background;
  if (environment === "challenge-chamber") return ENCOUNTER_VISUAL_KEYS.encounters.trap.background;
  if (environment === "rest-chamber") return ENCOUNTER_VISUAL_KEYS.encounters.rest.background;
  if (environment === "treasure-vault") return ENCOUNTER_VISUAL_KEYS.encounters.treasure.background;
  return getUndercityBackgroundVisualKey(environment);
}

const nonCombatLabels = {
  treasure: "Trésor",
  rest: "Repos",
  trap: "Piège",
  enigma: "Énigme",
  ambush: "Embuscade",
  ritual: "Rituel",
  obstacle: "Obstacle",
  negotiation: "Négociation",
} as const satisfies Record<NonNullable<DungeonCombatSceneView["nonCombat"]>, string>;

function actorHealthLabel(actor: DungeonCombatSceneActorView): string {
  if (actor.currentHp === null || actor.maximumHp === null) {
    return actor.team === "heroes" ? "PV historiques du héros inconnus" : "PV historiques inconnus";
  }
  return `${actor.currentHp}/${actor.maximumHp} PV`;
}

function useDelayedPresentationValue<T>(value: T, delayMs: number, animationsEnabled: boolean,
  changes?: ReadonlyArray<{ value: T; delayMs: number }>, timingScale = 1): T {
  const [displayedValue, setDisplayedValue] = useState(value);
  const latestInput = useRef(value);
  const sequence = useRef(0);
  const latestAppliedSequence = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof globalThis.setTimeout>>());

  useEffect(() => {
    if (animationsEnabled && Object.is(latestInput.current, value)) return;
    latestInput.current = value;
    const currentSequence = ++sequence.current;
    if (!animationsEnabled) {
      for (const timer of timers.current) globalThis.clearTimeout(timer);
      timers.current.clear();
    }
    if (!animationsEnabled || delayMs <= 0) {
      latestAppliedSequence.current = currentSequence;
      setDisplayedValue(value);
      return;
    }
    for (const change of changes?.length ? changes : [{ value, delayMs }]) {
      const timeout = globalThis.setTimeout(() => {
        timers.current.delete(timeout);
        if (currentSequence < latestAppliedSequence.current) return;
        latestAppliedSequence.current = currentSequence;
        setDisplayedValue(change.value);
      }, change.delayMs * timingScale);
      timers.current.add(timeout);
    }
  }, [animationsEnabled, changes, delayMs, timingScale, value]);

  useEffect(() => () => {
    for (const timer of timers.current) globalThis.clearTimeout(timer);
    timers.current.clear();
  }, []);

  return displayedValue;
}

function VisualAsset({ className, clip, testId, visualKey, cast, assault, transformedFrom, nextVisualKey, standInVisualKey }: {
  className: string;
  /** Part of the image to draw, when the parts move separately. */
  clip?: string;
  testId?: string;
  visualKey: string;
  /** Cast drawn on the sprite itself, replayed per action: status category or CDI-124 spell. */
  cast?: { category?: StatusEffectCategory; device?: boolean; spell?: SpellCastView; actionKey: string };
  assault?: DungeonCombatSceneActorView["assault"];
  transformedFrom?: string;
  nextVisualKey?: string;
  standInVisualKey?: string;
  key?: string;
}) {
  const requested = useEncounterVisualAsset(visualKey);
  const standIn = requested.loading && standInVisualKey ? peekEncounterVisualAsset(standInVisualKey) : null;
  const visual = standIn ? { ...standIn, loading: true } : requested;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  useEffect(() => {
    if (nextVisualKey) void loadEncounterVisualAsset(nextVisualKey).then(({ url }) => { if (url) new Image().src = url; });
  }, [nextVisualKey]);
  // Natural aspect ratio, needed to size the light layer like a height-fitted sprite (width: auto).
  const [loaded, setLoaded] = useState<{ url: string; ratio: number } | null>(null);
  const url = visual.url === failedUrl ? null : visual.url;
  const fit = visual.descriptor.fit ?? "contain";
  const ratio = loaded && loaded.url === url ? loaded.ratio : null;
  const style = {
    "--visual-scale": visual.descriptor.scale,
    "--visual-anchor-x": `${visual.descriptor.anchor.x * 100}%`,
    "--visual-anchor-y": `${visual.descriptor.anchor.y * 100}%`,
    "--visual-pivot-x": `${(visual.descriptor.pivotX ?? visual.descriptor.anchor.x) * 100}%`,
  } as SceneStyle;
  const castReady = url && cast && (fit === "contain" || ratio) ? cast : null;
  const shield = castReady?.category === "protection" ? "form" : castReady?.category === "vulnerability" && !castReady.device ? "break" : null;
  const heatLayer = (
    <i aria-hidden="true" className={styles.spriteOverlay} data-testid="dungeon-combat-sprite-heat"
      data-visual-fit={fit}
      style={{
        ...style,
        ...(fit === "height" && ratio ? { aspectRatio: String(ratio) } : {}),
        maskImage: `url("${url}")`,
        WebkitMaskImage: `url("${url}")`,
      }} />
  );

  return (
    <div
      className={transformedFrom ? `${className} ${formChangeClass}` : className}
      data-asset-status={visual.loading ? "loading" : url ? visual.status : "fallback"}
      data-testid={testId}
      data-visual-key={visualKey}
    >
      {url
        ? <img
            alt=""
            className={styles.sprite}
            data-visual-fit={fit}
            draggable={false}
            onError={() => setFailedUrl(url)}
            onLoad={(event) => {
              const image = event.currentTarget;
              if (image.naturalHeight) setLoaded({ url, ratio: image.naturalWidth / image.naturalHeight });
              // Read now, so that the first attack does not wait for it.
              readOutline(image);
            }}
            src={url}
            style={clip ? { ...style, clipPath: clip } : style}
          />
        : <span aria-hidden="true">{visual.descriptor.fallbackGlyph || "?"}</span>}
      {transformedFrom && <FormChange from={transformedFrom} placement={style} url={url} />}
      {url && assault && <AssaultOutline motion={assault} fit={fit} spriteStyle={style} url={url} />}
      {castReady?.device && castReady.category === "vulnerability" && (
        <StaticTrap key={castReady.actionKey} spriteLoaded={ratio !== null} />
      )}
      {castReady && shield && (
        <ManaShield key={castReady.actionKey} motion={shield} spriteLoaded={ratio !== null} />
      )}
      {castReady?.spell && (
        <Fragment key={`${castReady.actionKey}:spell`}>
          <SpellCast cast={castReady.spell} spriteLoaded={ratio !== null} spriteUrl={url ?? ""} />
        </Fragment>
      )}
      {url && castReady?.category && !shield && castReady.category !== "vulnerability" && (
        <Fragment key={castReady.actionKey}>
          {heatLayer}
          <div aria-hidden="true" className={styles.castProjection} data-testid="dungeon-combat-cast-projection">
            <img alt="" className={styles.sprite} data-visual-fit={fit} draggable={false} src={url} style={style} />
            {heatLayer}
          </div>
        </Fragment>
      )}
    </div>
  );
}

function ResourceBar(props: {
  actorName: string;
  kind: "health" | "mana";
  percentage: number | null;
  current: number | null;
  maximum: number | null;
  delayMs: number;
}) {
  if (props.percentage === null || props.current === null || props.maximum === null) return null;
  const resource = props.kind === "health" ? "PV" : "PM";
  return (
    <span
      aria-label={`${resource} de ${props.actorName} : ${props.current} sur ${props.maximum}`}
      aria-valuemax={props.maximum}
      aria-valuemin={0}
      aria-valuenow={props.current}
      className={styles.vitalBar}
      data-resource={props.kind}
      role="progressbar"
      style={{ "--resource-delay": `${props.delayMs}ms` } as SceneStyle}
    >
      <span style={{ width: `${props.percentage}%` }} />
    </span>
  );
}

function CombatActor(props: {
  actor: DungeonCombatSceneActorView;
  actionKey: string;
  animationsEnabled: boolean;
  effects: TimedEffect<DungeonCombatSceneEffectView>[];
  timingScale: number;
  key?: string;
}) {
  const { actor } = props;
  const lastSkill = props.effects.filter((effect) => effect.kind === "skill").at(-1);
  const displayedCurrentHp = useDelayedPresentationValue(
    actor.currentHp,
    actor.healthDelayMs,
    props.animationsEnabled,
    actor.healthChanges,
    props.timingScale,
  );
  const displayedState = useDelayedPresentationValue(
    actor.state,
    actor.healthDelayMs,
    props.animationsEnabled,
    undefined,
    props.timingScale,
  );
  const style = {
    "--actor-x": `${actor.standard.xPercent}%`,
    "--actor-y": `${actor.standard.yPercent}%`,
    "--actor-scale": actor.standard.scale,
    "--actor-layer": actor.standard.layer,
    "--actor-zoom-x": `${actor.zoomed.xPercent}%`,
    "--actor-zoom-y": `${actor.zoomed.yPercent}%`,
    "--actor-zoom-scale": actor.zoomed.scale,
    "--actor-idle-duration": `${actor.idleDurationMs}ms`,
    "--actor-idle-delay": `${actor.idleDelayMs}ms`,
    "--actor-meta-offset-y": actor.metaOffsetYPercent,
    "--contact-duration": `${(actor.contact?.durationMs ?? 400) * props.timingScale}ms`,
    "--combo-pulse-duration": `${80 * props.timingScale}ms`,
    "--combo-pulse-delay": `${70 * props.timingScale}ms`,
    "--combo-pulse-count": actor.contact?.contacts.length ?? 1,
    "--contact-reaction-delay": `${(actor.reactionContact?.delayMs ?? 0) * props.timingScale}ms`,
    "--contact-reaction-duration": `${(actor.reactionContact?.intervalMs ?? 150) * props.timingScale}ms`,
    "--contact-reaction-count": actor.reactionContact?.count ?? 1,
  } as SceneStyle;
  const health = actorHealthLabel({ ...actor, currentHp: displayedCurrentHp });
  const stateLabel = displayedState === "ko" ? "KO" : displayedState === "wounded" ? "Blessé" : "Prêt";
  const statusSummary = actor.statusMarkers.length
    ? `, effets : ${actor.statusMarkers.map((marker) => marker.label).join(", ")}`
    : "";

  return (
    <li
      aria-label={`${actor.name}, ${actor.role}, ${health}, ${stateLabel}${actor.intentLabel ? `, ${actor.intentLabel}` : ""}${statusSummary}`}
      className={styles.actor}
      data-active={actor.active}
      data-actor-id={actor.id}
      data-state={displayedState}
      data-level-up={actor.levelReached ? "" : undefined}
      data-xp-gain={actor.xpGained ? "" : undefined}
      data-status-cast={actor.statusCast?.category}
      data-spell-cast={actor.spellCast?.effect}
      data-spell-attack={actor.spellCast?.effect === "smite" || isElementalEffect(actor.spellCast?.effect) ? "" : undefined}
      data-team={actor.team}
      data-visual-pose={actor.visualPose ?? undefined}
      data-testid="dungeon-combat-actor"
      style={style}
    >
      <div
        key={actor.active || actor.reaction !== "none" ? `${actor.id}:${props.actionKey}:motion` : `${actor.id}:idle`}
        className={styles.motionLayer}
        data-motion={actor.motion}
        data-contact-style={actor.contact?.style}
        data-contact-pace={actor.contact?.pace}
        data-contact-count={actor.contact?.contacts.length}
      >
        <div className={styles.idleLayer} data-idle-motion="true" data-empowered={actor.empowered || undefined}>
          <div className={styles.reactionLayer} data-reaction={actor.reaction}
            data-contact-reaction={actor.reactionContact ? actor.reactionContact.count > 1 ? "double" : "single" : undefined}>
            {(actor.hitFlashes ?? []).reduceRight<ReactNode>((sprite, flash, index) => (
              <div key={index} className={styles.hitFlash} data-hit-flash={flash.critical ? "critical" : "normal"}
                style={{ animationDelay: `${flash.delayMs * props.timingScale}ms` }}>
                {sprite}
              </div>
            ), <VisualAsset
              className={styles.visualShell}
              testId="dungeon-combat-visual"
              visualKey={actor.visualKey ?? ENCOUNTER_VISUAL_KEYS.fallback.actor}
              assault={actor.assault}
              transformedFrom={actor.transformedFrom}
              nextVisualKey={actor.nextVisualKey}
              standInVisualKey={actor.standInVisualKey}
              cast={actor.statusCast || actor.spellCast
                ? { category: actor.statusCast?.category, device: actor.statusCast?.device, spell: actor.spellCast, actionKey: props.actionKey } : undefined}
            />)}
          </div>
        </div>
      </div>
      {actor.xpGained && <XpGain key={`${props.actionKey}:xp`} xp={actor.xpGained} />}
      {actor.levelReached && <LevelUp key={`${props.actionKey}:level`} level={actor.levelReached} />}
      {actor.statusCast && (
        <StatusCastSparks key={`${actor.id}:${props.actionKey}:cast`} cast={actor.statusCast}
          timingScale={props.timingScale} />
      )}
      <div className={styles.actorMeta}>
        <span className={styles.actorName}>{actor.name}</span>
        <StatusMarkers actorName={actor.name} markers={actor.statusMarkers} timingScale={props.timingScale} />
        <ResourceBar
          actorName={actor.name}
          current={actor.healthChanges ? displayedCurrentHp : actor.currentHp}
          kind="health"
          maximum={actor.maximumHp}
          percentage={actor.healthChanges && displayedCurrentHp !== null && actor.maximumHp
            ? (displayedCurrentHp / actor.maximumHp) * 100 : actor.healthPercent}
          delayMs={actor.healthChanges ? 0 : actor.healthDelayMs * props.timingScale}
        />
        <div className={styles.manaRow} data-testid="dungeon-combat-mana-row">
          <ResourceBar
            actorName={actor.name}
            current={actor.currentMana}
            kind="mana"
            maximum={actor.maximumMana}
            percentage={actor.manaPercent}
            delayMs={actor.manaDelayMs * props.timingScale}
          />
          <ManaEffects actorName={actor.name}
            effects={props.effects.filter((effect) => effect.kind === "mana-spent" || effect.kind === "recovery-mana")} />
        </div>
        <span className={actor.healthPercent === null ? styles.unknownVital : styles.vitalText}>{health}</span>
      </div>
      {props.effects.filter((effect) => effect.kind !== "mana-spent" && effect.kind !== "recovery-mana"
        && (effect.kind !== "skill" || effect === lastSkill)).map((effect) => (
        <CombatEffect key={effect.id} actorName={actor.name} effect={effect} />
      ))}
    </li>
  );
}

/**
 * HD pixel ellipse on a fine square grid (under 1 px cells in game), drawn
 * once: two bright core rows framed by softer outer and inner rows, crisp at
 * any size.
 */
const PIXEL_RING_GRID = { columns: 116, rows: 20 } as const;
/** Bright core rows and the softer rows framing them. */
const PIXEL_RING_PATHS = (() => {
  const { columns, rows } = PIXEL_RING_GRID;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < columns && y < rows
    && (((x + 0.5 - columns / 2) / (columns / 2)) ** 2) + (((y + 0.5 - rows / 2) / (rows / 2)) ** 2) <= 1;
  // Depth of each inside cell from the outline: 0 on the border, then 1, 2, 3 inward.
  const depth = new Map<string, number>();
  for (let layer = 0; layer < 4; layer += 1) {
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        if (!inside(x, y) || depth.has(`${x},${y}`)) continue;
        const touches = layer === 0
          ? !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)
          : [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([nx, ny]) => depth.get(`${nx},${ny}`) === layer - 1);
        if (touches) depth.set(`${x},${y}`, layer);
      }
    }
  }
  const soft: string[] = [];
  const core: string[] = [];
  for (const [key, layer] of depth) {
    const [x, y] = key.split(",").map(Number);
    const cell = `M${x} ${y}h1v1h-1z`;
    (layer === 0 || layer === 3 ? soft : core).push(cell);
  }
  return { edge: soft.join(""), core: core.join("") };
})();

function PixelRing({ className, delayMs }: { className: string; delayMs?: number; key?: number }) {
  return (
    <svg className={className} viewBox={`0 0 ${PIXEL_RING_GRID.columns} ${PIXEL_RING_GRID.rows}`}
      preserveAspectRatio="none" shapeRendering="crispEdges"
      style={delayMs === undefined ? undefined : { "--ring-delay": `${delayMs}ms` } as SceneStyle}>
      <g className={styles.pixelRingFull}>
        <path className={styles.pixelRingEdge} d={PIXEL_RING_PATHS.edge} />
        <path d={PIXEL_RING_PATHS.core} />
      </g>
    </svg>
  );
}

/** Deterministic variety, no randomness. */
const jitter = (seed: number) => Math.abs(Math.sin(seed * 78.2 + 12.9));
/** The same ring made of current, for artificer devices: three drawings shown in turn. */
const CHARGED_RINGS = [0, 1, 2].map((frame) => {
  const at = (index: number, reach: number) => {
    const angle = (index / 56) * Math.PI * 2;
    // Nearly smooth, with a few sharp jumps.
    const jump = jitter(index * 7 + frame * 31) > 0.8 ? 7 : 1.6;
    return `${(58 + Math.cos(angle) * 55 * reach).toFixed(1)} ${(10 + Math.sin(angle) * 8.5 * reach + (jitter(index * 5 + frame * 13) - 0.5) * jump).toFixed(1)}`;
  };
  const ring = `M${Array.from({ length: 56 }, (_, index) => at(index, 0.98 + jitter(index * 3 + frame * 17) * 0.04)).join("L")}Z`;
  return ring;
});

function ChargedRing({ className, delayMs }: { className: string; delayMs?: number; key?: number }) {
  return (
    <svg className={className} viewBox={`0 0 ${PIXEL_RING_GRID.columns} ${PIXEL_RING_GRID.rows}`} preserveAspectRatio="none"
      style={delayMs === undefined ? undefined : { "--ring-delay": `${delayMs}ms` } as SceneStyle}>
      <g className={styles.pixelRingFull}>
        {CHARGED_RINGS.map((ring, frame) => (
          <g key={frame} className={styles.chargedFrame} style={{ "--frame": frame } as SceneStyle}>
            <path className={styles.chargedGlow} d={ring} />
            <path className={styles.chargedLine} d={ring} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Short discharges beside the body, clear of the rings: x, y in body units, start (ms), side. */
const SIDE_BOLTS: ReadonlyArray<readonly [number, number, number, number]> = [[-3, 74, 120, -1], [103, 60, 240, 1], [-1, 42, 400, -1], [100, 30, 520, 1]];

function SideBolts({ timingScale }: { timingScale: number }) {
  return (
    <svg className={styles.sideBolts} viewBox={`0 0 ${BODY_UNITS.width} ${BODY_UNITS.height}`} preserveAspectRatio="none">
      {SIDE_BOLTS.map(([x, y, delay, side]) => {
        const d = `M${x} ${y}l${side * 5} -4l${side * -2} -5l${side * 7} -5l${side * -1} -6l${side * 5} -7M${x + side * 10} ${y - 14}l${side * 6} 1l${side * 3} -4`;
        return <g key={delay} className={styles.sideBolt} style={{ "--bolt-delay": `${delay * timingScale}ms` } as SceneStyle}>
          <path className={styles.chargedGlow} d={d} /><path className={styles.chargedFork} d={d} />
        </g>;
      })}
    </svg>
  );
}

/** Fixed spark lanes: x offset (% of the actor width), start delay and height share, no randomness. */
const STATUS_CAST_SPARKS: ReadonlyArray<readonly [number, number, number]> = [
  [-30, 0, 0.8], [18, 60, 1], [-8, 120, 0.9], [32, 170, 0.7], [-20, 230, 1], [6, 290, 0.85],
];

function CastSparks({ timingScale }: { timingScale: number }) {
  return (
    <>
      {STATUS_CAST_SPARKS.map(([x, delay, rise], index) => (
        <span key={index} className={styles.statusCastSpark}
          style={{ "--spark-x": `${x}%`, "--spark-delay": `${delay * timingScale}ms`, "--spark-rise": rise } as SceneStyle} />
      ))}
    </>
  );
}

/** Reference cell radius; large bodies get larger cells, not more of them. */
const SHIELD_CELL = 8;

/** Honeycomb shell around the body: one cell per hexagon whose centre lies in the ellipse, and its cracks. */
function manaShieldGeometry(body: BodyBox) {
  const cx = body.left + body.width / 2;
  const cy = ((body.top + body.height / 2) / 100) * BODY_UNITS.height;
  const rx = body.width / 2 + 5;
  const ry = ((body.height / 2) / 100) * BODY_UNITS.height + 7;
  const scale = Math.max(0.9, Math.sqrt(rx * ry) / 42);
  const stepX = SHIELD_CELL * scale * Math.sqrt(3);
  const stepY = SHIELD_CELL * scale * 1.5;
  const columns = Math.ceil(rx / stepX) + 1;
  const rows = Math.ceil(ry / stepY) + 1;
  const impact = { x: cx - rx * 0.3, y: cy - ry * 0.25 };
  const cells = [];
  for (let row = -rows; row <= rows; row += 1) {
    for (let column = -columns; column <= columns; column += 1) {
      const x = cx + (column + (Math.abs(row) % 2) / 2) * stepX;
      const y = cy + row * stepY;
      const rim = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (rim > 1) continue;
      cells.push({
        x, y, rim,
        // Deterministic variety, no randomness.
        noise: Math.abs(Math.sin(row * 12.9 + column * 78.2)),
        away: Math.atan2(y - impact.y, x - impact.x),
        // 0 to 1 from the lower left to the upper right.
        sweep: Math.min(1, Math.max(0, 0.5 + ((x - cx) / rx - (y - cy) / ry) / 2.8)),
        height: Math.min(1, Math.max(0, (cy + ry - y) / (2 * ry))),
      });
    }
  }
  // Seven jagged cracks run from the impact to the rim of the ellipse.
  const cracks = Array.from({ length: 7 }, (_, branch) => {
    const angle = 0.4 + branch * 0.9;
    const end = { x: cx + Math.cos(angle) * rx * 0.94, y: cy + Math.sin(angle) * ry * 0.94 };
    const points = [0, 0.3, 0.55, 0.8, 1].map((share, index) => {
      const side = index === 0 || index === 4 ? 0 : (index % 2 ? 3.4 : -3.4) * (branch % 2 ? 1 : -1);
      return `${(impact.x + (end.x - impact.x) * share - Math.sin(angle) * side).toFixed(1)} ${
        (impact.y + (end.y - impact.y) * share + Math.cos(angle) * side).toFixed(1)}`;
    });
    return `M${points.join("L")}`;
  });
  return { cells, cracks, scale };
}

const HEXAGON = Array.from({ length: 6 }, (_, corner) => {
  const angle = (Math.PI / 3) * corner - Math.PI / 2;
  return `${(Math.cos(angle) * SHIELD_CELL).toFixed(2)} ${(Math.sin(angle) * SHIELD_CELL).toFixed(2)}`;
});
const HEXAGON_PATH = `M${HEXAGON.join("L")}Z`;
/** Three uneven slivers of a cell. */
const SLIVERS = [[0, 1, 2], [2, 3, 4], [4, 5, 0]].map((corners) => (
  `M1.8 -1.2L${corners.map((corner) => HEXAGON[corner]).join("L")}Z`
));

/**
 * One honeycomb mana shield around the visible body, both ways. Protection
 * ("form"): slivers rise, lock into cells from the ground up and light crosses
 * the finished shield. Vulnerability ("break"): the shield cracks, then its
 * slivers drop.
 */
function ManaShield({ motion, spriteLoaded }: { motion: "form" | "break"; spriteLoaded: boolean; key?: string }) {
  const anchor = useRef<SVGSVGElement>(null);
  const body = useVisibleBody(anchor, spriteLoaded);
  const { cells, cracks, scale } = manaShieldGeometry(body);
  return (
    <svg ref={anchor} aria-hidden="true" className={styles.manaShield} data-motion={motion}
      data-testid="dungeon-combat-mana-shield" preserveAspectRatio="none"
      viewBox={`0 0 ${BODY_UNITS.width} ${BODY_UNITS.height}`}>
      {cells.map((cell, index) => (
        <g key={index} transform={`translate(${cell.x.toFixed(2)} ${cell.y.toFixed(2)}) scale(${scale.toFixed(2)})`} style={{
          "--cell-rim": (0.06 + 0.4 * cell.rim ** 3).toFixed(2),
          "--cell-at": (motion === "form"
            ? 0.02 + 0.26 * cell.height + 0.08 * cell.noise
            : 0.36 + 0.14 * cell.height + 0.1 * cell.noise).toFixed(3),
          "--cell-sweep": cell.sweep.toFixed(2),
        } as SceneStyle}>
          <path className={styles.manaCell} d={HEXAGON_PATH} />
          {SLIVERS.map((d, sliver) => {
            const push = 7 + ((cell.noise * 7 + sliver * 0.37) % 1) * 17;
            const angle = cell.away + (sliver - 1) * 0.5;
            return <path key={d} className={styles.manaSliver} d={d} style={{
              "--cell-x": `${(Math.cos(angle) * push).toFixed(1)}px`,
              "--cell-y": `${(Math.sin(angle) * push).toFixed(1)}px`,
              "--cell-fall": `${(22 + ((cell.noise * 5 + sliver * 0.41) % 1) * 26).toFixed(1)}px`,
              "--cell-size": (0.45 + ((cell.noise * 11 + sliver * 0.53) % 1) * 0.65).toFixed(2),
              "--cell-spin": `${Math.round((((cell.noise * 3 + sliver * 0.29) % 1) - 0.5) * 300)}deg`,
            } as SceneStyle} />;
          })}
        </g>
      ))}
      {motion === "break" && cracks.map((d) => <path key={d} className={styles.manaCrack} d={d} pathLength={1} />)}
    </svg>
  );
}

/** Rings and sparks, rising for power; the stylesheet turns them downward for weakness. */
function RingCast({ charged = false, timingScale }: { charged?: boolean; timingScale: number }) {
  const Ring = charged ? ChargedRing : PixelRing;
  return (
    <>
      <Ring className={styles.statusCastGround} />
      {[0, 140, 280].map((delay) => (
        <Ring key={delay} className={styles.statusCastRing} delayMs={delay * timingScale} />
      ))}
      {charged ? <SideBolts timingScale={timingScale} /> : <CastSparks timingScale={timingScale} />}
    </>
  );
}

function StatusCastRendering({ category, charged, timingScale }: { category: StatusEffectCategory; charged?: boolean; timingScale: number }) {
  switch (category) {
    case "protection":
    case "vulnerability": return null; // The mana shield wraps the sprite (VisualAsset cast).
    case "taunt": return <CastSparks timingScale={timingScale} />; // Embers; the rest plays on the sprite (VisualAsset cast).
    case "power":
    case "weakness": return <RingCast charged={charged} timingScale={timingScale} />;
  }
}

/** Category rendering on each target of the cast. */
function StatusCastSparks({ cast, timingScale }: {
  cast: NonNullable<DungeonCombatSceneActorView["statusCast"]>;
  timingScale: number;
  key?: string;
}) {
  return (
    <span aria-hidden="true" className={styles.statusCastFx} data-category={cast.category}
      data-testid="dungeon-combat-status-cast"
      style={{ "--status-cast-delay": `${cast.delayMs * timingScale}ms` } as SceneStyle}>
      <StatusCastRendering category={cast.category} charged={cast.device} timingScale={timingScale} />
    </span>
  );
}

/** Discreet buff/debuff markers with remaining rounds; hover or focus shows name, effect and duration. */
function StatusMarkers({ actorName, markers, timingScale }: {
  actorName: string;
  markers: DungeonCombatSceneActorView["statusMarkers"];
  timingScale: number;
}) {
  const tooltipIdPrefix = useId();
  if (markers.length === 0) return null;
  const shown = markers.slice(0, DUNGEON_COMBAT_STATUS_MARKER_LIMIT);
  const hidden = markers.slice(DUNGEON_COMBAT_STATUS_MARKER_LIMIT);
  const hiddenLabel = hidden.map((marker) => marker.label).join(", ");
  return (
    <span className={styles.statusMarkers} role="list" aria-label={`Effets actifs sur ${actorName}`}
      data-testid="dungeon-combat-status-markers">
      {shown.map((marker, index) => {
        const tooltipId = `${tooltipIdPrefix}-${index}`;
        return (
          <span key={marker.id} className={styles.statusMarker} role="listitem" data-polarity={marker.polarity}
            data-category={marker.category ?? undefined}
            data-fresh={marker.appearDelayMs !== undefined ? "true" : undefined}
            style={marker.appearDelayMs !== undefined
              ? { "--marker-delay": `${marker.appearDelayMs * timingScale}ms` } as SceneStyle
              : undefined}
            aria-label={marker.label} aria-describedby={tooltipId} tabIndex={0}>
            <span aria-hidden="true">{marker.polarity === "buff" ? "▲" : "▼"}</span>
            <span className={styles.statusRounds} aria-hidden="true">{marker.remainingRounds}</span>
            <span id={tooltipId} className={styles.statusTooltip} role="tooltip">
              <strong>{marker.name}</strong>
              <span>{marker.kindLabel}{marker.effectSummary ? ` · ${marker.effectSummary}` : ""}</span>
              <span>{marker.roundsLabel}</span>
            </span>
          </span>
        );
      })}
      {hidden.length > 0 && (
        <span className={styles.statusMarker} role="listitem" data-polarity="more"
          aria-label={hiddenLabel} tabIndex={0}>
          +{hidden.length}
          <span className={styles.statusTooltip} aria-hidden="true">
            {hidden.map((marker) => <span key={marker.id}>{marker.label}</span>)}
          </span>
        </span>
      )}
    </span>
  );
}

/** Room taken by a mana number and its short fall, in pixels. */
const MANA_NUMBER_HEIGHT = 22;

/** From the gauges to the middle of the number, when it stands beside them. */
const MANA_NUMBER_SIDE = 28;

/** Keep resource changes above sprites, anchored below their owner's gauges. */
function ManaEffects({ actorName, effects }: {
  actorName: string;
  effects: TimedEffect<DungeonCombatSceneEffectView>[];
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [placement, setPlacement] = useState<{ host: HTMLElement; x: number; y: number } | null>(null);
  const active = effects.length > 0;
  useLayoutEffect(() => {
    if (!active) return;
    const row = anchor.current?.parentElement;
    const gauges = row?.parentElement;
    const host = row?.closest<HTMLElement>('[data-testid="dungeon-combat-stage"]');
    if (!row || !gauges || !host) return;
    const update = () => {
      const bounds = gauges.getBoundingClientRect();
      const stage = host.getBoundingClientRect();
      // Below the gauges, or beside them for the lowest actor: never outside the stage (CDI-104).
      const below = bounds.bottom + MANA_NUMBER_HEIGHT <= stage.bottom;
      setPlacement({ host, x: (below ? bounds.left + bounds.width / 2 : bounds.right + MANA_NUMBER_SIDE) - stage.left - host.clientLeft,
        y: (below ? bounds.bottom : bounds.bottom - MANA_NUMBER_HEIGHT) - stage.top - host.clientTop });
    };
    update();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(host);
    observer?.observe(gauges);
    window.addEventListener("resize", update);
    return () => { observer?.disconnect(); window.removeEventListener("resize", update); };
  }, [active]);
  return <>
    <span ref={anchor} />
    {active && placement && createPortal(
      <div className={styles.manaOverlay} data-testid="dungeon-combat-mana-effects"
        style={{ left: placement.x, top: placement.y }}>
        {effects.map((effect) => <CombatEffect key={effect.id} actorName={actorName} effect={effect} />)}
      </div>, placement.host)}
  </>;
}

function CombatEffect({ actorName, effect }: {
  actorName: string;
  effect: TimedEffect<DungeonCombatSceneEffectView>;
  key?: string;
}) {
  const presentation = getDungeonCombatEffectPresentation(effect);
  const comboLane = effect.contact?.pace === "combo" ? effect.lane ?? 0 : null;
  const row = comboLane === null ? effect.lane ?? 0 : Math.floor(comboLane / 3);
  const style = {
    "--effect-delay": `${effect.delayMs}ms`,
    "--effect-duration": `${getDungeonCombatEffectDurationMs(effect.kind) * effect.timingScale}ms`,
    "--effect-static-y": `${(comboLane === null ? effect.lane ?? effect.offset : row) * 3.8}rem`,
    "--effect-lane-y": `${row * -3.8}rem`,
    ...(comboLane !== null ? { "--effect-origin-x": `calc(50% + ${(comboLane % 3 - 1) * 4.8}rem)` } : {}),
  } as SceneStyle;
  const mark = useRef<HTMLSpanElement>(null);
  useStrikePoint(mark, 0.35);
  return (<>
    {effect.contact?.creature ? <CreatureStrike
      attack={effect.contact.creature}
      delayMs={effect.contact.delayMs}
      empowered={effect.contact.empowered}
      targetActorId={effect.targetActorId}
      timingScale={effect.timingScale}
    /> : effect.contact?.strike ? <WeaponStrike
      strike={effect.contact.strike}
      contactStyle={effect.contact.style}
      critical={effect.kind === "critical"}
      delayMs={effect.contact.delayMs}
      size={effect.contact.size}
      targetActorId={effect.targetActorId}
      timingScale={effect.timingScale}
    /> : effect.contact && <span
      ref={mark}
      aria-hidden="true"
      className={styles.contactMark}
      data-contact-style={effect.contact.style}
      data-slash-pace={effect.contact.pace}
      data-critical={effect.kind === "critical"}
      data-reverse={effect.contact.reverse}
      data-combo-hit={comboLane ?? undefined}
      data-testid="dungeon-contact-mark"
      data-target-actor-id={effect.targetActorId}
      style={{ "--timing-scale": effect.timingScale, "--contact-delay": `${effect.contact.delayMs * effect.timingScale}ms` } as SceneStyle}
    />}
    <output
      aria-label={`${presentation.accessibleLabel}, ${actorName}`}
      className={effect.kind === "skill" ? styles.skillName : styles.effect}
      data-kind={effect.kind}
      data-target-actor-id={effect.targetActorId}
      data-testid="dungeon-combat-effect"
      data-visual-key={ENCOUNTER_VISUAL_KEYS.effects.physicalImpact}
      style={style}
    >
      {presentation.marker && <span aria-hidden="true" className={styles.effectMarker}>{presentation.marker}</span>}
      {presentation.icon && <span aria-hidden="true" className={styles.effectIcon}>{presentation.icon}</span>}
      <span data-effect-value="true">{presentation.text}</span>
    </output>
    </>
  );
}

export default function DungeonCombatScene({
  view,
  animationsEnabled = true,
  playbackSpeed = 1,
}: {
  view: DungeonCombatSceneView;
  animationsEnabled?: boolean;
  playbackSpeed?: 1 | 2;
}) {
  const timingScale = 2 / playbackSpeed;
  const backgroundKey = getBackgroundKey(view.environment);
  const background = useEncounterVisualAsset(backgroundKey);
  const resultLabel = view.result === "victory" ? "Victoire" : view.result === "defeat" ? "Défaite" : null;
  const kind = view.nonCombat;
  const timedEffects = useDungeonCombatEffectStream({
    scopeKey: view.encounterId,
    actionKey: view.actionKey,
    effects: view.effects.map((effect) => ({
      ...effect,
      timingScale,
      delayMs: (effect.delayMs + (effect.contact ? DUNGEON_COMBAT_CONTACT_NUMBER_DELAY_MS : 0)
        + effect.offset * DUNGEON_COMBAT_EFFECT_STAGGER_MS) * timingScale,
    })),
    animationsEnabled,
    durationMs: DUNGEON_COMBAT_EFFECT_DURATION_MS * timingScale,
    staggerMs: 0,
    limit: DUNGEON_COMBAT_EFFECT_LIMIT,
    clearPrevious: view.actionMode === "entry" || view.actionMode === "result",
  });
  // One skill name at a time: a new one replaces the former (CDI-104).
  const announced = view.effects.find((effect) => effect.kind === "skill");
  const labelEffects = timedEffects.filter((effect) => effect.kind !== "skill" || !announced || effect.id === announced.id);
  const boltCast = view.actors.map((actor) => actor.spellCast).find((cast) => isElementalEffect(cast?.effect));

  return (
    <section
      aria-label="Scène de rencontre"
      className={styles.scene}
      data-action-mode={view.actionMode}
      data-playback-speed={playbackSpeed}
      data-animations={animationsEnabled ? "enabled" : "disabled"}
      data-encounter-kind={kind}
      data-trap-phase={view.trapPhase}
      data-ambush-phase={view.ambushPhase}
      data-ritual-phase={view.ritualPhase}
      data-ritual-settled={view.ritualSettled || undefined}
      data-obstacle-phase={view.obstaclePhase}
      data-negotiation-phase={view.negotiationPhase}
      data-negotiation-loss={view.negotiationLoss || undefined}
      data-encounter-outcome={view.nonCombatOutcome ?? undefined}
      data-testid="dungeon-combat-scene"
      style={{
        "--timing-scale": timingScale,
        "--combat-action-duration": `${DUNGEON_COMBAT_ACTION_EFFECT_DURATION_MS * timingScale}ms`,
        "--combat-contact-duration": `${DUNGEON_COMBAT_CONTACT_TIMELINE.idleMs * timingScale}ms`,
        "--combat-impact-delay": `${DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS * timingScale}ms`,
      } as SceneStyle}
      tabIndex={0}
    >
      <p aria-live="polite" className="sr-only">{view.actionSummary}</p>
      <div
        className={styles.stage}
        data-asset-status={background.loading ? "loading" : background.status}
        data-testid="dungeon-combat-stage"
        style={{ "--stage-art": background.url ? `url("${background.url}")` : "none" } as SceneStyle}
      >
        <ol className="m-0 list-none p-0" aria-label="Acteurs présents">
          {view.actors.map((actor) => <CombatActor
            key={actor.id}
            actionKey={view.actionKey}
            actor={actor}
            timingScale={timingScale}
            animationsEnabled={animationsEnabled}
            effects={labelEffects.filter((effect) => effect.targetActorId === actor.id)}
          />)}
        </ol>
        {view.groupShield && <GroupShield motion={view.groupShield} />}
        {view.actors.some((actor) => actor.spellCast?.effect === "heal-song") && (
          <TeamSong key={`${view.actionKey}:song`} />
        )}
        {boltCast && isElementalEffect(boltCast.effect) && (
          <SpellBolt key={`${view.actionKey}:bolt`} effect={boltCast.effect} missed={boltCast.missed} />
        )}
        {view.enigmaPhase && <EnigmaRunes phase={view.enigmaPhase} />}
        {view.trapPhase === "strike" && !view.trapSettled && <TrapBite />}
        {view.ambushPhase && <AmbushAttack phase={view.ambushPhase} />}
        {view.ritualPhase && <RitualAltar phase={view.ritualPhase} settled={view.ritualSettled} />}
        {(kind === "trap" || kind === "ritual") && DEVICE_PARTS[kind].map((part) => (
          <VisualAsset
            key={part.id}
            className={`${styles.accessory} ${part.className}`}
            clip={part.clip}
            testId={part.id === "base" ? "dungeon-non-combat-accessory" : undefined}
            visualKey={ENCOUNTER_VISUAL_KEYS.encounters[kind].prop}
          />
        ))}
        {kind === "obstacle" && (
          <div className={styles.accessory} data-testid="dungeon-non-combat-accessory" data-visual-key={ENCOUNTER_VISUAL_KEYS.encounters.obstacle.prop}>
            <ObstacleWall phase={view.obstaclePhase} settled={view.obstacleSettled} />
          </div>
        )}
        {kind === "negotiation" && (
          <div className={styles.accessory} data-testid="dungeon-non-combat-accessory" data-visual-key={ENCOUNTER_VISUAL_KEYS.encounters.negotiation.prop}>
            <NegotiationMerchant phase={view.negotiationPhase} settled={view.negotiationSettled} loss={view.negotiationLoss} />
          </div>
        )}
        {view.obstaclePhase === "strike" && !view.obstacleSettled && <ObstacleBacklash />}
        {kind && <>
          {kind !== "trap" && kind !== "ambush" && kind !== "ritual" && kind !== "obstacle" && kind !== "negotiation" && <VisualAsset
            className={styles.accessory}
            testId="dungeon-non-combat-accessory"
            visualKey={view.treasureGold ? ENCOUNTER_VISUAL_KEYS.encounters.treasure.propWithGold : ENCOUNTER_VISUAL_KEYS.encounters[kind].prop}
          />}
          <ul
            aria-label={nonCombatLabels[kind]}
            className={styles.nonCombatSummary}
          >
            {(view.nonCombatDetails ?? [view.actionSummary]).map((detail, index) => (
              <li
                className={styles.nonCombatSummaryItem}
                data-testid="dungeon-non-combat-summary-item"
                key={`${view.encounterId}:${index}:${detail}`}
              >
                {detail}
              </li>
            ))}
          </ul>
        </>}
        {!kind && view.neutralNotice && (
          <p className={styles.neutralNotice} data-testid="dungeon-combat-neutral-action">
            Action avancée fidèle au journal.
          </p>
        )}
        {!kind && resultLabel && view.actionMode === "result" && (
          <div className={styles.result} data-result={view.result} data-testid="dungeon-combat-result">
            <strong>{resultLabel}</strong>
            {view.resultRewards && <ul aria-label="Butin" className={styles.resultRewards} data-testid="dungeon-combat-rewards">
              {view.resultRewards.map((reward) => <li key={reward}>{reward}</li>)}
            </ul>}
          </div>
        )}
      </div>
    </section>
  );
}
