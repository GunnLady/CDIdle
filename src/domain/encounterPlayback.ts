import type { CanonicalDungeonEncounterRecord } from "../../shared/contracts/authoritative";
import {
  createEncounterSceneTimeline,
  XP_REWARD_TYPES,
  type EncounterSceneCursor,
  type EncounterSceneTimeline,
} from "./encounterSceneProjection";
import { getSpellEffect } from "./spellEffect";
import { getDungeonCombatActionProfile } from "./dungeonCombatActionProfile";

export { getEncounterPlaybackTranscript } from "./encounterSceneProjection";

export const ENCOUNTER_PLAYBACK_STEP_MS = 800;
export type EncounterPlaybackSpeed = 1 | 2;
export const DUNGEON_AUTO_EXPLORE_DELAY_MS = 1_500;
export const ENCOUNTER_PLAYBACK_DEDUPE_LIMIT = 32;

export type EncounterPlaybackState = EncounterSceneCursor & {
  encounterId: string;
  speed?: EncounterPlaybackSpeed;
};

export interface EncounterPlaybackClock {
  now(): number;
  waitUntil(deadlineMs: number, signal: AbortSignal): Promise<void>;
}

export type EncounterPlaybackIdentity = {
  revision?: string | number;
};

export type EncounterPlaybackRuntimeOptions = {
  isVisible: () => boolean;
  onChange: (state: EncounterPlaybackState) => unknown;
  clock?: EncounterPlaybackClock;
};

export type EncounterPlaybackDiagnostics = {
  generation: number;
  active: boolean;
  pendingWait: boolean;
  recentCount: number;
};

type ActivePlayback = {
  intervals: number[];
  deadlines: number[];
  speeds: EncounterPlaybackSpeed[];
  key: string;
  generation: number;
  cancelled: boolean;
  waitController: AbortController | null;
  promise: Promise<void>;
};

function finiteElapsed(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function getEncounterPlaybackDurationMs(timeline: EncounterSceneTimeline): number {
  return getEncounterPlaybackIntervals(timeline).reduce((total, interval) => total + interval, 0);
}

// Each interval belongs to a whole action, never to the individual hits of a
// skill. Melee tails finish before another actor starts; travel effects need
// their own longer window (720 ms animation at the Normal scale of two).
export function getEncounterPlaybackIntervals(timeline: EncounterSceneTimeline): number[] {
  // A riddle, a trap, an ambush, a ritual, an obstacle or a deal needs time to be worked on, then to answer (CDI-129, CDI-115, CDI-130, CDI-131, CDI-132, CDI-133).
  const device = timeline.steps.some((step) => /^challenge\.(enigma|trap|ambush|ritual|obstacle|negotiation)\./.test(step.type));
  const fightEnd = timeline.steps.findIndex((step) => /^encounter\.(victory|defeat)$/.test(step.type));
  return [ENCOUNTER_PLAYBACK_STEP_MS, ...timeline.steps.map((step) => {
    if (device && step.type.startsWith("challenge.")) {
      return step.type === "challenge.attempted" ? 2600 : step.type === "challenge.hero_selected" ? 1200
        : /^challenge\.(enigma|trap|ambush|ritual|obstacle|negotiation)\./.test(step.type) ? 2000 : 1000;
    }
    // A change of form plays alone, before the heroes act (CDI-127).
    if (step.visualVariantChanges.length > 0) return 1800;
    // The whole team shows its experience at once; the other log entries add no wait (CDI-104).
    if (XP_REWARD_TYPES.includes(step.type)) return step.xpGains ? 1600 : 0;
    // Each hero who levels up gets a moment of their own (CDI-161).
    if (step.levelReached) return 2000;
    // Gold, loot and other log entries after a fight draw nothing: the result is already on screen (CDI-104).
    if (fightEnd >= 0 && step.index > fightEnd) return 0;
    const source = timeline.actors.find((actor) => actor.id === step.sourceActorId);
    const profile = getDungeonCombatActionProfile(step, source);
    // Bullets, magic and sound are over sooner than a spell (CDI-162).
    const effect = getSpellEffect(step, source);
    if (effect === "bullet" || effect === "arcane" || effect === "sound") return 1800;
    // Status casts and CDI-124 spells last about 2 300 ms at the Normal scale.
    if (profile === "status" || effect) return 2400;
    return profile === "melee" ? 1200
      : profile === "projectile" || profile === "magic" || profile === "healing" ? 1800
      : ENCOUNTER_PLAYBACK_STEP_MS;
  })];
}

export function getEncounterPlaybackCursorAtElapsed(
  timeline: EncounterSceneTimeline,
  elapsedMs: number,
): EncounterSceneCursor {
  const elapsed = finiteElapsed(elapsedMs);
  const intervals = getEncounterPlaybackIntervals(timeline);
  let deadline = 0;
  for (const [index, interval] of intervals.entries()) {
    deadline += interval;
    if (elapsed < deadline) return { visibleCount: index, complete: false };
  }
  return { visibleCount: timeline.steps.length, complete: true };
}

export function createSystemEncounterPlaybackClock(): EncounterPlaybackClock {
  return {
    now: () => globalThis.performance.now(),
    waitUntil: (deadlineMs, signal) => {
      if (signal.aborted) return Promise.resolve();
      return new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          globalThis.clearTimeout(timeoutId);
          signal.removeEventListener("abort", finish);
          resolve();
        };
        const timeoutId = globalThis.setTimeout(
          finish,
          Math.max(0, deadlineMs - globalThis.performance.now()),
        );
        signal.addEventListener("abort", finish, { once: true });
      });
    },
  };
}

