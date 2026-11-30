import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ENCOUNTER_VISUAL_KEYS } from "../../assets/encounterVisuals";
import { getUndercityBackgroundVisualKey } from "../../assets/undercityVisualManifest";
import {
  DUNGEON_COMBAT_ACTION_EFFECT_DURATION_MS,
  DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS,
  DUNGEON_COMBAT_ACTION_TRAVEL_DURATION_MS,
  DUNGEON_COMBAT_CONTACT_TIMELINE,
  DUNGEON_COMBAT_EFFECT_DURATION_MS,
  DUNGEON_COMBAT_EFFECT_LIMIT,
  DUNGEON_COMBAT_EFFECT_STAGGER_MS,
  DUNGEON_COMBAT_STATUS_MARKER_LIMIT,
  getDungeonCombatEffectDurationMs,
  getDungeonCombatEffectPresentation,
  type DungeonCombatSceneActionEffectView,
  type DungeonCombatSceneActorView,
  type DungeonCombatSceneEffectView,
  type DungeonCombatSceneView,
} from "../../domain/dungeonCombatScene";
import { useEncounterVisualAsset } from "../../hooks/useEncounterVisualAsset";
import { useDungeonCombatEffectStream } from "../../hooks/useDungeonCombatEffectStream";
import styles from "./DungeonCombatScene.module.css";

type SceneStyle = CSSProperties & Record<`--${string}`, string | number>;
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

function VisualAsset({ className, testId, visualKey }: {
  className: string;
  testId?: string;
  visualKey: string;
}) {
  const visual = useEncounterVisualAsset(visualKey);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = visual.url === failedUrl ? null : visual.url;
  const style = {
    "--visual-scale": visual.descriptor.scale,
    "--visual-anchor-x": `${visual.descriptor.anchor.x * 100}%`,
    "--visual-anchor-y": `${visual.descriptor.anchor.y * 100}%`,
    "--visual-pivot-x": `${(visual.descriptor.pivotX ?? visual.descriptor.anchor.x) * 100}%`,
  } as SceneStyle;

  return (
    <div
      className={className}
      data-asset-status={visual.loading ? "loading" : url ? visual.status : "fallback"}
      data-testid={testId}
      data-visual-key={visualKey}
    >
      {url
        ? <img
            alt=""
            className={styles.sprite}
            data-visual-fit={visual.descriptor.fit ?? "contain"}
            draggable={false}
            onError={() => setFailedUrl(url)}
            src={url}
            style={style}
          />
        : <span aria-hidden="true">{visual.descriptor.fallbackGlyph || "?"}</span>}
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
      aria-label={`${actor.name}, ${actor.role}, ${health}, ${stateLabel}${statusSummary}`}
      className={styles.actor}
      data-active={actor.active}
      data-actor-id={actor.id}
      data-state={displayedState}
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
        <div className={styles.idleLayer} data-idle-motion="true">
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
            />)}
          </div>
        </div>
      </div>
      <div className={styles.actorMeta}>
        <span className={styles.actorName}>{actor.name}</span>
        <StatusMarkers actorName={actor.name} markers={actor.statusMarkers} />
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

