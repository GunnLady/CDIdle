import type {
  CanonicalDungeonInitialHeroActor,
  CanonicalDungeonEncounterRecord,
  CanonicalDungeonLoot,
  CanonicalDungeonTranscriptEvent,
} from "../../shared/contracts/authoritative";
import { UNDERCITY_INTENTS, UNDERCITY_KING_GUARDED_INTENT, UNDERCITY_KING_MONSTROUS_INTENT } from "../../shared/domain/undercity-combat";
import {
  advanceTemporaryCombatEffects,
  applyTemporaryCombatEffect,
  type TemporaryCombatEffect,
} from "../../shared/domain/combat-effects";

export type EncounterSceneTeam = "heroes" | "enemies";
export type EncounterSceneResult = CanonicalDungeonEncounterRecord["outcome"];
export type EncounterSceneImpactKind =
  | "damage"
  | "healing"
  | "recovery"
  | "resource"
  | "defeat"
  | "dodge"
  | "state";

/**
 * Intention the resolver announces for an enemy at the start of a round, before
 * the heroes act, and that holds until the next announcement (CDI-126).
 */
export interface EncounterSceneIntent {
  kind: keyof typeof UNDERCITY_INTENTS;
  /** Intention of the previous round, when there was one. */
  previous?: keyof typeof UNDERCITY_INTENTS;
  /** exposed: the enemy was protected earlier in this fight. */
  protectionLost?: boolean;
}

export interface EncounterSceneActor {
  id: string;
  sourceId: string | null;
  team: EncounterSceneTeam;
  slot: number;
  name: string;
  visualKey: string | null;
  contentKey: string | null;
  visualVariant: string | null;
  intent?: EncounterSceneIntent;
  currentHp: number | null;
  maximumHp: number | null;
  currentMana: number | null;
  maximumMana: number | null;
  knockedOut: boolean | null;
}

export interface EncounterSceneResourceChange {
  before: number | null;
  after: number | null;
  maximum: number | null;
}

export interface EncounterSceneImpact {
  id: string;
  kind: EncounterSceneImpactKind;
  sourceActorId: string | null;
  targetActorId: string;
  hit: number | null;
  hitCount: number | null;
  critical: boolean | null;
  announcedValue: number | null;
  appliedValue: number | null;
  hp: EncounterSceneResourceChange | null;
  mana: EncounterSceneResourceChange | null;
  knockedOutAfter: boolean | null;
}

export type EncounterSceneEffectPolarity = "buff" | "debuff";

/** A buff or debuff cast traced by the resolver, resolved to scene actors. */
export interface EncounterSceneEffectApplication {
  skillId: string;
  polarity: EncounterSceneEffectPolarity;
  targetActorId: string;
  durationRounds: number;
}

/**
 * Temporary effect active at the projected instant. It is replayed with the
 * shared domain rules (same skill on the same target renews; every round end
 * decrements), so targetId is a scene actor id rather than a domain id.
 */
export interface EncounterSceneActiveEffect extends TemporaryCombatEffect {
  polarity: EncounterSceneEffectPolarity;
}

export type EncounterSceneRewardKind = CanonicalDungeonLoot["type"] | "gold" | "gold-loss" | "empty";

export interface EncounterSceneReward {
  kind: EncounterSceneRewardKind;
  amount: number;
  contentId: string | null;
  name: string | null;
  rarity: string | null;
}

export interface EncounterSceneStep {
  id: string;
  actionId: string;
  index: number;
  /** Exclusive offset into the visible transcript, including grouped target events. */
  transcriptEndIndex?: number;
  sequence: number;
  round: number | null;
  type: string;
  category: CanonicalDungeonTranscriptEvent["category"] | null;
  summary: string;
  sourceActorId: string | null;
  skillId: string | null;
  skillName?: string | null;
  damageType: string | null;
  /** Weapon recorded with a basic hero attack (CDI-162). */
  weaponType?: string;
  targetActorIds: string[];
  impacts: EncounterSceneImpact[];
  visualVariantChanges: Array<{ actorId: string; variant: string }>;
  /** Intentions announced since the previous visible action; only a change of form has its own step. */
  intentChanges?: Array<{ actorId: string; intent: EncounterSceneIntent }>;
  effectApplications: EncounterSceneEffectApplication[];
  rewards: EncounterSceneReward[];
  /** Level reached by the source hero after the fight (CDI-161). */
  levelReached?: number;
  /** Experience of the whole team, carried by its first reward so that everyone shows it together (CDI-104). */
  xpGains?: Array<{ actorId: string; xp: number }>;
  projection: "structured" | "summary";
  result: EncounterSceneResult | null;
}

export interface EncounterSceneTimeline {
  encounterId: string;
  actors: EncounterSceneActor[];
  steps: EncounterSceneStep[];
  outcome: EncounterSceneResult;
  finalEnemyStates: Array<{
    actorId: string;
    currentHp: number;
    maximumHp: number;
  }>;
  finalRewards: EncounterSceneReward[];
  limitations: string[];
}

export interface EncounterSceneState {
  encounterId: string;
  visibleCount: number;
  complete: boolean;
  actors: EncounterSceneActor[];
  activeStep: EncounterSceneStep | null;
  result: EncounterSceneResult | null;
  rewards: EncounterSceneReward[];
  limitations: string[];
  /** Last combat round reached by the visible steps. */
  round: number | null;
  activeEffects: EncounterSceneActiveEffect[];
}

