import { UNDERCITY_ZONES, type UndercityZoneId } from "../../shared/domain/undercity";
import { FORGE_MATERIALS } from "../../shared/domain/game-calculations";
import { getItemById } from "../../shared/domain/items/items";
import { getSkillById } from "../../shared/data/skills";
import { modifiersSummary } from "./heroSkillPresentation";
import {
  skillStatusEffectCategory,
  type StatusEffectCategory,
} from "./statusEffectCategory";
import { createSpellCastView, getSpellEffect, isDeviceStatus, isShotEffect, type SpellCastView } from "./spellEffect";
import type { DungeonChallengeKind } from "../../shared/domain/dungeon-challenges";
import {
  DUNGEON_SCENE_ENEMY_LIMIT,
  DUNGEON_SCENE_HERO_LIMIT,
  getDungeonSceneSlot,
  type DungeonSceneSlot,
} from "./dungeonSceneLayout";
import type {
  EncounterSceneActiveEffect,
  EncounterSceneActor,
  EncounterSceneEffectPolarity,
  EncounterSceneImpact,
  EncounterSceneResult,
  EncounterSceneReward,
  EncounterSceneState,
  EncounterSceneStep,
  EncounterSceneTeam,
} from "./encounterSceneProjection";
import {
  getDungeonCombatActionProfile,
  type DungeonCombatActionProfile,
} from "./dungeonCombatActionProfile";
import {
  getHeroPortraitPoseVisualKey,
  parseHeroPortraitCacheKey,
  type HeroPortraitPose,
} from "./heroPortrait";
import { getDungeonContactProfile, type DungeonContactProfile, type DungeonContactStyle } from "./dungeonContactProfile";

export const DUNGEON_COMBAT_EFFECT_LIMIT = 16;
export const DUNGEON_COMBAT_EFFECT_STAGGER_MS = 600;
export const DUNGEON_COMBAT_EFFECT_DURATION_MS = 1_300;
// Base durations at ×2. Keep announcements readable, but clear result numbers
// before the next independent impact (Normal doubles these durations).
export function getDungeonCombatEffectDurationMs(kind: DungeonCombatEffectKind): number {
  return kind === "skill" ? DUNGEON_COMBAT_EFFECT_DURATION_MS : kind === "critical" ? 500 : 400;
}
/** The number follows its blow, once the mark can be seen (CDI-104). */
export const DUNGEON_COMBAT_CONTACT_NUMBER_DELAY_MS = 35;
export const DUNGEON_COMBAT_ACTION_EFFECT_DURATION_MS = 720;
export const DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS = 430;
/** Status cast by category (CDI-125): every recorded target reacts at once, after the cast gesture starts. */
export const DUNGEON_COMBAT_STATUS_CAST_TARGET_DELAY_MS = 150;
/** The marker takes over while the cast fades on its target. */
export const DUNGEON_COMBAT_STATUS_CAST_MARKER_DELAY_MS = 700;
export const DUNGEON_COMBAT_CONTACT_TIMELINE = {
  prepareMs: 0,
  releaseMs: 72,
  contactMs: 160,
  recoverMs: 248,
  idleMs: 400,
} as const;
export const DUNGEON_COMBAT_MELEE_IMPACT_DELAY_MS = DUNGEON_COMBAT_CONTACT_TIMELINE.contactMs;

export type DungeonCombatActionMode = "entry" | "idle" | DungeonCombatActionProfile | "result";
export type DungeonCombatActorMotion = "enter" | "idle" | "melee" | "ranged" | "cast" | "focus";
export type DungeonCombatActorReaction = "none" | "impact" | "dodge" | "ko";
export type DungeonCombatEffectKind =
  | "skill"
  | "damage"
  | "critical"
  | "dodge"
  | "defeat"
  | "recovery-health"
  | "recovery-mana"
  | "mana-spent"
  | "revival";

/** Compact visual text; keep the complete label for accessible resource totals. */
export function getDungeonCombatEffectPresentation(effect: Pick<DungeonCombatSceneEffectView, "kind" | "label">) {
  const resource = effect.kind === "mana-spent" || effect.kind === "recovery-mana" || effect.kind === "recovery-health";
  return {
    text: resource ? effect.label.replace(/^(?:PV|PM) /, "").split(" · ")[0] : effect.label,
    accessibleLabel: effect.kind === "critical" ? `Critique ${effect.label}` : effect.label,
    marker: effect.kind === "critical" ? "CRIT" : null,
    icon: effect.kind === "dodge" ? "↗" : effect.kind === "revival" ? "↑" : null,
  };
}

/** Action modes whose effect travels from the caster before reaching its targets. */
const TRAVEL_ACTION_MODES: readonly DungeonCombatActionMode[] = [
  "projectile", "magic", "healing", "support",
];