function sameCursor(left: EncounterSceneCursor | null, right: EncounterSceneCursor): boolean {
  return left?.visibleCount === right.visibleCount && left.complete === right.complete;
}

export class EncounterPlaybackRuntime {
  private speed: EncounterPlaybackSpeed = 1;
  private generation = 0;
  private sessionId = "default";
  private readonly clock: EncounterPlaybackClock;
  private active: ActivePlayback | null = null;
  private recentKeys: string[] = [];

  constructor(private readonly options: EncounterPlaybackRuntimeOptions) {
    this.clock = options.clock ?? createSystemEncounterPlaybackClock();
  }

  cancel(): void {
    this.cancelActive();
  }

  reset(): void {
    this.cancelActive();
    this.recentKeys = [];
  }

  setSession(sessionId: string): void {
    if (sessionId === this.sessionId) return;
    this.cancelActive();
    this.sessionId = sessionId;
    this.recentKeys = [];
  }

  synchronize(): void {
    this.active?.waitController?.abort();
  }

  setSpeed(speed: EncounterPlaybackSpeed): void {
    this.speed = speed;
    const active = this.active;
    if (!active) return;
    // Finish the current gesture on its original clock; retime only later steps.
    const next = active.deadlines.findIndex((deadline) => deadline > this.clock.now());
    if (next < 0) return;
    active.speeds.fill(speed, next + 1);
    for (let index = next + 1; index < active.deadlines.length; index += 1) {
      active.deadlines[index] = active.deadlines[index - 1] + active.intervals[index] / speed;
    }
    this.synchronize();
  }

  diagnostics(): EncounterPlaybackDiagnostics {
    return {
      generation: this.generation,
      active: this.active !== null,
      pendingWait: this.active?.waitController != null,
      recentCount: this.recentKeys.length,
    };
  }