export interface EncounterSceneCursor {
  visibleCount: number;
  complete: boolean;
}

type MutableActor = EncounterSceneActor;
type UnknownRecord = Record<string, unknown>;

const RESULT_BY_EVENT_TYPE: Readonly<Record<string, EncounterSceneResult>> = {
  "encounter.victory": "victory",
  "encounter.defeat": "defeat",
  "challenge.succeeded": "victory",
  "challenge.failed": "defeat",
  "treasure.opened": "victory",
  "party.restored": "victory",
};

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function positiveInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function booleanValue(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function neutralActorName(team: EncounterSceneTeam, slot: number): string {
  return `${team === "heroes" ? "Héros" : "Ennemi"} ${slot + 1}`;
}

function actorId(encounterId: string, team: EncounterSceneTeam, sourceId: string | null, slot: number): string {
  const identity = sourceId ? encodeURIComponent(sourceId) : `slot-${slot}`;
  return `${encounterId}:actor:${team}:${identity}`;
}

function cloneActor(actor: EncounterSceneActor): EncounterSceneActor {
  return { ...actor };
}

function eventSequence(event: CanonicalDungeonTranscriptEvent, index: number): number {
  return Number.isInteger(event.sequence) && event.sequence >= 0 ? event.sequence : index;
}

function eventSummary(event: CanonicalDungeonTranscriptEvent): string {
  const message = nonEmptyString(event.message);
  if (message) return message;
  const type = nonEmptyString(event.type) ?? "inconnu";
  return `Événement ${type} sans résumé historique.`;
}

function records(value: unknown): UnknownRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function rewardView(
  kind: EncounterSceneRewardKind,
  amount: unknown,
  input: UnknownRecord = {},
): EncounterSceneReward {
  return {
    kind,
    amount: finiteNumber(amount) ?? 1,
    contentId: nonEmptyString(input.itemId ?? input.materialId),
    name: nonEmptyString(input.itemName ?? input.name),
    rarity: nonEmptyString(input.rarity),
  };
}

function rewardForEvent(event: CanonicalDungeonTranscriptEvent): EncounterSceneReward[] {
  const data = event as UnknownRecord;
  const goldLost = finiteNumber(event.goldLost);
  if (goldLost !== null && goldLost > 0) return [rewardView("gold-loss", goldLost)];
  if (event.treasureOutcome === "empty") return [rewardView("empty", 0)];
  if (!event.type.startsWith("reward.")) return [];
  if (event.type.endsWith(".none")) return [rewardView("empty", 0)];
  if (finiteNumber(event.gold) !== null) return [rewardView("gold", event.gold, data)];
  if (nonEmptyString(event.materialId)) return [rewardView("material", event.count, data)];
  if (nonEmptyString(event.itemId)) return [rewardView(event.type.includes("blueprint") ? "blueprint" : "item", event.count, data)];
  return [];
}

/** Everything a special room gives, as soon as the first reward shows: the list never moves afterwards (CDI-104). */
export function revealedRewards(timeline: EncounterSceneTimeline, scene: EncounterSceneState): EncounterSceneReward[] {
  if (!scene.rewards.some(({ kind }) => kind !== "empty" && kind !== "gold-loss") || timeline.finalRewards.length === 0) return scene.rewards;
  return [...scene.rewards.filter(({ kind }) => kind === "gold-loss"), ...timeline.finalRewards];
}

function finalRewardsForEncounter(encounter: CanonicalDungeonEncounterRecord): EncounterSceneReward[] {
  const received = encounter.transcript.flatMap(rewardForEvent);
  const rewards = encounter.rewards.loot.map((loot) => {
    const data = loot as unknown as UnknownRecord;
    const reward = rewardView(
      loot.type,
      loot.count,
      data,
    );
    const historicalName = received.find((candidate) => (
      candidate.kind === reward.kind
      && candidate.contentId === reward.contentId
      && candidate.name
    ))?.name;
    return historicalName ? { ...reward, name: historicalName } : reward;
  });
  if (encounter.rewards.gold > 0) {
    rewards.unshift(rewardView("gold", encounter.rewards.gold));
  }
  return rewards;
}

function collectHistoricalNames(
  encounter: CanonicalDungeonEncounterRecord,
  currentHeroNames: ReadonlyMap<string, string>,
): { heroes: Map<string, string>; enemies: Map<string, string> } {
  const heroes = new Map(currentHeroNames);
  const enemies = new Map<string, string>();
  for (const enemy of encounter.enemies ?? []) enemies.set(enemy.id, enemy.name);
  if (encounter.enemy?.id && encounter.enemy.name) enemies.set(encounter.enemy.id, encounter.enemy.name);

  const remember = (map: Map<string, string>, id: unknown, name: unknown) => {
    const resolvedId = nonEmptyString(id);
    const resolvedName = nonEmptyString(name);
    if (resolvedId && resolvedName) map.set(resolvedId, resolvedName);
  };
  for (const event of encounter.transcript) {
    remember(heroes, event.heroId, event.heroName);
    remember(heroes, event.targetHeroId, event.targetHeroName);
    remember(enemies, event.monsterId, event.monsterName);
    remember(enemies, event.targetMonsterId, event.targetMonsterName);
    for (const change of [...records(event.heroChanges), ...records(event.heroes)]) {
      remember(heroes, change.heroId, change.heroName);
    }
  }
  return { heroes, enemies };
}

export function getEncounterPlaybackTranscript(encounter: CanonicalDungeonEncounterRecord) {
  return encounter.transcript.filter((event) => event.type !== "enemy.intent");
}

function actionSignature(event: CanonicalDungeonTranscriptEvent): string | null {
  const round = finiteNumber(event.round);
  if (event.type.startsWith("hero.skill.")) {
    const heroId = nonEmptyString(event.heroId);
    const skillId = nonEmptyString(event.skillId);
    return round !== null && heroId && skillId
      ? `hero.skill:${round}:${heroId}:${skillId}`
      : null;
  }
  const strikeCount = finiteNumber(event.strikeCount);
  if (strikeCount === null || strikeCount <= 1 || round === null) return null;
  if (event.type === "hero.hit" || event.type === "hero.hit.critical") {
    const heroId = nonEmptyString(event.heroId);
    return heroId ? `hero.attack:${round}:${heroId}` : null;
  }
  if (event.type === "enemy.hit" || event.type === "enemy.dodged" || event.type === "hero.defeated") {
    const monsterId = nonEmptyString(event.monsterId);
    return monsterId ? `enemy.attack:${round}:${monsterId}` : null;
  }
  return null;
}

function resultForEvent(event: CanonicalDungeonTranscriptEvent): EncounterSceneResult | null {
  return RESULT_BY_EVENT_TYPE[event.type] ?? null;
}

function buildActors(
  encounter: CanonicalDungeonEncounterRecord,
  currentHeroNames: ReadonlyMap<string, string>,
): {
  actors: MutableActor[];
  heroActorsBySource: Map<string, MutableActor>;
  enemyActorsBySource: Map<string, MutableActor>;
  finalEnemyStates: EncounterSceneTimeline["finalEnemyStates"];
} {
  const names = collectHistoricalNames(encounter, currentHeroNames);
  const actors: MutableActor[] = [];
  const heroActorsBySource = new Map<string, MutableActor>();
  const enemyActorsBySource = new Map<string, MutableActor>();
  const initial = encounter.initialActors;

  const addHero = (sourceId: string, values?: CanonicalDungeonInitialHeroActor) => {
    const existing = heroActorsBySource.get(sourceId);
    if (existing) return existing;
    const slot = actors.filter((actor) => actor.team === "heroes").length;
    const tuple = values as readonly unknown[] | undefined;
    const actor: MutableActor = {
      id: actorId(encounter.encounterId, "heroes", sourceId, slot),
      sourceId,
      team: "heroes",
      slot,
      name: names.heroes.get(sourceId) ?? neutralActorName("heroes", slot),
      visualKey: nonEmptyString(tuple?.[1]),
      contentKey: null,
      visualVariant: null,
      currentHp: finiteNumber(tuple?.[2]),
      maximumHp: finiteNumber(tuple?.[3]),
      currentMana: finiteNumber(tuple?.[4]),
      maximumMana: finiteNumber(tuple?.[5]),
      knockedOut: tuple?.[6] === 0 ? false : tuple?.[6] === 1 ? true : null,
    };
    actors.push(actor);
    heroActorsBySource.set(sourceId, actor);
    return actor;
  };

  for (const hero of initial?.h ?? []) addHero(hero[0], hero);

  const finalEnemies = encounter.enemies ?? [];
  const initialEnemies = initial?.e ?? [];
  const enemyCount = Math.max(finalEnemies.length, initialEnemies.length);
  for (let slot = 0; slot < enemyCount; slot += 1) {
    const finalEnemy = finalEnemies[slot];
    const initialEnemy = initialEnemies[slot];
    const sourceId = finalEnemy?.id ?? null;
    const memberKey = initialEnemy?.[0] ?? null;
    const contentKey = initial?.b && memberKey ? `${initial.b}:${memberKey}` : null;
    const actor: MutableActor = {
      id: actorId(encounter.encounterId, "enemies", sourceId ?? contentKey, slot),
      sourceId,
      team: "enemies",
      slot,
      name: finalEnemy?.name ?? (sourceId ? names.enemies.get(sourceId) : undefined) ?? neutralActorName("enemies", slot),
      visualKey: null,
      contentKey,
      visualVariant: null,
      currentHp: finiteNumber(initialEnemy?.[1]),
      maximumHp: finiteNumber(initialEnemy?.[2]) ?? finiteNumber(finalEnemy?.maxHp),
      currentMana: null,
      maximumMana: null,
      knockedOut: initialEnemy ? initialEnemy[1] <= 0 : null,
    };
    actors.push(actor);
    if (sourceId) enemyActorsBySource.set(sourceId, actor);
  }

  const transcriptEnemyIds = encounter.transcript
    .flatMap((event) => [nonEmptyString(event.monsterId), nonEmptyString(event.targetMonsterId)])
    .filter((id): id is string => id !== null);
  if (finalEnemies.length === 0 && encounter.enemy) {
    const inferredId = encounter.enemy.id ?? (new Set(transcriptEnemyIds).size === 1 ? transcriptEnemyIds[0] : null);
    const slot = actors.filter((actor) => actor.team === "enemies").length;
    const actor: MutableActor = {
      id: actorId(encounter.encounterId, "enemies", inferredId, slot),
      sourceId: inferredId,
      team: "enemies",
      slot,
      name: encounter.enemy.name ?? (inferredId ? names.enemies.get(inferredId) : undefined) ?? neutralActorName("enemies", slot),
      visualKey: null,
      contentKey: null,
      visualVariant: null,
      currentHp: null,
      maximumHp: finiteNumber(encounter.enemy.maxHp),
      currentMana: null,
      maximumMana: null,
      knockedOut: null,
    };
    actors.push(actor);
    if (inferredId) enemyActorsBySource.set(inferredId, actor);
  }

  const ensureHero = (id: unknown, maximumHp?: unknown) => {
    const sourceId = nonEmptyString(id);
    if (!sourceId) return null;
    const actor = addHero(sourceId);
    actor.maximumHp ??= finiteNumber(maximumHp);
    return actor;
  };
  const ensureEnemy = (id: unknown, maximumHp?: unknown) => {
    const sourceId = nonEmptyString(id);
    if (!sourceId) return null;
    const existing = enemyActorsBySource.get(sourceId);
    if (existing) {
      existing.maximumHp ??= finiteNumber(maximumHp);
      return existing;
    }
    const slot = actors.filter((actor) => actor.team === "enemies").length;
    const actor: MutableActor = {
      id: actorId(encounter.encounterId, "enemies", sourceId, slot),
      sourceId,
      team: "enemies",
      slot,
      name: names.enemies.get(sourceId) ?? neutralActorName("enemies", slot),
      visualKey: null,
      contentKey: null,
      visualVariant: null,
      currentHp: null,
      maximumHp: finiteNumber(maximumHp),
      currentMana: null,
      maximumMana: null,
      knockedOut: null,
    };
    actors.push(actor);
    enemyActorsBySource.set(sourceId, actor);
    return actor;
  };

  for (const event of encounter.transcript) {
    ensureHero(event.heroId, event.heroMaxHp);
    ensureHero(event.targetHeroId, event.heroMaxHp);
    ensureEnemy(event.monsterId, event.enemyMaxHp);
    ensureEnemy(event.targetMonsterId, event.enemyMaxHp);
    for (const change of [...records(event.heroChanges), ...records(event.heroes)]) {
      ensureHero(change.heroId);
    }
  }

  const finalEnemyStates: EncounterSceneTimeline["finalEnemyStates"] = [];
  for (const enemy of finalEnemies) {
    const actor = enemyActorsBySource.get(enemy.id);
    if (actor) finalEnemyStates.push({ actorId: actor.id, currentHp: enemy.hp, maximumHp: enemy.maxHp });
  }
  if (finalEnemies.length === 0 && encounter.enemy) {
    const actor = encounter.enemy.id
      ? enemyActorsBySource.get(encounter.enemy.id)
      : actors.find((candidate) => candidate.team === "enemies");
    if (actor) finalEnemyStates.push({
      actorId: actor.id,
      currentHp: encounter.enemy.hp,
      maximumHp: encounter.enemy.maxHp,
    });
  }

  return { actors, heroActorsBySource, enemyActorsBySource, finalEnemyStates };
}

function sourceActorForEvent(
  event: CanonicalDungeonTranscriptEvent,
  heroes: ReadonlyMap<string, EncounterSceneActor>,
  enemies: ReadonlyMap<string, EncounterSceneActor>,
): string | null {
  if (event.type === "hero.defeated" || event.type.startsWith("enemy.")) {
    return enemies.get(nonEmptyString(event.monsterId) ?? "")?.id ?? null;
  }
  if (event.type.startsWith("hero.") || event.type.startsWith("challenge.")) {
    return heroes.get(nonEmptyString(event.heroId) ?? "")?.id ?? null;
  }
  return null;
}

function impactKind(input: {
  event: CanonicalDungeonTranscriptEvent;
  hpBefore: number | null;
  hpAfter: number | null;
  manaBefore: number | null;
  manaAfter: number | null;
}): EncounterSceneImpactKind {
  if (input.event.type === "enemy.dodged") return "dodge";
  if (input.event.type === "hero.defeated" || input.hpAfter === 0) return "defeat";
  const hpDelta = input.hpBefore !== null && input.hpAfter !== null ? input.hpAfter - input.hpBefore : null;
  const manaDelta = input.manaBefore !== null && input.manaAfter !== null ? input.manaAfter - input.manaBefore : null;
  if (hpDelta !== null && hpDelta < 0) return "damage";
  if (hpDelta !== null && hpDelta > 0 && manaDelta !== null && manaDelta > 0) return "recovery";
  if (hpDelta !== null && hpDelta > 0) return "healing";
  if (manaDelta !== null && manaDelta !== 0) return "resource";
  if (finiteNumber(input.event.damage) !== null) return "damage";
  if (finiteNumber(input.event.healing) !== null) return "healing";
  return "state";
}

const INTENT_KINDS = new Map<string, EncounterSceneIntent["kind"]>([
  ...Object.entries(UNDERCITY_INTENTS).map(([kind, label]) => [label, kind as EncounterSceneIntent["kind"]] as const),
  // The King follows the same two rules: more defence with his guards, less without them.
  [UNDERCITY_KING_GUARDED_INTENT, "guarded"],
  [UNDERCITY_KING_MONSTROUS_INTENT, "exposed"],
]);

function buildSteps(
  encounter: CanonicalDungeonEncounterRecord,
  actors: MutableActor[],
  heroActorsBySource: ReadonlyMap<string, MutableActor>,
  enemyActorsBySource: ReadonlyMap<string, MutableActor>,
): EncounterSceneStep[] {
  const stateByActorId = new Map(actors.map((actor) => [actor.id, cloneActor(actor)]));
  const steps: EncounterSceneStep[] = [];
  let previousSignature: string | null = null;
  let previousActionId: string | null = null;
  let visibleIndex = 0;
  const intents = new Map<string, EncounterSceneIntent>();
  const pendingIntents = new Map<string, EncounterSceneIntent>();

  for (const event of encounter.transcript) {
    if (event.type === "enemy.intent") {
      const sourceId = nonEmptyString(event.monsterId);
      const actor = sourceId ? enemyActorsBySource.get(sourceId) : null;
      const kind = INTENT_KINDS.get(nonEmptyString(event.intent) ?? "");
      const previous = actor ? intents.get(actor.id) : undefined;
      if (actor && kind && kind !== previous?.kind) {
        const intent: EncounterSceneIntent = {
          kind,
          ...(previous ? { previous: previous.kind } : {}),
          ...(kind === "exposed" && previous?.kind === "guarded" ? { protectionLost: true } : {}),
        };
        intents.set(actor.id, intent);
        pendingIntents.set(actor.id, intent);
      }
      const state = actor && stateByActorId.get(actor.id);
      if (state && state.contentKey === "rat-king:c" && state.visualVariant !== "monstrous"
        && nonEmptyString(event.intent) === UNDERCITY_KING_MONSTROUS_INTENT) {
        // The only announcement with a step of its own: the King changes form once, before anyone acts (CDI-127).
        state.visualVariant = "monstrous";
        const sequence = eventSequence(event, visibleIndex);
        const id = `${encounter.encounterId}:event:${sequence}:${visibleIndex}:form`;
        steps.push({
          id, actionId: id, index: steps.length, transcriptEndIndex: visibleIndex, sequence,
          round: finiteNumber(event.round), type: "enemy.intent", category: event.category ?? null,
          summary: `${state.name} prend sa forme monstrueuse.`,
          sourceActorId: null, skillId: null, skillName: null, damageType: null, targetActorIds: [], impacts: [],
          visualVariantChanges: [{ actorId: state.id, variant: "monstrous" }],
          intentChanges: [...pendingIntents].map(([actorId, intent]) => ({ actorId, intent })),
          effectApplications: [], rewards: [], projection: "summary", result: null,
        });
        pendingIntents.clear();
        previousSignature = null;
      }
      continue;
    }
    const index = visibleIndex;
    visibleIndex += 1;
    const sequence = eventSequence(event, index);
    const id = `${encounter.encounterId}:event:${sequence}:${index}`;
    const signature = actionSignature(event);
    const actionId = signature && signature === previousSignature && previousActionId
      ? previousActionId
      : `${encounter.encounterId}:action:${sequence}:${index}`;
    previousSignature = signature;
    previousActionId = actionId;
    const sourceActorId = sourceActorForEvent(event, heroActorsBySource, enemyActorsBySource);
    const impacts: EncounterSceneImpact[] = [];
    const changedActors = new Set<string>();
    const intentChanges = [...pendingIntents].map(([actorId, intent]) => ({ actorId, intent }));
    pendingIntents.clear();

    const appendImpact = (input: {
      actor: MutableActor | null;
      hpBefore?: unknown;
      hpAfter?: unknown;
      maximumHp?: unknown;
      manaBefore?: unknown;
      manaAfter?: unknown;
      maximumMana?: unknown;
      announcedValue?: number | null;
      hit?: unknown;
      hitCount?: unknown;
      critical?: unknown;
      allowDuplicate?: boolean;
    }) => {
      if (!input.actor || (changedActors.has(input.actor.id) && !input.allowDuplicate)) return;
      const state = stateByActorId.get(input.actor.id);
      if (!state) return;
      const hpAfter = finiteNumber(input.hpAfter);
      const manaAfter = finiteNumber(input.manaAfter);
      const hpBefore = finiteNumber(input.hpBefore) ?? state.currentHp;
      const manaBefore = finiteNumber(input.manaBefore) ?? state.currentMana;
      const maximumHp = finiteNumber(input.maximumHp) ?? state.maximumHp;
      const maximumMana = finiteNumber(input.maximumMana) ?? state.maximumMana;
      if (hpAfter === null && manaAfter === null && event.type !== "enemy.dodged") return;
      const kind = impactKind({ event, hpBefore, hpAfter, manaBefore, manaAfter });
      const hpDelta = hpBefore !== null && hpAfter !== null ? Math.abs(hpAfter - hpBefore) : null;
      const manaDelta = manaBefore !== null && manaAfter !== null ? Math.abs(manaAfter - manaBefore) : null;
      const knockedOutAfter = hpAfter === null ? state.knockedOut : hpAfter <= 0;
      const impact: EncounterSceneImpact = {
        id: `${id}:impact:${impacts.length}`,
        kind,
        sourceActorId,
        targetActorId: input.actor.id,
        hit: positiveInteger(input.hit),
        hitCount: positiveInteger(input.hitCount),
        critical: booleanValue(input.critical),
        announcedValue: input.announcedValue ?? null,
        appliedValue: hpDelta ?? manaDelta,
        hp: hpAfter === null ? null : { before: hpBefore, after: hpAfter, maximum: maximumHp },
        mana: manaAfter === null ? null : { before: manaBefore, after: manaAfter, maximum: maximumMana },
        knockedOutAfter,
      };
      impacts.push(impact);
      changedActors.add(input.actor.id);
      if (hpAfter !== null) state.currentHp = hpAfter;
      if (maximumHp !== null) state.maximumHp = maximumHp;
      if (manaAfter !== null) state.currentMana = manaAfter;
      if (maximumMana !== null) state.maximumMana = maximumMana;
      state.knockedOut = knockedOutAfter;
    };

    for (const change of [...records(event.heroChanges), ...records(event.heroes)]) {
      const heroId = nonEmptyString(change.heroId);
      appendImpact({
        actor: heroId ? heroActorsBySource.get(heroId) ?? null : null,
        hpBefore: change.hpBefore,
        hpAfter: change.hpAfter,
        manaBefore: change.manaBefore,
        manaAfter: change.manaAfter,
      });
    }

    const targetMonsterId = nonEmptyString(event.targetMonsterId) ?? nonEmptyString(event.monsterId);
    const hitResults = records(event.hitResults);
    const hitActor = targetMonsterId ? enemyActorsBySource.get(targetMonsterId) ?? null : null;
    let projectedHitHp = hitActor ? stateByActorId.get(hitActor.id)?.currentHp ?? null : null;
    let projectedHitCount = 0;
    for (const hit of hitResults) {
      const announcedDamage = finiteNumber(hit.damage);
      // The resolver records every rolled hit, including overkill. Stop the
      // visual sequence once the target has no health left to receive a hit.
      if (projectedHitHp === null || projectedHitHp <= 0 || announcedDamage === null) break;
      const hpBefore = projectedHitHp;
      projectedHitHp = Math.max(0, hpBefore - announcedDamage);
      appendImpact({
        actor: hitActor,
        hpBefore,
        hpAfter: projectedHitHp,
        maximumHp: event.enemyMaxHp,
        announcedValue: announcedDamage,
        hit: hit.hit,
        hitCount: event.hitCount,
        critical: hit.critical,
        allowDuplicate: true,
      });
      projectedHitCount += 1;
    }
    if (projectedHitCount === 0 && finiteNumber(event.enemyHp) !== null) {
      appendImpact({
        actor: targetMonsterId ? enemyActorsBySource.get(targetMonsterId) ?? null : null,
        hpBefore: event.enemyHpBefore,
        hpAfter: event.enemyHp,
        maximumHp: event.enemyMaxHp,
        announcedValue: finiteNumber(event.announcedHealing)
          ?? finiteNumber(event.announcedDamage)
          ?? finiteNumber(event.healing)
          ?? finiteNumber(event.damage),
        hit: event.hit,
        hitCount: event.hitCount,
        critical: event.type === "hero.hit.critical" ? true : event.critical,
      });
    }

    const targetHeroId = nonEmptyString(event.targetHeroId) ?? nonEmptyString(event.heroId);
    if (finiteNumber(event.heroHp) !== null) {
      appendImpact({
        actor: targetHeroId ? heroActorsBySource.get(targetHeroId) ?? null : null,
        hpBefore: event.heroHpBefore,
        hpAfter: event.heroHp,
        maximumHp: event.heroMaxHp,
        announcedValue: finiteNumber(event.announcedHealing)
          ?? finiteNumber(event.announcedDamage)
          ?? finiteNumber(event.healing)
          ?? finiteNumber(event.damage),
      });
    } else if (event.type === "enemy.dodged") {
      appendImpact({
        actor: targetHeroId ? heroActorsBySource.get(targetHeroId) ?? null : null,
      });
    }

    const sourceManaBefore = finiteNumber(event.sourceMana?.[0]);
    const sourceManaAfter = finiteNumber(event.sourceMana?.[1]);
    if (sourceManaBefore !== null && sourceManaAfter !== null) {
      const sourceHeroId = nonEmptyString(event.heroId);
      appendImpact({
        actor: sourceHeroId ? heroActorsBySource.get(sourceHeroId) ?? null : null,
        manaBefore: sourceManaBefore,
        manaAfter: sourceManaAfter,
        maximumMana: event.sourceMana?.[2],
        announcedValue: Math.abs(sourceManaBefore - sourceManaAfter),
        allowDuplicate: true,
      });
    }

    const explicitTargets = event.targets ?? [];
    const explicitTargetActorIds = (explicitTargets[0] === "h"
      ? [...heroActorsBySource.values()]
      : explicitTargets[0] === "e"
        ? [...enemyActorsBySource.values()]
      : [])
      .filter((actor) => explicitTargets.slice(1).includes(actor.slot))
      .map((actor) => actor.id);
    const rewards = rewardForEvent(event);
    const experiencedHero = heroActorsBySource.get(nonEmptyString(event.heroId) ?? "");
    const effectPolarity: EncounterSceneEffectPolarity | null = event.type === "hero.skill.buff"
      ? "buff"
      : event.type === "hero.skill.debuff" ? "debuff" : null;
    const effectSkillId = nonEmptyString(event.skillId);
    const effectDuration = positiveInteger(event.durationRounds);
    // Older traces without targets or duration keep a neutral rendering.
    const effectApplications: EncounterSceneEffectApplication[] = effectPolarity && effectSkillId && effectDuration
      ? explicitTargetActorIds.map((targetActorId) => ({
          skillId: effectSkillId,
          polarity: effectPolarity,
          targetActorId,
          durationRounds: effectDuration,
        }))
      : [];

    const step: EncounterSceneStep = {
      id,
      actionId,
      index: steps.length,
      transcriptEndIndex: index + 1,
      sequence,
      round: finiteNumber(event.round),
      type: nonEmptyString(event.type) ?? "unknown",
      category: event.category ?? null,
      summary: eventSummary(event),
      sourceActorId,
      skillId: nonEmptyString(event.skillId),
      skillName: nonEmptyString(event.skillName),
      damageType: nonEmptyString(event.damageType),
      ...(nonEmptyString(event.weaponType) ? { weaponType: nonEmptyString(event.weaponType)! } : {}),
      targetActorIds: [...new Set([
        ...explicitTargetActorIds,
        ...impacts
          .filter((impact) => impact.kind !== "resource" || impact.targetActorId !== sourceActorId)
          .map((impact) => impact.targetActorId),
      ])],
      impacts,
      visualVariantChanges: [],
      ...(intentChanges.length ? { intentChanges } : {}),
      effectApplications,
      rewards,
      ...(event.type === "hero.level_up" && sourceActorId && positiveInteger(event.levelAfter)
        ? { levelReached: positiveInteger(event.levelAfter)! } : {}),
      ...(XP_REWARD_TYPES.includes(event.type) && experiencedHero && positiveInteger(event.xp)
        ? { xpGains: [{ actorId: experiencedHero.id, xp: positiveInteger(event.xp)! }] } : {}),
      projection: impacts.length || rewards.length
        ? "structured"
        : "summary",
      result: resultForEvent(event),
    };
    const previous = steps.at(-1);
    // The resolver emits one cleave, flame-thrower or soothing-song event per reached target.
    // Only combine consecutive receptions of the same cast: area damage declares its
    // targets on the first event; a soothing song reaches each healed ally once.
    const damageTargets = impacts.filter((impact) => impact.hp).map((impact) => impact.targetActorId);
    const declaredTargets = (target: string) => previous?.skillId === "soothing_song"
      || previous?.targetActorIds.includes(target) === true;
    if (previous?.skillId && COLLECTIVE_RECEPTION_SKILL_IDS.includes(previous.skillId)
      && step.skillId === previous.skillId
      && previous.actionId === step.actionId && explicitTargetActorIds.length === 0
      && !impacts.some((impact) => impact.kind === "resource") && damageTargets.length > 0
      && damageTargets.every((target) => declaredTargets(target)
        && !previous.impacts.some((impact) => impact.targetActorId === target))) {
      previous.targetActorIds.push(...damageTargets.filter((target) => !previous.targetActorIds.includes(target)));
      previous.impacts.push(...impacts);
      previous.rewards.push(...rewards);
      previous.summary += ` ${step.summary}`;
      previous.transcriptEndIndex = step.transcriptEndIndex;
    } else {
      steps.push(step);
    }
  }
  gatherExperience(steps);
  return steps;
}

/** One log entry per hero, and one more on the first clear of a floor. */
export const XP_REWARD_TYPES: readonly string[] = ["reward.xp", "reward.floor_first_clear_xp"];

/** Moves every experience gain to the first one, added up per hero. */
function gatherExperience(steps: EncounterSceneStep[]): void {
  const [first, ...others] = steps.filter((step) => step.xpGains);
  if (!first) return;
  const totals = new Map<string, number>();
  for (const { actorId, xp } of [first, ...others].flatMap((step) => step.xpGains ?? [])) {
    totals.set(actorId, (totals.get(actorId) ?? 0) + xp);
  }
  first.xpGains = [...totals].map(([actorId, xp]) => ({ actorId, xp }));
  for (const step of others) delete step.xpGains;
}

/** Skills logged once per reached target but played as a single action. */
const COLLECTIVE_RECEPTION_SKILL_IDS: readonly string[] = ["cleaving_strike", "soothing_song", "flame_thrower"];

export function createEncounterSceneTimeline(
  encounter: CanonicalDungeonEncounterRecord,
  currentHeroNames: ReadonlyMap<string, string> = new Map(),
): EncounterSceneTimeline {
  const actorModel = buildActors(encounter, currentHeroNames);
  const limitations = encounter.initialActors ? [] : ["initial-actors-unavailable"];
  return {
    encounterId: encounter.encounterId,
    actors: actorModel.actors.map(cloneActor),
    steps: buildSteps(
      encounter,
      actorModel.actors,
      actorModel.heroActorsBySource,
      actorModel.enemyActorsBySource,
    ),
    outcome: encounter.outcome,
    finalEnemyStates: actorModel.finalEnemyStates.map((state) => ({ ...state })),
    finalRewards: finalRewardsForEncounter(encounter),
    limitations,
  };
}

export function createEncounterSceneInitialState(timeline: EncounterSceneTimeline): EncounterSceneState {
  return {
    encounterId: timeline.encounterId,
    visibleCount: 0,
    complete: false,
    actors: timeline.actors.map(cloneActor),
    activeStep: null,
    result: null,
    rewards: [],
    limitations: [...timeline.limitations],
    round: null,
    activeEffects: [],
  };
}

function replayTemporaryEffects(
  state: EncounterSceneState,
  step: EncounterSceneStep,
): Pick<EncounterSceneState, "round" | "activeEffects"> {
  let effects = state.activeEffects;
  // The resolver decrements every effect once at the end of each round.
  if (step.round !== null && state.round !== null) {
    for (let round = state.round; round < step.round && effects.length > 0; round += 1) {
      effects = advanceTemporaryCombatEffects(effects);
    }
  }
  for (const application of step.effectApplications) {
    effects = applyTemporaryCombatEffect(effects, {
      sourceSkillId: application.skillId,
      sourceHeroId: step.sourceActorId ?? "",
      targetId: application.targetActorId,
      targetSide: application.polarity === "buff" ? "hero" : "monster",
      remainingRounds: application.durationRounds,
      modifiers: [],
      polarity: application.polarity,
    });
  }
  // Temporary effects never outlive the encounter.
  if (step.result) effects = [];
  return {
    round: step.round === null ? state.round : Math.max(state.round ?? step.round, step.round),
    activeEffects: effects,
  };
}

export function applyEncounterSceneStep(
  state: EncounterSceneState,
  step: EncounterSceneStep,
): EncounterSceneState {
  if (!step.id.startsWith(`${state.encounterId}:event:`)) return state;
  const actorsById = new Map(state.actors.map((actor) => [actor.id, actor]));
  for (const change of step.visualVariantChanges) {
    const actor = actorsById.get(change.actorId);
    if (actor) actorsById.set(actor.id, { ...actor, visualVariant: change.variant });
  }
  for (const change of step.intentChanges ?? []) {
    const actor = actorsById.get(change.actorId);
    if (actor) actorsById.set(actor.id, { ...actor, intent: change.intent });
  }
  for (const impact of step.impacts) {
    const actor = actorsById.get(impact.targetActorId);
    if (!actor) continue;
    actorsById.set(actor.id, {
      ...actor,
      currentHp: impact.hp?.after ?? actor.currentHp,
      maximumHp: impact.hp?.maximum ?? actor.maximumHp,
      currentMana: impact.mana?.after ?? actor.currentMana,
      maximumMana: impact.mana?.maximum ?? actor.maximumMana,
      knockedOut: impact.knockedOutAfter,
    });
  }
  return {
    ...state,
    visibleCount: Math.max(state.visibleCount, step.index + 1),
    actors: state.actors.map((actor) => actorsById.get(actor.id) ?? actor),
    activeStep: step,
    result: step.result ?? state.result,
    rewards: [...state.rewards, ...step.rewards],
    ...replayTemporaryEffects(state, step),
  };
}

export function completeEncounterSceneState(
  timeline: EncounterSceneTimeline,
  state: EncounterSceneState,
): EncounterSceneState {
  const finalEnemies = new Map(timeline.finalEnemyStates.map((enemy) => [enemy.actorId, enemy]));
  return {
    ...state,
    visibleCount: timeline.steps.length,
    complete: true,
    actors: state.actors.map((actor) => {
      const finalState = finalEnemies.get(actor.id);
      return finalState
        ? {
            ...actor,
            currentHp: finalState.currentHp,
            maximumHp: finalState.maximumHp,
            knockedOut: finalState.currentHp <= 0,
          }
        : actor;
    }),
    result: timeline.outcome,
    activeEffects: [],
    rewards: timeline.finalRewards.length > 0
      ? timeline.finalRewards.map((reward) => ({ ...reward }))
      : state.rewards,
  };
}

export function projectEncounterScene(
  timeline: EncounterSceneTimeline,
  cursor: EncounterSceneCursor = { visibleCount: timeline.steps.length, complete: true },
): EncounterSceneState {
  const visibleCount = cursor.complete
    ? timeline.steps.length
    : Math.max(0, Math.min(timeline.steps.length, Math.floor(cursor.visibleCount)));
  let state = createEncounterSceneInitialState(timeline);
  for (const step of timeline.steps.slice(0, visibleCount)) {
    state = applyEncounterSceneStep(state, step);
  }
  return cursor.complete ? completeEncounterSceneState(timeline, state) : state;
}

export function createEncounterSceneProjection(
  encounter: CanonicalDungeonEncounterRecord,
  currentHeroNames: ReadonlyMap<string, string> = new Map(),
  cursor?: EncounterSceneCursor | null,
): EncounterSceneState {
  const timeline = createEncounterSceneTimeline(encounter, currentHeroNames);
  return projectEncounterScene(timeline, cursor ?? undefined);
}