/** Discreet marker for a buff or debuff active on an actor at the projected instant. */
export interface DungeonCombatStatusMarkerView {
  id: string;
  polarity: EncounterSceneEffectPolarity;
  /** Effect category read from the skill modifiers; null when the skill is unknown. */
  category: StatusEffectCategory | null;
  /** Accessible one-line summary: "Compétence (bonus, N tours)". */
  label: string;
  name: string;
  kindLabel: "Bonus" | "Malus";
  /** What the effect does, from the skill catalogue modifiers, else its description. */
  effectSummary: string | null;
  remainingRounds: number;
  roundsLabel: string;
  /** Set when the active step applies this effect: the marker waits for the effect to land. */
  appearDelayMs?: number;
}

/** Buff/debuff casts without a family gesture yet (CDI-121/123/124/125). */
const STATUS_EFFECT_EVENT_TYPES: readonly string[] = ["hero.skill.buff", "hero.skill.debuff"];

/** A buff or debuff landing on a recorded target during the active step. */
export interface DungeonCombatStatusCastView {
  category: StatusEffectCategory;
  delayMs: number;
  /** Set off by an artificer device. */
  device?: boolean;
}

/**
 * Red outline of an enemy during its round of assault (CDI-126): it closes in
 * when the round is announced, stays lit for the whole round, then goes out.
 */
export type DungeonCombatAssault = "start" | "hold" | "end";

/** Shield of a protected enemy group: standing, coming apart, or gone with its last member. */
export type DungeonCombatGroupShield = "form" | "break" | "off";

/** Extra size of the usual attack during a round of assault. */
const ASSAULT_SCALE = 1.25;

/** Markers shown per actor; the accessible summary still names every effect. */
export const DUNGEON_COMBAT_STATUS_MARKER_LIMIT = 4;

export interface DungeonCombatSceneActorView {
  id: string;
  team: EncounterSceneTeam;
  name: string;
  role: string;
  visualKey: string | null;
  visualPose: HeroPortraitPose | null;
  currentHp: number | null;
  maximumHp: number | null;
  healthPercent: number | null;
  currentMana: number | null;
  maximumMana: number | null;
  manaPercent: number | null;
  healthDelayMs: number;
  manaDelayMs: number;
  state: "ready" | "wounded" | "ko";
  active: boolean;
  motion: DungeonCombatActorMotion;
  contact?: DungeonContactProfile;
  healthChanges?: Array<{ value: number; delayMs: number }>;
  reactionContact?: { delayMs: number; count: number; intervalMs: number };
  hitFlashes?: Array<{ delayMs: number; critical: boolean }>;
  reaction: DungeonCombatActorReaction;
  idleDurationMs: number;
  idleDelayMs: number;
  metaOffsetYPercent: number;
  statusMarkers: DungeonCombatStatusMarkerView[];
  statusCast?: DungeonCombatStatusCastView;
  /** CDI-124 spell drawn on this recorded target. */
  spellCast?: SpellCastView;
  assault?: DungeonCombatAssault;
  /** Change of form played by this step, from this former sprite (CDI-127). */
  transformedFrom?: string;
  /** Sprite this enemy may still take, loaded ahead so that the change never waits. */
  nextVisualKey?: string;
  /** Stance just left by a hero, shown until the new one is loaded. */
  standInVisualKey?: string;
  /** Level just reached, celebrated on this hero (CDI-161). */
  levelReached?: number;
  /** Experience just won, shown for the whole team at once (CDI-104). */
  xpGained?: number;
  /** The enemy attacks during its round of assault. */
  empowered?: boolean;
  /** Intention of the round, for the accessible summary. */
  intentLabel?: string;
  standard: DungeonSceneSlot;
  zoomed: DungeonSceneSlot;
}

export interface DungeonCombatSceneEffectView {
  id: string;
  targetActorId: string;
  kind: DungeonCombatEffectKind;
  label: string;
  offset: number;
  delayMs: number;
  lane?: number;
  contact?: { style: DungeonContactStyle; delayMs: number; reverse: boolean; pace: DungeonContactProfile["pace"]; size?: number; creature?: DungeonContactProfile["creature"]; strike?: DungeonContactProfile["strike"]; empowered?: boolean };
}

