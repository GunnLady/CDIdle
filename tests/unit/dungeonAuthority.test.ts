import { describe, expect, it } from "vitest";
import { applyDungeonCommand, type DungeonRng, type DungeonState } from "../../supabase/functions/game-api/dungeon-authority";
import { makeHero } from "../fixtures/game";
import { applyTownCommand, initialTownState } from "../../supabase/functions/game-api/town-authority";
import { createUndercityProgress } from "../../shared/domain/undercity-progression";
import { getDungeonRoomCount } from "../../shared/domain/dungeon-progression";

const state = (): DungeonState => ({
  ...initialTownState(42),
  activeDungeonFloor: 1,
  activeDungeonRoom: 1,
  highestFloorReached: 1,
  resources: { ...initialTownState(42).resources, gold: 0 },
  heroes: [makeHero({ id: "hero-1", isActive: true, currentHp: 20 })],
  currentEncounter: null,
  encounterHistory: [],
  autoExplore: true,
  dungeonProgress: createUndercityProgress(["hero-1"]),
});

describe("authoritative dungeon commands", () => {
  const fixedRng = (): DungeonRng => {
    let value = 0;
    return { next: () => value++ / 10, nextInt: (maxExclusive) => value++ % maxExclusive };
  };

  describe("closed boss rooms (CDI-175)", () => {
    const before = (floor: number, room: number, party: number, highestFloorReached = floor): DungeonState => {
      const ids = Array.from({ length: party }, (_, index) => `hero-${index + 1}`);
      const progress = createUndercityProgress(ids, floor - 1);
      Object.assign(progress.expedition, { floor, room, phase: "running", segmentHeroIds: ids });
      return {
        ...state(),
        heroes: ids.map((id) => makeHero({ id, isActive: true, currentHp: 20 })),
        activeDungeonFloor: floor, activeDungeonRoom: room, highestFloorReached, dungeonProgress: progress,
      };
    };
    const enter = (source: DungeonState) => () => applyDungeonCommand(source, {
      type: "dungeon.explore", floor: source.activeDungeonFloor, commandId: "door",
    });

    it.each([[5, 3], [10, 4]])("opens floor %i to %i heroes and no fewer", (floor, required) => {
      const room = getDungeonRoomCount(floor);
      expect(enter(before(floor, room, required - 1))).toThrow("the boss room needs a larger party");
      expect(enter(before(floor, room - 1, required - 1))).not.toThrow();
      expect(enter(before(floor, room, required))).not.toThrow();
      expect(enter(before(floor, room, 1, floor + 1))).not.toThrow();
    });

    it("still counts a fallen hero", () => {
      const source = before(5, getDungeonRoomCount(5), 3);
      source.heroes[2]!.currentHp = 0;
      source.dungeonProgress.expedition.knockedOutHeroIds = ["hero-3"];
      expect(enter(source)).not.toThrow();
    });

    it("stops the automatic exploration at the door and lets the party go home with its gains", () => {
      const source = before(5, getDungeonRoomCount(5) - 1, 2);
      source.heroes = source.heroes.map((hero) => ({ ...hero, currentHp: 10_000, calculatedStats: { ...hero.calculatedStats, maxHp: 10_000, physicalDamage: 10_000 } }));
      const arrived = applyDungeonCommand(enter(source)().state, { type: "dungeon.resolve" }, fixedRng()).state;
      expect(arrived).toMatchObject({ autoExplore: false, activeDungeonFloor: 5, activeDungeonRoom: getDungeonRoomCount(5) });
      expect(() => applyDungeonCommand(arrived, { type: "dungeon.auto_explore", enabled: true })).toThrow("the boss room needs a larger party");
      const home = applyDungeonCommand(arrived, { type: "dungeon.retreat" }).state;
      expect(home.dungeonProgress.expedition.phase).toBe("preparing");
      expect(home.resources).toEqual(arrived.resources);
    });
  });

  it("creates an active encounter without client-controlled resolution", () => {
    const result = applyDungeonCommand(state(), { type: "dungeon.explore", floor: 1, commandId: "cmd-explore" });
    expect(result.state.currentEncounter).toMatchObject({ status: "active", floor: 1, room: 1, encounterId: "encounter-cmd-explore" });
    expect(result.state.activeDungeonRoom).toBe(1);
    expect(result.events).toEqual([{ type: "dungeon.encounter_started", dungeonId: "undercity", encounterId: "encounter-cmd-explore", floor: 1, room: 1 }]);
  });

  it("selects only an unlocked floor without starting an encounter", () => {
    const selected = applyDungeonCommand({ ...state(), highestFloorReached: 3, dungeonProgress: createUndercityProgress(["hero-1"], 1) }, { type: "dungeon.select_floor", floor: 2 });
    expect(selected.state).toMatchObject({ activeDungeonFloor: 2, activeDungeonRoom: 1, currentEncounter: null, autoExplore: false });
    expect(() => applyDungeonCommand(state(), { type: "dungeon.select_floor", floor: 2 })).toThrow("requested dungeon floor is not available");
  });

  it("resolves the active encounter server-side with transcript, reward and progression", () => {
    const started = applyDungeonCommand(state(), { type: "dungeon.explore", floor: 1, commandId: "cmd-resolve" });
    const resolved = applyDungeonCommand(started.state, { type: "dungeon.resolve", commandId: "cmd-resolve-result" }, fixedRng());
    expect(resolved.state.currentEncounter).toBeNull();
    expect(resolved.state.activeDungeonRoom).toBe(2);
    expect(resolved.state.resources?.gold).toBeGreaterThan(0);
    expect(resolved.state.encounterHistory).toHaveLength(1);
    expect(resolved.state.encounterHistory?.[0]).toMatchObject({
      encounterId: "encounter-cmd-resolve",
      floor: 1,
      room: 1,
      initialActors: {
        v: 1,
        h: [["hero-1", expect.any(String), 20, 20, 10, 10, 0]],
        b: expect.any(String),
        e: expect.any(Array),
      },
    });
    expect(resolved.events[0]).toEqual({
      type: "dungeon.encounter_resolved",
      dungeonId: "undercity",
      encounterId: "encounter-cmd-resolve",
    });
  });

  it("continues the expedition after a failed non-combat encounter without wiping living heroes", () => {
    const progress = createUndercityProgress(["hero-1"], 19);
    progress.expedition.floor = 20;
    progress.expedition.room = 1;
    const source: DungeonState = {
      ...state(),
      activeDungeonFloor: 20,
      highestFloorReached: 20,
      dungeonProgress: progress,
      heroes: [makeHero({
        id: "hero-1",
        isActive: true,
        currentHp: 10_000,
        calculatedStats: { ...makeHero().calculatedStats, maxHp: 10_000, hp: 10_000 },
      })],
    };
    const started = applyDungeonCommand(source, { type: "dungeon.explore", floor: 20, commandId: "failed-challenge" });
    const failedChallengeRng: DungeonRng = { next: () => 0.6, nextInt: () => 0 };

    const resolved = applyDungeonCommand(started.state, { type: "dungeon.resolve" }, failedChallengeRng);

    expect(resolved.state.encounterHistory.at(-1)).toMatchObject({ kind: "trap", outcome: "defeat" });
    expect(resolved.state).toMatchObject({ activeDungeonFloor: 20, activeDungeonRoom: 2, autoExplore: true });
    expect(resolved.state.dungeonProgress.expedition).toMatchObject({ floor: 20, room: 2, halted: false, haltReason: null });
    expect(resolved.state.heroes[0]).toMatchObject({ id: "hero-1", isActive: true });
    expect(resolved.state.heroes[0].currentHp).toBeGreaterThan(0);
  });

  it("resolves with only the heroes captured when the encounter started", () => {
    const participant = makeHero({ id: "captured", isActive: true });
    const lateHero = makeHero({ id: "late", isActive: false, status: "resting" });
    const room = getDungeonRoomCount(1);
    const progress = createUndercityProgress([participant.id, lateHero.id]);
    progress.expedition.room = room;
    const started = applyDungeonCommand({
      ...state(),
      heroes: [participant, lateHero],
      activeDungeonRoom: room,
      dungeonProgress: progress,
    }, { type: "dungeon.explore", floor: 1, commandId: "captured-roster" });
    expect(started.state.currentEncounter?.participantHeroIds).toEqual([participant.id]);

    const activatedLateHero = { ...lateHero, isActive: true, status: "idle" as const };
    const resolved = applyDungeonCommand({
      ...started.state,
      heroes: [participant, activatedLateHero],
    }, { type: "dungeon.resolve" }, fixedRng());

    expect(resolved.state.heroes.find((hero) => hero.id === lateHero.id)).toEqual(activatedLateHero);
    expect(resolved.state.encounterHistory.at(-1)?.transcript.some((event) => event.heroId === lateHero.id)).toBe(false);
  });

  it("matches the sequential state and RNG in one automatic transition", () => {
    const source = state();
    const explored = applyTownCommand(source, {
      type: "dungeon.explore",
      floor: 1,
      commandId: "composite-parity",
    });
    const sequential = applyTownCommand(explored.state, {
      type: "dungeon.resolve",
      commandId: "sequential-resolve",
    });
    const composite = applyTownCommand(source, {
      type: "dungeon.auto_advance",
      floor: 1,
      commandId: "composite-parity",
    });

    expect(composite.state).toEqual(sequential.state);
    expect(composite.events).toEqual([...explored.events, ...sequential.events]);
    expect(composite.state.rngState).toEqual(sequential.state.rngState);
  });

  it("refuses the composite transition when automatic exploration is disabled", () => {
    expect(() => applyTownCommand({ ...state(), autoExplore: false }, {
      type: "dungeon.auto_advance",
      floor: 1,
      commandId: "disabled-auto",
    })).toThrowError("automatic exploration is disabled");
  });

  it("persists only the last fifteen resolved encounters", () => {
    let current: DungeonState = {
      ...state(),
      activeDungeonFloor: 10,
      highestFloorReached: 10,
      dungeonProgress: { ...createUndercityProgress(["hero-1"], 9), expedition: { ...createUndercityProgress(["hero-1"], 9).expedition, floor: 10, room: 1 } },
      heroes: [makeHero({
        id: "hero-1",
        isActive: true,
        currentHp: 10_000,
        calculatedStats: {
          ...makeHero().calculatedStats,
          maxHp: 10_000,
          hp: 10_000,
          physicalDamage: 1_000_000,
        },
      })],
    };
    for (let index = 0; index < 16; index += 1) {
      current.heroes = (current.heroes ?? []).map((hero) => ({
        ...hero,
        isActive: true,
        status: "idle",
        currentHp: 100_000,
        calculatedStats: {
          ...hero.calculatedStats,
          maxHp: 100_000,
          hp: 100_000,
          physicalDamage: 1_000_000,
        },
      }));
      current = applyDungeonCommand(current, {
        type: "dungeon.explore",
        floor: 10,
        commandId: `history-${index}`,
      }).state;
      current = applyDungeonCommand(current, { type: "dungeon.resolve" }, fixedRng()).state;
    }
    expect(current.encounterHistory).toHaveLength(15);
    expect(current.encounterHistory.every((encounter) => encounter.initialActors?.v === 1)).toBe(true);
    expect(current.encounterHistory?.[0]).toMatchObject({ encounterId: "encounter-history-1", room: 2 });
    expect(current.encounterHistory?.[14]).toMatchObject({ encounterId: "encounter-history-15", room: 16 });
  });

  it("normalizes a legacy room unless its encounter is still active", () => {
    const normalized = applyDungeonCommand({
      ...state(),
      activeDungeonRoom: 50,
      dungeonProgress: { ...state().dungeonProgress, expedition: { ...state().dungeonProgress.expedition, room: 50 } },
    }, { type: "dungeon.auto_explore", enabled: false });
    expect(normalized.state.activeDungeonRoom).toBe(5);

    const legacyEncounter = applyDungeonCommand({
      ...state(),
      activeDungeonRoom: 50,
      dungeonProgress: { ...state().dungeonProgress, expedition: { ...state().dungeonProgress.expedition, room: 50 } },
      heroes: [makeHero({
        id: "hero-1",
        isActive: true,
        currentHp: 100_000,
        calculatedStats: {
          ...makeHero().calculatedStats,
          maxHp: 100_000,
          hp: 100_000,
          physicalDamage: 1_000_000,
        },
      })],
      currentEncounter: {
        encounterId: "encounter-legacy",
        kind: "pending",
        status: "active",
        dungeonId: "undercity",
        participantHeroIds: ["hero-1"],
        floor: 1,
        room: 50,
      },
    }, { type: "dungeon.resolve" }, fixedRng());
    expect(legacyEncounter.state.activeDungeonFloor).toBe(2);
    expect(legacyEncounter.state.activeDungeonRoom).toBe(1);
  });

  it("replays the same server RNG sequence with an injected generator", () => {
    const started = applyDungeonCommand(state(), { type: "dungeon.explore", floor: 1, commandId: "cmd-rng" });
    const first = applyDungeonCommand(started.state, { type: "dungeon.resolve" }, fixedRng());
    const second = applyDungeonCommand(started.state, { type: "dungeon.resolve" }, fixedRng());
    expect(second).toEqual(first);
    expect(second.state.encounterHistory[0].initialActors).toEqual(first.state.encounterHistory[0].initialActors);
  });

  it("retreats an active encounter without reward or progression", () => {
    const started = applyDungeonCommand(state(), { type: "dungeon.explore", floor: 1, commandId: "cmd-retreat" });
    const retreated = applyDungeonCommand(started.state, { type: "dungeon.retreat", commandId: "cmd-retreat-result" });
    expect(retreated.state.currentEncounter).toBeNull();
    expect(retreated.state.activeDungeonRoom).toBe(1);
    expect(retreated.state.resources?.gold).toBe(0);
    expect(retreated.state.autoExplore).toBe(false);
    expect(retreated.state.heroes?.[0]).toMatchObject({ isActive: false, status: "idle" });
    expect(retreated.events[0]).toMatchObject({ type: "dungeon.retreat", encounterId: "encounter-cmd-retreat" });
  });

  it("returns the party to camp even without an active encounter", () => {
    expect(() => applyDungeonCommand(state(), { type: "dungeon.resolve" })).toThrowError("there is no active encounter");
    const retreated = applyDungeonCommand(state(), { type: "dungeon.retreat" });
    expect(retreated.state).toMatchObject({ currentEncounter: null, autoExplore: false });
    expect(retreated.state.heroes?.[0]).toMatchObject({ isActive: false, status: "idle" });
    expect(retreated.events[0]).toMatchObject({ type: "dungeon.retreat", encounterId: null });
  });

  it("rejects encounter resolution without the canonical RNG", () => {
    const started = applyDungeonCommand(state(), { type: "dungeon.explore", floor: 1, commandId: "rng-required" });
    expect(() => applyDungeonCommand(started.state, { type: "dungeon.resolve" })).toThrowError("canonical RNG is required");
  });

  it("toggles auto-exploration only for an online command with an active hero", () => {
    const enabled = applyDungeonCommand(state(), { type: "dungeon.auto_explore", enabled: true });
    expect(enabled.state.autoExplore).toBe(true);
    const started = applyDungeonCommand(enabled.state, { type: "dungeon.explore", floor: 1, commandId: "auto-start" });
    expect(started.state.autoExplore).toBe(true);
    const resolved = applyDungeonCommand(started.state, { type: "dungeon.resolve" }, fixedRng());
    expect(resolved.state.autoExplore).toBe(true);
    const disabled = applyDungeonCommand(enabled.state, { type: "dungeon.auto_explore", enabled: false });
    expect(disabled.state.autoExplore).toBe(false);
    expect(() => applyDungeonCommand({ ...state(), heroes: [] }, { type: "dungeon.auto_explore", enabled: true })).toThrowError("at least one active hero is required");
  });

  it("keeps automatic exploration paused for a prayer without blocking other active heroes", () => {
    const source: DungeonState = {
      ...state(),
      autoExplore: false,
      heroes: [
        makeHero({ id: "hero-prayer", level: 10, isActive: false, status: "resting" }),
        makeHero({ id: "hero-ready", isActive: true, status: "idle" }),
      ],
      pendingClassTransitions: [{
        heroId: "hero-prayer",
        fromClass: "Novice",
        fromTier: 0,
        toTier: 1,
        originLevel: 10,
        wasActive: true,
        previousStatus: "idle",
        reason: "prayer",
        candidates: [
          { classType: "Guerrier", affinity: 0.91 },
          { classType: "Pugiliste", affinity: 0.905 },
        ],
      }],
    };

    const resumed = applyDungeonCommand(source, {
      type: "dungeon.auto_explore",
      enabled: true,
    });
    expect(resumed.state.autoExplore).toBe(true);
    const started = applyDungeonCommand(source, {
      type: "dungeon.explore",
      floor: 1,
      commandId: "other-hero-explores",
    });
    expect(started.state.currentEncounter).toMatchObject({
      encounterId: "encounter-other-hero-explores",
      status: "active",
    });
  });
});
