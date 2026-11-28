import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDungeonAutomation } from "../../src/hooks/useDungeonAutomation";
import type { GameCommand } from "../../src/domain/commands";
import { DUNGEON_AUTO_EXPLORE_DELAY_MS } from "../../src/domain/encounterPlayback";
import type { CanonicalActiveDungeonEncounter } from "../../shared/contracts/authoritative";

describe("dungeon automation hook", () => {
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  });
  it("serializes exploration and resolution for an empty room", async () => {
    const dispatchCommand = vi.fn(async () => true);
    const leaderRef = { current: true };
    const { result } = renderHook(() => useDungeonAutomation({
      activeFloor: 3,
      autoExplore: false,
      currentEncounter: null,
      enabled: true,
      leaderRef,
      dispatchCommand,
    }));

    let resolved = false;
    await act(async () => { resolved = await result.current.exploreAndResolve(); });
    expect(resolved).toBe(true);
    expect(dispatchCommand.mock.calls).toEqual([
      [{ type: "dungeon.explore", floor: 3 }, { interactive: true }],
      [{ type: "dungeon.resolve" }, { interactive: true }],
    ]);
    expect(result.current.isRunning).toBe(false);
  });

  it("blocks retries after a failed command until explicitly unblocked", async () => {
    const dispatchCommand = vi.fn(async () => false);
    const { result } = renderHook(() => useDungeonAutomation({
      activeFloor: 1,
      autoExplore: false,
      currentEncounter: null,
      enabled: true,
      leaderRef: { current: true },
      dispatchCommand,
    }));

    await act(async () => { await result.current.exploreAndResolve(false); });
    await act(async () => { await result.current.exploreAndResolve(false); });
    expect(dispatchCommand).toHaveBeenCalledOnce();

    act(() => result.current.setBlocked(false));
    await act(async () => { await result.current.exploreAndResolve(false); });
    expect(dispatchCommand).toHaveBeenCalledTimes(2);
  });

  it("blocks automation before dispatching a retreat", async () => {
    const dispatchCommand = vi.fn(async () => true);
    const { result } = renderHook(() => useDungeonAutomation({
      activeFloor: 1,
      autoExplore: false,
      currentEncounter: null,
      enabled: true,
      leaderRef: { current: true },
      dispatchCommand,
    }));

    await act(async () => { await result.current.retreat(); });
    expect(dispatchCommand).toHaveBeenCalledWith({ type: "dungeon.retreat" });
    await act(async () => { await result.current.exploreAndResolve(); });
    expect(dispatchCommand).toHaveBeenCalledOnce();
  });

  it("starts the next automatic room after the configured delay", async () => {
    vi.useFakeTimers();
    const dispatchCommand = vi.fn(async () => true);
    renderHook(() => useDungeonAutomation({
      activeFloor: 4,
      autoExplore: true,
      currentEncounter: null,
      enabled: true,
      leaderRef: { current: true },
      dispatchCommand,
    }));

    await act(async () => { await vi.advanceTimersByTimeAsync(DUNGEON_AUTO_EXPLORE_DELAY_MS - 1); });
    expect(dispatchCommand).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(dispatchCommand.mock.calls).toEqual([
      [{ type: "dungeon.auto_advance", floor: 4 }, { interactive: false }],
    ]);
  });

  it.each(["hidden", "prerender"] as const)(
    "suspends automatic rooms while %s and resumes after becoming visible",
    async (visibilityState) => {
    vi.useFakeTimers();
    Object.defineProperty(document, "visibilityState", { configurable: true, value: visibilityState });
    const dispatchCommand = vi.fn(async () => true);
    renderHook(() => useDungeonAutomation({
      activeFloor: 4,
      autoExplore: true,
      currentEncounter: null,
      enabled: true,
      leaderRef: { current: true },
      dispatchCommand,
    }));

    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(dispatchCommand).not.toHaveBeenCalled();

    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    await act(async () => { await vi.advanceTimersByTimeAsync(DUNGEON_AUTO_EXPLORE_DELAY_MS); });
    expect(dispatchCommand).toHaveBeenCalledOnce();
    expect(dispatchCommand).toHaveBeenCalledWith(
      { type: "dungeon.auto_advance", floor: 4 },
      { interactive: false },
    );
    },
  );

  it("automatically resolves an encounter already present", async () => {
    let currentEncounter: CanonicalActiveDungeonEncounter | null = {
      encounterId: "encounter-1",
    } as CanonicalActiveDungeonEncounter;
    const dispatchCommand = vi.fn(async () => {
      currentEncounter = null;
      return true;
    });
    renderHook(() => useDungeonAutomation({
      activeFloor: 2,
      autoExplore: false,
      currentEncounter,
      enabled: true,
      leaderRef: { current: true },
      dispatchCommand,
    }));

    await waitFor(() => expect(dispatchCommand).toHaveBeenCalledWith(
      { type: "dungeon.resolve" },
      { interactive: false },
    ));
    expect(dispatchCommand).toHaveBeenCalledOnce();
  });

  it("does not start resolution after the document becomes hidden during exploration", async () => {
    let releaseExplore!: (value: boolean) => void;
    const explore = new Promise<boolean>((resolve) => { releaseExplore = resolve; });
    const activeEncounter = { encounterId: "encounter-hidden" } as CanonicalActiveDungeonEncounter;
    const dispatchCommand = vi.fn((command: GameCommand) => command.type === "dungeon.explore"
      ? explore
      : Promise.resolve(true));
    const { result, rerender } = renderHook(
      ({ currentEncounter }) => useDungeonAutomation({
        activeFloor: 1,
        autoExplore: false,
        currentEncounter,
        enabled: true,
        leaderRef: { current: true },
        dispatchCommand,
      }),
      { initialProps: { currentEncounter: null as CanonicalActiveDungeonEncounter | null } },
    );

    let sequence!: Promise<boolean>;
    act(() => { sequence = result.current.exploreAndResolve(); });
    await waitFor(() => expect(dispatchCommand).toHaveBeenCalledOnce());
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    await act(async () => {
      releaseExplore(true);
      await sequence;
    });
    expect(dispatchCommand).not.toHaveBeenCalledWith(
      { type: "dungeon.resolve" },
      expect.anything(),
    );

    rerender({ currentEncounter: activeEncounter });
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    await waitFor(() => expect(dispatchCommand).toHaveBeenCalledWith(
      { type: "dungeon.resolve" },
      { interactive: false },
    ));
  });

  it("does not resolve after a retreat requested during exploration", async () => {
    let releaseExplore!: (value: boolean) => void;
    let releaseRetreat!: (value: boolean) => void;
    const explore = new Promise<boolean>((resolve) => { releaseExplore = resolve; });
    const retreat = new Promise<boolean>((resolve) => { releaseRetreat = resolve; });
    const dispatchCommand = vi.fn((command: GameCommand) => {
      if (command.type === "dungeon.explore") return explore;
      if (command.type === "dungeon.retreat") return retreat;
      return Promise.resolve(true);
    });
    const { result } = renderHook(() => useDungeonAutomation({
      activeFloor: 1,
      autoExplore: false,
      currentEncounter: null,
      enabled: true,
      leaderRef: { current: true },
      dispatchCommand,
    }));

    let sequence!: Promise<boolean>;
    act(() => {
      sequence = result.current.exploreAndResolve();
    });
    await waitFor(() => expect(dispatchCommand).toHaveBeenCalledWith(
      { type: "dungeon.explore", floor: 1 },
      { interactive: true },
    ));
    let retreating!: Promise<boolean>;
    act(() => {
      retreating = result.current.retreat();
    });
    await waitFor(() => expect(dispatchCommand).toHaveBeenCalledWith({ type: "dungeon.retreat" }));
    await act(async () => {
      releaseExplore(true);
      releaseRetreat(true);
      await Promise.all([sequence, retreating]);
    });
    expect(dispatchCommand).not.toHaveBeenCalledWith(
      { type: "dungeon.resolve" },
      expect.anything(),
    );
  });
});