export interface DungeonCombatSceneView {
  encounterId: string;
  actionKey: string;
  actionMode: DungeonCombatActionMode;
  /** Neutral fallback text; buff/debuff casts rely on their status markers instead. */
  neutralNotice: boolean;
  actionSummary: string;
  environment: UndercityZoneId | "treasure-vault" | "rest-chamber" | "challenge-chamber" | "fallback";
  actors: DungeonCombatSceneActorView[];
  effects: DungeonCombatSceneEffectView[];
  result: EncounterSceneResult | null;
  groupShield?: DungeonCombatGroupShield;
  nonCombat?: "treasure" | "rest" | DungeonChallengeKind;
  nonCombatOutcome?: EncounterSceneResult | null;
  /** What the riddle device does during this step (CDI-129). */
  enigmaPhase?: "attempt" | "solved" | "failed" | "release" | "backlash";
  /** What the trap does during this step (CDI-115). */
  trapPhase?: "attempt" | "solved" | "failed" | "release" | "strike";
  /** CDI-130: what the ambush is doing, while it plays. */
  ambushPhase?: "attempt" | "solved" | "failed" | "release" | "strike";
  /** CDI-131: what the altar of the ritual is doing; settled once the room is finished. */
  ritualPhase?: "attempt" | "solved" | "failed" | "release" | "drain";
  ritualSettled?: boolean;
  /** CDI-132: what the obstacle is doing; settled once the room is finished. */
  obstaclePhase?: "attempt" | "solved" | "failed" | "release" | "strike";
  obstacleSettled?: boolean;
  /** CDI-133: where the deal stands; settled once the room is finished. */
  negotiationPhase?: "attempt" | "solved" | "failed" | "release" | "strike";
  negotiationSettled?: boolean;
  /** Gold really leaves with a refused deal; an empty purse loses nothing. */
  negotiationLoss?: boolean;
  /** The room is finished: the trap keeps its state without replaying its effects. */
  trapSettled?: boolean;
  nonCombatDetails?: string[];
  /** Gold and loot won by the fight, under its result (CDI-104). */
  resultRewards?: string[];
  /** The chest of this room gives gold: coins lie in it from the start (CDI-134). */
  treasureGold?: boolean;
}

export interface DungeonCombatEnemyRole {
  id: string;
  role?: string;
}

const ENTRY_EVENT_TYPES = ["combat.start", "encounter.started"];

let undercityZoneByBlueprintId: Map<string, UndercityZoneId> | null = null;

function getUndercityEnvironment(contentKey: string | null): UndercityZoneId | null {
  if (!contentKey) return null;
  if (!undercityZoneByBlueprintId) {
    undercityZoneByBlueprintId = new Map(UNDERCITY_ZONES.flatMap((zone) => (
      [...zone.encounters, zone.elite, zone.boss].map((blueprint) => [blueprint.id, zone.id])
    )));
  }
  return undercityZoneByBlueprintId.get(contentKey.split(":", 1)[0]) ?? null;
}

const idleRhythms = {
  heroes: [
    [3_400, -600],
    [3_700, -1_900],
    [3_200, -1_200],
    [3_900, -2_800],
  ],
  enemies: [
    [3_600, -2_400],
    [3_250, -900],
    [3_850, -1_700],
  ],
} as const;

function percentage(current: number | null, maximum: number | null): number | null {
  if (current === null || maximum === null || maximum <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((current / maximum) * 100)));
}

function heroRole(actor: EncounterSceneActor): string {
  const classType = actor.visualKey?.split("_")[0]?.trim();
  return classType || "Héros";
}

export function actorVisualKey(actor: EncounterSceneActor, pose: HeroPortraitPose | null): string | null {
  if (actor.team === "heroes") {
    if (!actor.visualKey || !pose) return actor.visualKey;
    const identity = parseHeroPortraitCacheKey(actor.visualKey);
    return identity
      ? getHeroPortraitPoseVisualKey(identity.classType, identity.gender, identity.variant, pose)
      : actor.visualKey;
  }
  return actor.contentKey
    ? `undercity:${actor.contentKey}${actor.visualVariant ? `:${actor.visualVariant}` : ""}`
    : null;
}

function heroVisualPose(mode: DungeonCombatActionMode): HeroPortraitPose {
  return mode === "result" ? "neutral" : "combat_idle";
}

const actorPositionOffsets: Readonly<Record<string, { xPercent: number; yPercent: number }>> = {
  "pipe-slime:a": { xPercent: 5, yPercent: 0 },
  "colossal-rat:a": { xPercent: 5, yPercent: 0 },
  "sewer-warden:a": { xPercent: -2, yPercent: 0 },
  "vermin-mother:a": { xPercent: 10, yPercent: 0 },
};

const actorStandardPositionOffsets: Readonly<Record<string, { xPercent: number; yPercent: number }>> = {
  "hound-handler:a": { xPercent: -4, yPercent: 0 },
  "smuggler-captain:a": { xPercent: -2, yPercent: 1 },
  "smuggler-captain:b": { xPercent: -1, yPercent: 0 },
  "smuggler-captain:c": { xPercent: 0, yPercent: -1 },
  "tribute-collector:a": { xPercent: -2, yPercent: 1 },
  "tribute-collector:b": { xPercent: -1, yPercent: 0 },
  "tribute-collector:c": { xPercent: 0, yPercent: -1 },
  "water-parasites:a": { xPercent: -1, yPercent: 2 },
  "water-parasites:b": { xPercent: 1, yPercent: 5 },
  "water-parasites:c": { xPercent: 5, yPercent: 1 },
  "reservoir-slime:a": { xPercent: 0, yPercent: 4 },
  "refuge-warden:a": { xPercent: 0, yPercent: 4 },
  "cistern-leeches:a": { xPercent: -1, yPercent: 4 },
  "cistern-leeches:b": { xPercent: 0, yPercent: 10 },
  "valve-sentinel:a": { xPercent: 0, yPercent: 3 },
  "valve-sentinel:b": { xPercent: 2, yPercent: 5 },
  "dead-water-warden:a": { xPercent: 0, yPercent: 2 },
  "bastion-defenders:b": { xPercent: 0, yPercent: -3 },
  "bastion-defenders:c": { xPercent: 1, yPercent: 0 },
  "barricade-warden:b": { xPercent: -1, yPercent: -1 },
  "outcast-standard-bearer:a": { xPercent: -2, yPercent: 0 },
  "outcast-standard-bearer:b": { xPercent: 0, yPercent: -1 },
  "court-guard:a": { xPercent: -1, yPercent: 0 },
  "court-guard:b": { xPercent: -1, yPercent: -1 },
  "court-vermin:a": { xPercent: -1, yPercent: 1 },
  "chamberlain-escort:a": { xPercent: -2, yPercent: 0 },
  "chamberlain-escort:b": { xPercent: -1, yPercent: -1 },
  "king-herald:a": { xPercent: -2, yPercent: 0 },
  "king-herald:b": { xPercent: -1, yPercent: 0 },
  "rat-king:a": { xPercent: -5, yPercent: 0 },
  "rat-king:b": { xPercent: -6, yPercent: -1 },
};