  play(
    encounter: CanonicalDungeonEncounterRecord,
    identity: EncounterPlaybackIdentity = {},
  ): Promise<void> {
    const key = JSON.stringify([this.sessionId, encounter.encounterId, identity.revision ?? null]);
    if (this.active?.key === key) return this.active.promise;
    if (this.recentKeys.includes(key)) return Promise.resolve();

    const timeline = createEncounterSceneTimeline(encounter);
    this.cancelActive();
    const generation = this.generation;
    let resolvePlayback!: () => void;
    let rejectPlayback!: (reason: unknown) => void;
    const promise = new Promise<void>((resolve, reject) => {
      resolvePlayback = resolve;
      rejectPlayback = reject;
    });
    const startedAt = this.clock.now();
    const intervals = getEncounterPlaybackIntervals(timeline);
    let deadline = startedAt;
    const active: ActivePlayback = {
      intervals,
      deadlines: intervals.map((interval) => (deadline += interval / this.speed)),
      speeds: Array.from({ length: timeline.steps.length + 1 }, () => this.speed),
      key,
      generation,
      cancelled: false,
      waitController: null,
      promise,
    };
    this.active = active;

    void (async () => {
      let failure: unknown;
      let failed = false;
      try {
        const completed = await this.run(active, timeline);
        if (completed) this.remember(key);
      } catch (error) {
        failed = true;
        failure = error;
      } finally {
        if (this.active?.generation === generation) this.active = null;
        if (failed) rejectPlayback(failure);
        else resolvePlayback();
      }
    })();
    return promise;
  }

  private cancelActive(): void {
    this.generation += 1;
    const active = this.active;
    if (!active) return;
    active.cancelled = true;
    active.waitController?.abort();
    this.active = null;
  }

  private remember(key: string): void {
    this.recentKeys = [key, ...this.recentKeys.filter((candidate) => candidate !== key)]
      .slice(0, ENCOUNTER_PLAYBACK_DEDUPE_LIMIT);
  }

  private isCurrent(active: ActivePlayback): boolean {
    return !active.cancelled && active.generation === this.generation;
  }

  private publish(
    active: ActivePlayback,
    timeline: EncounterSceneTimeline,
    cursor: EncounterSceneCursor,
  ): void {
    if (!this.isCurrent(active)) return;
    this.options.onChange({
      encounterId: timeline.encounterId,
      ...cursor,
      speed: active.speeds[cursor.visibleCount],
    });
  }

  private async waitUntil(active: ActivePlayback, deadlineMs: number): Promise<void> {
    const controller = new AbortController();
    active.waitController = controller;
    let releaseOnAbort!: () => void;
    const aborted = new Promise<void>((resolve) => {
      releaseOnAbort = () => resolve();
      controller.signal.addEventListener("abort", releaseOnAbort, { once: true });
    });
    try {
      await Promise.race([
        this.clock.waitUntil(deadlineMs, controller.signal),
        aborted,
      ]);
    } catch (error) {
      if (!controller.signal.aborted) throw error;
    } finally {
      controller.signal.removeEventListener("abort", releaseOnAbort);
      if (active.waitController === controller) active.waitController = null;
    }
  }

  private async run(active: ActivePlayback, timeline: EncounterSceneTimeline): Promise<boolean> {
    let publishedCursor: EncounterSceneCursor | null = null;
    const publishIfChanged = (cursor: EncounterSceneCursor) => {
      if (sameCursor(publishedCursor, cursor)) return;
      this.publish(active, timeline, cursor);
      publishedCursor = cursor;
    };

    publishIfChanged({ visibleCount: 0, complete: false });
    while (this.isCurrent(active)) {
      const next = active.deadlines.findIndex((deadline) => deadline > this.clock.now());
      const cursor = { visibleCount: next < 0 ? timeline.steps.length : next, complete: next < 0 };
      if (cursor.complete) {
        publishIfChanged(cursor);
        return this.isCurrent(active);
      }
      const visible = this.options.isVisible();
      if (visible) publishIfChanged(cursor);
      const nextDeadline = visible
        ? active.deadlines[next]
        : active.deadlines[active.deadlines.length - 1];
      await this.waitUntil(active, nextDeadline);
    }
    return false;
  }
}