/** Discreet buff/debuff markers with remaining rounds; hover or focus shows name, effect and duration. */
function StatusMarkers({ actorName, markers }: {
  actorName: string;
  markers: DungeonCombatSceneActorView["statusMarkers"];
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
      setPlacement({ host, x: bounds.left + bounds.width / 2 - stage.left - host.clientLeft,
        y: bounds.bottom - stage.top - host.clientTop });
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
  return (<>
    {effect.contact && <span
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

function actionEffectVisualKey(kind: DungeonCombatSceneActionEffectView["kind"]): string {
  return ENCOUNTER_VISUAL_KEYS.effects[kind];
}

function ActionEffectGlyph({ kind }: { kind: DungeonCombatSceneActionEffectView["kind"] }) {
  return kind === "projectile"
    ? <path className={styles.actionEffectPayloadGlyph} d="M -1.8 -0.7 L 1.8 0 L -1.8 0.7 L -1.05 0 Z" />
    : <circle className={styles.actionEffectPayloadGlyph} cx="0" cy="0" r="1.05" />;
}

function CombatActionEffect({ effect }: { effect: TimedEffect<DungeonCombatSceneActionEffectView>; key?: string }) {
  const deltaX = effect.target.xPercent - effect.source.xPercent;
  const deltaY = effect.target.yPercent - effect.source.yPercent;
  const angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);
  const control = {
    x: effect.source.xPercent + (deltaX * 0.5),
    y: Math.min(effect.source.yPercent, effect.target.yPercent) - Math.min(7, Math.max(2.5, Math.abs(deltaX) * 0.09)),
  };
  const path = `M ${effect.source.xPercent} ${effect.source.yPercent} Q ${control.x} ${control.y} ${effect.target.xPercent} ${effect.target.yPercent}`;
  const midpoint = {
    x: (0.25 * effect.source.xPercent) + (0.5 * control.x) + (0.25 * effect.target.xPercent),
    y: (0.25 * effect.source.yPercent) + (0.5 * control.y) + (0.25 * effect.target.yPercent),
  };
  const timingScale = effect.timingScale;
  const effectDelayMs = effect.delayMs;
  const style = {
    "--effect-delay": `${effectDelayMs}ms`,
    "--effect-impact-delay": `${effectDelayMs + DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS * timingScale}ms`,
    "--combat-impact-delay": `${DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS * timingScale}ms`,
    "--action-effect-duration": `${DUNGEON_COMBAT_ACTION_EFFECT_DURATION_MS * timingScale}ms`,
    "--action-travel-duration": `${DUNGEON_COMBAT_ACTION_TRAVEL_DURATION_MS * timingScale}ms`,
  } as SceneStyle;
  return (
    <g
      data-kind={effect.kind}
      data-source-actor-id={effect.sourceActorId}
      data-target-actor-id={effect.targetActorId}
      data-testid="dungeon-combat-action-effect"
      data-visual-key={actionEffectVisualKey(effect.kind)}
      style={style}
    >
      <path
        className={styles.actionEffectTrail}
        d={path}
        vectorEffect="non-scaling-stroke"
      />
      <g className={styles.actionEffectPayload} data-testid="dungeon-combat-action-payload">
        <g
          className={styles.actionEffectPayloadAnimated}
        >
          <animateMotion
            begin={`${effectDelayMs}ms`}
            dur={`${DUNGEON_COMBAT_ACTION_TRAVEL_DURATION_MS * timingScale}ms`}
            fill="freeze"
            path={path}
            rotate={effect.kind === "projectile" ? "auto" : undefined}
          />
          <ActionEffectGlyph kind={effect.kind} />
        </g>
        <g
          className={styles.actionEffectPayloadStatic}
          transform={`translate(${midpoint.x} ${midpoint.y}) rotate(${angle})`}
        >
          <ActionEffectGlyph kind={effect.kind} />
        </g>
      </g>
      <circle
        className={styles.actionEffectImpact}
        cx={effect.target.xPercent}
        cy={effect.target.yPercent}
        r={0.9}
        vectorEffect="non-scaling-stroke"
      />
    </g>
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
  const streamedEffects = useDungeonCombatEffectStream({
    scopeKey: view.encounterId,
    actionKey: view.actionKey,
    effects: [...view.actionEffects, ...view.effects].map((effect) => ({
      ...effect,
      timingScale,
      delayMs: (("delayMs" in effect ? effect.delayMs : 0) + effect.offset * DUNGEON_COMBAT_EFFECT_STAGGER_MS) * timingScale,
    })),
    animationsEnabled,
    durationMs: DUNGEON_COMBAT_EFFECT_DURATION_MS * timingScale,
    staggerMs: 0,
    limit: DUNGEON_COMBAT_EFFECT_LIMIT,
    clearPrevious: view.actionMode === "entry" || view.actionMode === "result",
  });
  const labelEffects = streamedEffects.filter((effect): effect is TimedEffect<DungeonCombatSceneEffectView> => "label" in effect);
  const actionEffects = streamedEffects.filter((effect): effect is TimedEffect<DungeonCombatSceneActionEffectView> => !("label" in effect));

  return (
    <section
      aria-label="Scène de rencontre"
      className={styles.scene}
      data-action-mode={view.actionMode}
      data-playback-speed={playbackSpeed}
      data-animations={animationsEnabled ? "enabled" : "disabled"}
      data-encounter-kind={kind}
      data-encounter-outcome={view.nonCombatOutcome ?? undefined}
      data-testid="dungeon-combat-scene"
      style={{
        "--timing-scale": timingScale,
        "--combat-action-duration": `${DUNGEON_COMBAT_ACTION_EFFECT_DURATION_MS * timingScale}ms`,
        "--combat-contact-duration": `${DUNGEON_COMBAT_CONTACT_TIMELINE.idleMs * timingScale}ms`,
        "--combat-impact-delay": `${DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS * timingScale}ms`,
        "--combat-travel-duration": `${DUNGEON_COMBAT_ACTION_TRAVEL_DURATION_MS * timingScale}ms`,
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
        {actionEffects.length > 0 && (
          <svg
            aria-hidden="true"
            className={styles.actionEffects}
            preserveAspectRatio="none"
            viewBox="0 0 100 100"
          >
            {actionEffects.map((effect) => (
              <CombatActionEffect effect={effect} key={effect.id} />
            ))}
          </svg>
        )}
        {kind && <>
          <VisualAsset
            className={styles.accessory}
            testId="dungeon-non-combat-accessory"
            visualKey={ENCOUNTER_VISUAL_KEYS.encounters[kind].prop}
          />
          <ul
            aria-label={nonCombatLabels[kind]}
            className={styles.nonCombatSummary}
          >
            {(view.nonCombatDetails ?? [view.actionSummary]).map((detail, index) => (
              <li
                className={styles.nonCombatSummaryItem}
                data-testid="dungeon-non-combat-summary-item"
                key={`${view.actionKey}:summary:${index}`}
                style={{ "--summary-delay": `${index * DUNGEON_COMBAT_EFFECT_STAGGER_MS * timingScale}ms` } as SceneStyle}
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
          </div>
        )}
      </div>
    </section>
  );
}