const actorMetaOffsetsYPercent: Readonly<Record<string, number>> = {
  "sewer-warden:b": 2,
};

const environmentStandardSlotOffsets: Readonly<Record<string, { xPercent: number; yPercent: number }>> = {
  "smugglers:heroes:0": { xPercent: 0, yPercent: 2 },
  "smugglers:heroes:1": { xPercent: 0, yPercent: 8 },
  "smugglers:heroes:2": { xPercent: 0, yPercent: 2 },
  "cisterns:heroes:0": { xPercent: 1, yPercent: 5 },
  "cisterns:heroes:1": { xPercent: 1, yPercent: 12 },
  "cisterns:heroes:2": { xPercent: 1, yPercent: 10 },
  "cisterns:heroes:3": { xPercent: 1, yPercent: 2 },
};

function applyActorPositionOffset(
  slot: DungeonSceneSlot,
  contentKey: string | null,
): DungeonSceneSlot {
  const offset = contentKey ? actorPositionOffsets[contentKey] : undefined;
  if (!offset) return slot;
  return {
    ...slot,
    xPercent: slot.xPercent + offset.xPercent,
    yPercent: slot.yPercent + offset.yPercent,
  };
}

function applyActorStandardPositionOffset(
  slot: DungeonSceneSlot,
  contentKey: string | null,
): DungeonSceneSlot {
  const offset = contentKey ? actorStandardPositionOffsets[contentKey] : undefined;
  if (!offset) return slot;
  return {
    ...slot,
    xPercent: slot.xPercent + offset.xPercent,
    yPercent: slot.yPercent + offset.yPercent,
  };
}

function applyEnvironmentStandardSlotOffset(
  slot: DungeonSceneSlot,
  environment: UndercityZoneId | null,
  team: EncounterSceneTeam,
  index: number,
): DungeonSceneSlot {
  const offset = environment
    ? environmentStandardSlotOffsets[`${environment}:${team}:${index}`]
    : undefined;
  if (!offset) return slot;
  return {
    ...slot,
    xPercent: slot.xPercent + offset.xPercent,
    yPercent: slot.yPercent + offset.yPercent,
  };
}

function statusMarkers(
  actor: EncounterSceneActor,
  effects: readonly EncounterSceneActiveEffect[],
  step: EncounterSceneStep | null,
  mode: DungeonCombatActionMode,
): DungeonCombatStatusMarkerView[] {
  const landingDelayMs = mode === "status" ? DUNGEON_COMBAT_STATUS_CAST_MARKER_DELAY_MS : 0;
  // A knocked-out actor shows no marker, even while the resolver still counts its effect down.
  if (actorState(actor) === "ko") return [];
  return effects
    .filter((effect) => effect.targetId === actor.id)
    .map((effect) => {
      const skill = getSkillById(effect.sourceSkillId);
      const name = skill?.name ?? "Effet";
      const kindLabel = effect.polarity === "buff" ? "Bonus" : "Malus";
      const rounds = `${effect.remainingRounds} tour${effect.remainingRounds > 1 ? "s" : ""}`;
      return {
        id: `${actor.id}:${effect.sourceSkillId}`,
        polarity: effect.polarity,
        category: skillStatusEffectCategory(effect.sourceSkillId),
        label: `${name} (${kindLabel.toLowerCase()}, ${rounds})`,
        name,
        kindLabel,
        // The trace carries no modifiers: read them from the skill catalogue, like the name.
        effectSummary: (skill?.effect && "modifiers" in skill.effect ? modifiersSummary(skill.effect.modifiers) : "")
          || skill?.description || null,
        remainingRounds: effect.remainingRounds,
        roundsLabel: `Encore ${rounds}`,
        ...(step?.effectApplications.some((application) => (
          application.targetActorId === actor.id && application.skillId === effect.sourceSkillId
        )) ? { appearDelayMs: landingDelayMs } : {}),
      };
    });
}

function resultRewardsFor(scene: EncounterSceneState): Pick<DungeonCombatSceneView, "resultRewards"> {
  if (scene.result !== "victory") return {};
  // One line per reward: the same gold or material can come from several sources, one per hero for the first victory.
  const lines = new Map<string, EncounterSceneReward>();
  for (const reward of scene.rewards) {
    if (reward.kind === "empty" || reward.kind === "gold-loss") continue;
    const key = `${reward.kind}:${rewardName(reward)}`;
    lines.set(key, { ...reward, amount: (lines.get(key)?.amount ?? 0) + reward.amount });
  }
  return lines.size ? { resultRewards: [...lines.values()].map(rewardText) } : {};
}

/** Some rewards are recorded without their name. */
function rewardName(reward: EncounterSceneReward): string {
  return reward.name
    ?? (reward.kind === "material" ? FORGE_MATERIALS.find(({ id }) => id === reward.contentId)?.name : getItemById(reward.contentId ?? "")?.name)
    ?? reward.contentId ?? reward.kind;
}

/** "+17 or", "Débris métalliques ×2", "Plan · Dague". */
export function rewardText(reward: EncounterSceneReward): string {
  if (reward.kind === "gold") return `+${reward.amount} or`;
  const name = rewardName(reward);
  return reward.kind === "blueprint" ? `Plan · ${name}` : `${name} ×${reward.amount}`;
}

function actorState(actor: EncounterSceneActor): DungeonCombatSceneActorView["state"] {
  if (actor.knockedOut === true || actor.currentHp === 0) return "ko";
  if (
    actor.currentHp !== null
    && actor.maximumHp !== null
    && actor.maximumHp > 0
    && actor.currentHp / actor.maximumHp <= 0.45
  ) return "wounded";
  return "ready";
}

function actionMode(scene: EncounterSceneState): DungeonCombatActionMode {
  if (scene.complete) return "result";
  const step = scene.activeStep;
  if (!step) return scene.visibleCount === 0 ? "entry" : "idle";
  if (ENTRY_EVENT_TYPES.includes(step.type)) return "entry";
  // The rewards follow the result: it stays on screen until the end (CDI-135).
  if (scene.result) return "result";
  return getDungeonCombatActionProfile(step, scene.actors.find((actor) => actor.id === step.sourceActorId));
}

function impactReaction(
  actor: EncounterSceneActor,
  impacts: readonly EncounterSceneImpact[],
): DungeonCombatActorReaction {
  if (impacts.some((impact) => (
    impact.knockedOutAfter === true || actor.knockedOut === true || impact.hp?.after === 0
  ))) return "ko";
  if (impacts.some((impact) => impact.kind === "dodge")) return "dodge";
  if (impacts.some((impact) => impact.kind === "damage" || impact.kind === "defeat")) return "impact";
  return "none";
}

type EffectDetail = readonly [idSuffix: string, kind: DungeonCombatEffectKind, label: string];

function effectDetails(step: EncounterSceneStep, impact: EncounterSceneImpact): EffectDetail[] {
  // The log only states the health of this actor, as when a fight starts: nobody was hit (CDI-104).
  if (impact.kind === "state") return [];
  if (impact.kind === "resource" && impact.mana) {
    const delta = impact.mana.after - impact.mana.before;
    if (delta === 0) return [];
    const total = impact.mana.maximum === null ? impact.mana.after : `${impact.mana.after}/${impact.mana.maximum}`;
    return [[
      "mana",
      delta < 0 ? "mana-spent" : "recovery-mana",
      `PM ${delta < 0 ? "−" : "+"}${Math.abs(delta)} · ${total}`,
    ]];
  }
  const recovery = step.type === "party.restored" || impact.kind === "healing" || impact.kind === "recovery";
  if (!recovery) {
    const kind = impact.kind === "dodge"
      ? "dodge"
      : impact.critical === true || step.type === "hero.hit.critical"
        ? "critical"
        : impact.kind === "defeat" ? "defeat" : "damage";
    const value = impact.appliedValue ?? impact.announcedValue;
    const label = kind === "dodge"
      ? "Esquive"
      : impact.appliedValue === null && impact.announcedValue !== null
        ? `−${impact.announcedValue}?`
        : value === null ? "−?" : `−${value}`;
    return [["effect", kind, label]];
  }

  const details: EffectDetail[] = [];
  if (impact.hp?.before === 0 && impact.hp.after > 0) {
    details.push(["revival", "revival", "Réanimé"]);
  }
  if (impact.hp && impact.hp.after !== impact.hp.before) {
    const total = impact.hp.maximum === null ? impact.hp.after : `${impact.hp.after}/${impact.hp.maximum}`;
    details.push([
      "health",
      "recovery-health",
      `PV +${impact.hp.after - impact.hp.before} · ${total}`,
    ]);
  }
  if (impact.mana && impact.mana.after !== impact.mana.before) {
    const total = impact.mana.maximum === null ? impact.mana.after : `${impact.mana.after}/${impact.mana.maximum}`;
    details.push([
      "mana",
      "recovery-mana",
      `PM +${impact.mana.after - impact.mana.before} · ${total}`,
    ]);
  }
  return details;
}

function selectVisibleActors(scene: EncounterSceneState): Array<{ actor: EncounterSceneActor; index: number }> {
  return (["heroes", "enemies"] as const).flatMap((team) => {
    const limit = team === "heroes" ? DUNGEON_SCENE_HERO_LIMIT : DUNGEON_SCENE_ENEMY_LIMIT;
    return scene.actors
      .filter((actor) => actor.team === team)
      .sort((left, right) => left.slot - right.slot)
      .slice(0, limit)
      .map((actor, index) => ({ actor, index }));
  });
}

/** Every recorded target reacts at once; the caster keeps its usual cast gesture. */
function statusCastFor(
  actor: EncounterSceneActor,
  step: EncounterSceneStep | null,
): { statusCast?: DungeonCombatStatusCastView } {
  if (!step || actorState(actor) === "ko") return {};
  const category = skillStatusEffectCategory(step.skillId);
  // The crippling shot draws its own debuff (ShadowDrop).
  if (!category || isShotEffect(getSpellEffect(step))) return {};
  if (step.effectApplications.some((application) => application.targetActorId === actor.id)) {
    return { statusCast: {
      category, delayMs: DUNGEON_COMBAT_STATUS_CAST_TARGET_DELAY_MS, ...(isDeviceStatus(step.skillId) ? { device: true } : {}),
    } };
  }
  return {};
}

const INTENT_LABELS = { prepare: "en préparation", assault: "à l'assaut", guarded: "sous protection", exposed: "exposé" } as const;

/** Intention of the current round; a normal round of preparation has no drawing of its own. */
function intentFor(
  actor: EncounterSceneActor,
  step: EncounterSceneStep | null,
): Pick<DungeonCombatSceneActorView, "assault" | "intentLabel"> {
  const { intent } = actor;
  if (!intent || actorState(actor) === "ko") return {};
  const announced = step?.intentChanges?.some((change) => change.actorId === actor.id);
  const assault = intent.kind === "assault" ? announced ? "start" : "hold"
    : announced && intent.previous === "assault" ? "end" : undefined;
  return { intentLabel: actor.visualVariant === "monstrous" ? "forme monstrueuse" : INTENT_LABELS[intent.kind], ...(assault ? { assault } : {}) };
}

function groupShieldFor(scene: EncounterSceneState): { groupShield?: DungeonCombatGroupShield } {
  const enemies = scene.actors.filter((actor) => actor.team === "enemies");
  // The King is protected by his guards, not by a shield (CDI-127).
  if (enemies.some((actor) => actor.contentKey === "rat-king:c")) return {};
  if (enemies.some((actor) => actor.intent?.protectionLost)) return { groupShield: "break" };
  const guarded = enemies.filter((actor) => actor.intent?.kind === "guarded");
  if (guarded.length === 0) return {};
  return { groupShield: guarded.some((actor) => actorState(actor) !== "ko") ? "form" : "off" };
}

function actorMotion(mode: DungeonCombatActionMode, active: boolean, shot: boolean): DungeonCombatActorMotion {
  if (mode === "entry") return "enter";
  if (!active) return "idle";
  if (mode === "melee") return "melee";
  if (mode === "projectile" || shot) return "ranged";
  if (mode === "magic" || mode === "healing" || mode === "support" || mode === "status") return "cast";
  return "focus";
}

function effectDelayMs(
  mode: DungeonCombatActionMode,
  kind: DungeonCombatEffectKind,
): number {
  if (kind === "mana-spent" || kind === "recovery-mana") return 0;
  if (TRAVEL_ACTION_MODES.includes(mode)) {
    return DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS;
  }
  if (mode === "melee" && (kind === "damage" || kind === "critical" || kind === "defeat")) {
    return DUNGEON_COMBAT_MELEE_IMPACT_DELAY_MS;
  }
  return 0;
}

function actorResourceDelayMs(
  impacts: readonly EncounterSceneImpact[],
  mode: DungeonCombatActionMode,
  resource: "health" | "mana",
): number {
  const changes = impacts.filter((impact) => {
    const value = resource === "health" ? impact.hp : impact.mana;
    return value !== null && value.after !== value.before;
  });
  if (changes.length === 0) return 0;
  if (resource === "mana") return 0;
  const baseDelay = TRAVEL_ACTION_MODES.includes(mode)
    ? DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS
    : mode === "melee" ? DUNGEON_COMBAT_MELEE_IMPACT_DELAY_MS : 0;
  return baseDelay + ((changes.length - 1) * DUNGEON_COMBAT_EFFECT_STAGGER_MS);
}

export function createDungeonCombatSceneView(
  scene: EncounterSceneState,
  enemyRoles: readonly DungeonCombatEnemyRole[] = [],
): DungeonCombatSceneView {
  const selections = selectVisibleActors(scene);
  const selectedIds = new Set(selections.map(({ actor }) => actor.id));
  const mode = actionMode(scene);
  const step = scene.complete ? null : scene.activeStep;
  const activeActor = step?.sourceActorId
    ? selections.find(({ actor }) => actor.id === step.sourceActorId && actorState(actor) !== "ko")?.actor
    : undefined;
  const visibleImpacts = step
    ? step.impacts.filter((impact) => selectedIds.has(impact.targetActorId))
    : [];
  const spell = getSpellEffect(step, scene.actors.find((actor) => actor.id === step?.sourceActorId));
  const contact = mode === "melee" ? getDungeonContactProfile(step, activeActor) : null;
  const empowered = activeActor?.intent?.kind === "assault";
  const contactImpacts = visibleImpacts.filter((impact) => impact.kind === "damage"
    || impact.kind === "defeat" || impact.kind === "dodge");
  const contactTime = (impact: EncounterSceneImpact) => contact?.contacts[
    Math.min(contactImpacts.indexOf(impact), contact.contacts.length - 1)
  ] ?? DUNGEON_COMBAT_MELEE_IMPACT_DELAY_MS;
  const impactsByActorId = new Map<string, EncounterSceneImpact[]>();
  for (const impact of visibleImpacts) {
    const actorImpacts = impactsByActorId.get(impact.targetActorId) ?? [];
    actorImpacts.push(impact);
    impactsByActorId.set(impact.targetActorId, actorImpacts);
  }
  const rolesById = new Map(enemyRoles.map((enemy) => [enemy.id, enemy.role ?? "Ennemi"]));
  const environment = selections.reduce<UndercityZoneId | null>(
    (found, { actor }) => found ?? (actor.team === "enemies" ? getUndercityEnvironment(actor.contentKey) : null),
    null,
  );
  const experience = new Map(step?.xpGains?.map(({ actorId, xp }) => [actorId, xp]));
  const actors = selections.flatMap(({ actor, index }): DungeonCombatSceneActorView[] => {
    const standardSlot = getDungeonSceneSlot(actor.team, index, "standard");
    const zoomedSlot = getDungeonSceneSlot(actor.team, index, "zoomed");
    const idleRhythm = idleRhythms[actor.team][index];
    if (!standardSlot || !zoomedSlot || !idleRhythm) return [];
    const standard = applyActorStandardPositionOffset(
      applyActorPositionOffset(
        applyEnvironmentStandardSlotOffset(standardSlot, environment, actor.team, index),
        actor.contentKey,
      ),
      actor.contentKey,
    );
    let zoomed = applyActorPositionOffset(zoomedSlot, actor.contentKey);
    // Long weapons need room at the right edge of the PC 200% zoom layout.
    // Both persisted indices refer to the same portrait; preserve other slots and scales.
    if (actor.visualKey === "Artificier_Male_1" || actor.visualKey === "Artificier_Male_11"
      || (heroVisualPose(mode) === "combat_idle"
        && (actor.visualKey === "Pugiliste_Male_9" || actor.visualKey === "Pugiliste_Male_19"))) {
      zoomed = { ...zoomed, xPercent: Math.min(zoomed.xPercent, 81) };
    }
    const active = actor.id === activeActor?.id;
    const visualPose = actor.team === "heroes" ? heroVisualPose(mode) : null;
    // The crippling shot deals no damage: its target is the one that receives the debuff, and it still feels the hit.
    const crippled = spell === "shot-crippling" && actorState(actor) !== "ko"
      && Boolean(step?.effectApplications.some((application) => application.targetActorId === actor.id));
    const received = contactImpacts.filter((impact) => impact.targetActorId === actor.id);
    const healthChanges = contact ? received.flatMap((impact) => impact.hp
      ? [{ value: impact.hp.after, delayMs: contactTime(impact) }] : []) : undefined;
    return [{
      id: actor.id,
      team: actor.team,
      name: actor.name,
      role: actor.team === "heroes" ? heroRole(actor) : rolesById.get(actor.sourceId ?? "") ?? "Ennemi",
      visualKey: actorVisualKey(actor, visualPose),
      visualPose,
      currentHp: actor.currentHp,
      maximumHp: actor.maximumHp,
      healthPercent: percentage(actor.currentHp, actor.maximumHp),
      currentMana: actor.currentMana,
      maximumMana: actor.maximumMana,
      manaPercent: percentage(actor.currentMana, actor.maximumMana),
      healthDelayMs: healthChanges?.at(-1)?.delayMs
        ?? actorResourceDelayMs(impactsByActorId.get(actor.id) ?? [], mode, "health"),
      healthChanges,
      manaDelayMs: actorResourceDelayMs(impactsByActorId.get(actor.id) ?? [], mode, "mana"),
      state: actorState(actor),
      active,
      motion: actorMotion(mode, active, isShotEffect(spell)),
      contact: active && contact ? contact : undefined,
      reactionContact: received.length ? {
        delayMs: contact ? contactTime(received[0]) : effectDelayMs(mode, "damage"),
        count: received.length,
        intervalMs: received.length > 1
          ? contact ? contactTime(received[1]) - contactTime(received[0]) : DUNGEON_COMBAT_EFFECT_STAGGER_MS
          : 150,
      } : crippled ? { delayMs: DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS, count: 1, intervalMs: 150 } : undefined,
      hitFlashes: crippled ? [{ delayMs: DUNGEON_COMBAT_ACTION_IMPACT_DELAY_MS, critical: false }] : received.flatMap((impact, index) => impact.kind === "dodge" ? [] : [{
        delayMs: contact ? contactTime(impact) : effectDelayMs(mode, "damage") + index * DUNGEON_COMBAT_EFFECT_STAGGER_MS,
        critical: impact.critical === true || step?.type === "hero.hit.critical",
      }]),
      reaction: crippled ? "impact" : impactReaction(actor, impactsByActorId.get(actor.id) ?? []),
      idleDurationMs: idleRhythm[0],
      idleDelayMs: idleRhythm[1],
      metaOffsetYPercent: actor.contentKey ? actorMetaOffsetsYPercent[actor.contentKey] ?? 0 : 0,
      statusMarkers: statusMarkers(actor, scene.activeEffects, step, mode),
      ...statusCastFor(actor, step),
      ...intentFor(actor, step),
      ...(step?.visualVariantChanges.some((change) => change.actorId === actor.id) && actor.contentKey
        ? { transformedFrom: `undercity:${actor.contentKey}` } : {}),
      ...(visualPose === "neutral" ? { standInVisualKey: actorVisualKey(actor, "combat_idle") ?? undefined } : {}),
      ...(actor.contentKey === "rat-king:c" && !actor.visualVariant ? { nextVisualKey: "undercity:rat-king:c:monstrous" } : {}),
      ...(step?.levelReached && step.sourceActorId === actor.id ? { levelReached: step.levelReached } : {}),
      ...(experience.has(actor.id) ? { xpGained: experience.get(actor.id) } : {}),
      ...(active && empowered ? { empowered } : {}),
      spellCast: spell === "shot-crippling"
        ? crippled ? { effect: spell, from: 0.5, to: 0.5 } : undefined
        : createSpellCastView(spell, impactsByActorId.get(actor.id) ?? []),
      standard,
      zoomed,
    }];
  });
  const actorsById = new Map(actors.map((actor) => [actor.id, actor]));
  const targetOffsets = new Map<string, number>();
  const effects: DungeonCombatSceneEffectView[] = activeActor && step?.skillId ? [{
    id: `${step.actionId}:skill`,
    targetActorId: activeActor.id,
    kind: "skill",
    label: step.skillName ?? "Compétence inconnue",
    offset: 0,
    delayMs: 0,
  }] : [];
  let visualEffectCount = effects.length;
  for (const impact of visibleImpacts) {
    const target = actorsById.get(impact.targetActorId);
    if (!target) continue;
    let offset = targetOffsets.get(target.id) ?? 0;
    for (const [idSuffix, kind, label] of effectDetails(step!, impact)) {
      if (visualEffectCount >= DUNGEON_COMBAT_EFFECT_LIMIT) break;
      const paired = (contact?.pace === "double" || contact?.pace === "combo") && contactImpacts.includes(impact);
      effects.push({
        id: `${impact.id}:${idSuffix}`,
        targetActorId: target.id,
        kind,
        label,
        // Contact labels share the hit clock; their separation is spatial.
        offset: paired ? 0 : offset,
        lane: paired ? offset : undefined,
        delayMs: contact && contactImpacts.includes(impact)
          ? contactTime(impact) : effectDelayMs(mode, kind),
        contact: contact && (kind === "damage" || kind === "critical" || kind === "defeat") ? {
          style: contact.style,
          pace: contact.pace,
          ...(contact.strike ? { strike: contact.strike } : {}),
          creature: contact.creature && empowered
            ? { ...contact.creature, size: contact.creature.size * ASSAULT_SCALE } : contact.creature,
          ...(empowered ? { empowered } : {}),
          ...(contact.size || empowered && !contact.creature ? { size: (contact.size ?? 1) * (empowered ? ASSAULT_SCALE : 1) } : {}),
          delayMs: contactTime(impact),
          reverse: contactImpacts.indexOf(impact) % 2 === 1,
        } : undefined,
      });
      visualEffectCount += 1;
      offset += 1;
      targetOffsets.set(target.id, offset);
    }
  }
  const actionSummary = scene.complete
    ? scene.result === "victory"
      ? "Victoire."
      : scene.result === "defeat"
        ? "Défaite."
        : "Combat terminé."
    : step?.summary ?? "Les équipes prennent position.";
  return {
    encounterId: scene.encounterId,
    actionKey: step?.id ?? `${scene.encounterId}:${mode}`,
    actionMode: mode,
    neutralNotice: mode === "neutral" && !step?.visualVariantChanges.length && !(step && STATUS_EFFECT_EVENT_TYPES.includes(step.type)),
    actionSummary,
    environment: environment ?? "fallback",
    actors,
    effects,
    result: scene.result,
    ...resultRewardsFor(scene),
    ...groupShieldFor(scene),
  };
}
