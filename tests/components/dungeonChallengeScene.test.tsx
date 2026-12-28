import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type {
  CanonicalDungeonEncounterRecord,
  CanonicalDungeonInitialActors,
} from "../../shared/contracts/authoritative";
import type { DungeonChallengeKind } from "../../shared/domain/dungeon-challenges";
import DungeonCombatScene from "../../src/components/dungeon/DungeonCombatScene";
import { getEncounterPlaybackIntervals } from "../../src/domain/encounterPlayback";
import {
  DUNGEON_CHALLENGE_KINDS,
  createDungeonChallengeSceneView,
} from "../../src/domain/dungeonChallengeScene";
import {
  createEncounterSceneTimeline,
  projectEncounterScene,
} from "../../src/domain/encounterSceneProjection";

const initialActors = {
  v: 1 as const,
  h: [
    ["hero-a", "Guerrier_Female_1", 40, 40, 20, 20, 0],
    ["hero-b", "Mage_Male_2", 36, 40, 18, 20, 0],
    ["hero-c", "Archer_Female_7", 32, 40, 16, 20, 0],
    ["hero-d", "Acolyte_Male_1", 28, 40, 14, 20, 0],
  ],
  e: [],
} satisfies CanonicalDungeonInitialActors;

const names = new Map([
  ["hero-a", "Ariane"],
  ["hero-b", "Milo"],
  ["hero-c", "Céleste"],
  ["hero-d", "Abel"],
]);

const expectedMotion = {
  trap: "idle",
  enigma: "idle",
  ambush: "idle",
  ritual: "idle",
  obstacle: "idle",
  negotiation: "idle",
} as const satisfies Record<DungeonChallengeKind, string>;

const nonFightSceneKinds = [
  ...DUNGEON_CHALLENGE_KINDS,
  "treasure",
  "rest",
] as const satisfies readonly Exclude<CanonicalDungeonEncounterRecord["kind"], "fight">[];
const nonFightSceneKindsAreExhaustive: Exclude<
  CanonicalDungeonEncounterRecord["kind"],
  "fight" | typeof nonFightSceneKinds[number]
> extends never ? true : never = true;

function challengeRecord(
  kind: DungeonChallengeKind,
  outcome: "victory" | "defeat",
): CanonicalDungeonEncounterRecord {
  const success = outcome === "victory";
  const consequence = success
    ? {
        sequence: 4,
        type: `challenge.${kind}.resolved`,
        heroId: "hero-c",
        heroName: "Céleste",
        heroChanges: kind === "enigma" || kind === "ritual"
          ? [{ heroId: "hero-c", manaBefore: 16, manaAfter: 20 }]
          : [],
        message: "L'épreuve est résolue.",
      }
    : {
        sequence: 4,
        type: `challenge.${kind}.consequence`,
        goldLost: kind === "negotiation" ? 7 : 0,
        heroChanges: kind === "trap" || kind === "ambush" || kind === "obstacle"
          ? initialActors.h.map(([heroId, , currentHp, maximumHp, currentMana]) => ({
              heroId,
              hpBefore: currentHp,
              hpAfter: currentHp - 2,
              heroMaxHp: maximumHp,
              manaBefore: currentMana,
              manaAfter: currentMana,
            }))
          : kind === "enigma" || kind === "ritual"
            ? [{ heroId: "hero-c", manaBefore: 16, manaAfter: 14 }]
            : [],
        message: "L'épreuve impose sa conséquence.",
      };
  const gold = success && (kind === "enigma" || kind === "ambush" || kind === "negotiation") ? 12 : 0;
  return {
    encounterId: `${kind}-${outcome}`,
    dungeonId: "undercity",
    kind,
    floor: 8,
    room: 4,
    outcome,
    roundCount: 0,
    enemy: null,
    initialActors,
    transcript: [
      { sequence: 0, type: "encounter.started", message: "Une épreuve se révèle." },
      {
        sequence: 1,
        type: "challenge.hero_selected",
        heroId: "hero-c",
        heroName: "Céleste",
        probabilityPercent: 72,
        message: "Céleste est choisie.",
      },
      {
        sequence: 2,
        type: "challenge.attempted",
        heroId: "hero-c",
        heroName: "Céleste",
        luckRoll: 4,
        score: 18,
        difficulty: 20,
        message: "Céleste tente l'épreuve.",
      },
      {
        sequence: 3,
        type: success ? "challenge.succeeded" : "challenge.failed",
        heroId: "hero-c",
        heroName: "Céleste",
        message: success ? "L'épreuve réussit." : "L'épreuve échoue.",
      },
      consequence,
      ...(gold > 0 ? [{ sequence: 5, type: "reward.gold", gold, message: `+${gold} or.` }] : []),
    ],
    rewards: { gold, loot: [] },
  };
}

function project(record: CanonicalDungeonEncounterRecord, visibleCount?: number) {
  const timeline = createEncounterSceneTimeline(record, names);
  const scene = projectEncounterScene(timeline, visibleCount === undefined
    ? undefined
    : { visibleCount, complete: false });
  return createDungeonChallengeSceneView(record, timeline, scene);
}

describe("dungeon challenge scene", () => {
  it("keeps the non-fight scene matrix exhaustive against the canonical union", () => {
    expect(nonFightSceneKindsAreExhaustive).toBe(true);
    expect(new Set(nonFightSceneKinds).size).toBe(8);
  });

  it.each(DUNGEON_CHALLENGE_KINDS)("stages the %s challenge with its own motion and selected hero", (kind) => {
    const view = project(challengeRecord(kind, "victory"));

    expect(view).toMatchObject({
      environment: "challenge-chamber",
      nonCombat: kind,
      nonCombatOutcome: "victory",
      result: null,
    });
    expect(view?.actors[0]).toMatchObject({ name: "Céleste", active: true, motion: expectedMotion[kind] });
    expect(view?.nonCombatDetails?.[0]).toBe("Épreuve réussie");
  });

  it("does not reveal the selected hero before the structured selection event", () => {
    const view = project(challengeRecord("enigma", "victory"), 1);

    expect(view?.actors.every((actor) => actor.active === false)).toBe(true);
    expect(view?.nonCombatDetails).toEqual(["Une épreuve se révèle."]);
  });

  it.each([["victory", "solved", "release"], ["defeat", "failed", "backlash"]] as const)("plays the riddle device step by step (%s)", (outcome, answer, end) => {
    const record = challengeRecord("enigma", outcome);
    const views = [1, 2, 3, 4, 5].map((count) => project(record, count));
    expect(views.map((view) => view?.enigmaPhase)).toEqual([undefined, undefined, "attempt", answer, end]);
    // Nobody aims at the device, and the chosen hero keeps the same place before walking up to it.
    expect(views.every((view) => view?.actors.every((actor) => actor.visualPose === "neutral" && actor.motion === "idle"))).toBe(true);
    expect(views.map((view) => view?.actors[0].name)).toEqual(Array(5).fill("Céleste"));
    expect(views[1]!.actors[0].standard.xPercent).toBeGreaterThan(views[0]!.actors[0].standard.xPercent);
    expect(views[4]!.actors.filter((actor) => actor.reaction === "impact").map((actor) => actor.name))
      .toEqual(outcome === "defeat" ? ["Céleste"] : []);
    // A room already finished does not replay the answer.
    expect(project(record)?.enigmaPhase).toBeUndefined();
    const timeline = createEncounterSceneTimeline(record, names);
    expect(getEncounterPlaybackIntervals(timeline).slice(2, 6)).toEqual([1200, 2600, 1000, 2000]);
  });

  it("moves only the device of its own room", () => {
    for (const kind of DUNGEON_CHALLENGE_KINDS) {
      const view = project(challengeRecord(kind, "defeat"), 3)!;
      const phases = Object.keys(view).filter((key) => key.endsWith("Phase") && view[key as keyof typeof view]);
      expect(phases).toEqual([`${kind}Phase`]);
    }
  });

  it.each([["victory", "solved", "release"], ["defeat", "failed", "strike"]] as const)("plays the negotiation step by step (%s)", (outcome, answer, end) => {
    const record = challengeRecord("negotiation", outcome);
    const views = [1, 2, 3, 4, 5].map((count) => project(record, count));
    expect(views.map((view) => view?.negotiationPhase)).toEqual([undefined, undefined, "attempt", answer, end]);
    expect(views.every((view) => view?.actors.length === 4 && view.actors.every((actor) => actor.team === "heroes" && actor.visualPose === "neutral" && actor.reaction !== "impact"))).toBe(true);
    expect(views.map((view) => view?.negotiationLoss)).toEqual([undefined, undefined, false, false, outcome === "defeat"]);
    expect(project(record)).toMatchObject({ negotiationPhase: end, negotiationSettled: true });
    expect(getEncounterPlaybackIntervals(createEncounterSceneTimeline(record, names)).slice(2, 6)).toEqual([1200, 2600, 1000, 2000]);
  });

  it("lets the merchant give a purse, take one, or leave with nothing", async () => {
    const poses = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>("[data-pose]")].map((pose) => pose.dataset.pose);
    const purse = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-negotiation-purse]")?.dataset.negotiationPurse;
    const deal = challengeRecord("negotiation", "victory"), refusal = challengeRecord("negotiation", "defeat");
    const { container, rerender, unmount } = render(<DungeonCombatScene view={project(deal, 3)!} />);
    await waitFor(() => expect(poses(container)).toEqual(["offer", "coat"]));
    // What they say is only a decoration: the result stays in the summary.
    expect(screen.getByTestId("dungeon-negotiation-talk")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByTestId("dungeon-negotiation-talk").textContent).toBe("");
    rerender(<DungeonCombatScene view={project(deal, 4)!} />);
    expect([poses(container), purse(container)]).toEqual([["coat", "purse", "offer"], "given"]);
    rerender(<DungeonCombatScene view={project(refusal, 5)!} />);
    expect([poses(container), purse(container)]).toEqual([["offer", "fist", "leave"], "taken"]);
    const poor = { ...refusal, transcript: refusal.transcript.map((event) => event.type === "challenge.negotiation.consequence" ? { ...event, goldLost: 0 } : event) };
    rerender(<DungeonCombatScene view={project(poor, 5)!} />);
    expect([poses(container), purse(container)]).toEqual([["fist", "leave"], undefined]);
    expect(project(poor)?.nonCombatDetails).toEqual(["Épreuve échouée · progression maintenue"]);
    rerender(<DungeonCombatScene view={project(refusal)!} />);
    expect(purse(container)).toBeUndefined();
    expect(screen.queryByTestId("dungeon-negotiation-talk")).toBeNull();
    unmount();
  });

  it.each([["victory", "solved", "release"], ["defeat", "failed", "strike"]] as const)("plays the ambush step by step (%s)", (outcome, answer, end) => {
    const record = challengeRecord("ambush", outcome);
    const views = [1, 2, 3, 4, 5].map((count) => project(record, count));
    expect(views.map((view) => view?.ambushPhase)).toEqual([undefined, undefined, "attempt", answer, end]);
    expect(views.every((view) => view?.actors.length === 4 && view.actors.every((actor) => actor.team === "heroes" && actor.visualPose === "neutral" && actor.motion === "idle"))).toBe(true);
    expect(views[3]!.actors.some((actor) => actor.reaction === "impact")).toBe(false);
    expect(views[4]!.actors.every((actor) => actor.reaction === "impact")).toBe(outcome === "defeat");
    expect(views[4]!.effects.every((effect) => effect.offset === 0)).toBe(true);
    // A room already finished does not replay the attack.
    expect(project(record)?.ambushPhase).toBeUndefined();
    expect(getEncounterPlaybackIntervals(createEncounterSceneTimeline(record, names)).slice(2, 6)).toEqual([1200, 2600, 1000, 2000]);
  });

  it.each([["victory", "solved", "release"], ["defeat", "failed", "drain"]] as const)("plays the ritual step by step (%s)", (outcome, answer, end) => {
    const record = challengeRecord("ritual", outcome);
    const views = [1, 2, 3, 4, 5].map((count) => project(record, count));
    expect(views.map((view) => view?.ritualPhase)).toEqual([undefined, undefined, "attempt", answer, end]);
    expect(views.every((view) => view?.actors.every((actor) => actor.visualPose === "neutral" && actor.motion === "idle"))).toBe(true);
    // A broken ritual costs its price to the chosen hero alone.
    expect(views[4]!.actors.filter((actor) => actor.reaction === "impact").map((actor) => actor.name))
      .toEqual(outcome === "defeat" ? ["Céleste"] : []);
    expect(views[4]!.effects.every((effect) => effect.offset === 0)).toBe(true);
    // A room already finished keeps the colour or the fall of its flame, without playing it again.
    expect(project(record)).toMatchObject({ ritualPhase: end, ritualSettled: true });
    expect(getEncounterPlaybackIntervals(createEncounterSceneTimeline(record, names)).slice(2, 6)).toEqual([1200, 2600, 1000, 2000]);
  });

  it.each([["victory", "solved", "release"], ["defeat", "failed", "strike"]] as const)("forces the obstacle step by step (%s)", (outcome, answer, end) => {
    const record = challengeRecord("obstacle", outcome);
    const views = [1, 2, 3, 4, 5].map((count) => project(record, count));
    expect(views.map((view) => view?.obstaclePhase)).toEqual([undefined, undefined, "attempt", answer, end]);
    expect(views.every((view) => view?.actors.every((actor) => actor.visualPose === "neutral" && actor.motion === "idle"))).toBe(true);
    expect(views.map((view) => view?.actors[0].name)).toEqual(Array(5).fill("Céleste"));
    // The falling stones hurt the whole group at the same moment, and nobody before.
    expect(views[3]!.actors.some((actor) => actor.reaction === "impact")).toBe(false);
    expect(views[4]!.actors.every((actor) => actor.reaction === "impact")).toBe(outcome === "defeat");
    expect(views[4]!.effects.every((effect) => effect.offset === 0)).toBe(true);
    // A room already finished keeps its wall open or damaged, without playing it again.
    expect(project(record)).toMatchObject({ obstaclePhase: end, obstacleSettled: true });
    expect(getEncounterPlaybackIntervals(createEncounterSceneTimeline(record, names)).slice(2, 6)).toEqual([1200, 2600, 1000, 2000]);
  });

  it("builds the wall from its pieces, and drops stones on the group only when the damage lands", async () => {
    const record = challengeRecord("obstacle", "defeat");
    const { container, rerender, unmount } = render(<DungeonCombatScene view={project(record, 3)!} />);
    await waitFor(() => expect(container.querySelectorAll("[data-obstacle-piece]")).toHaveLength(9));
    expect(screen.getAllByTestId("dungeon-non-combat-accessory")).toHaveLength(1);
    expect(screen.queryByTestId("dungeon-obstacle-effects")).toBeNull();
    rerender(<DungeonCombatScene view={project(record, 4)!} />);
    expect(screen.queryByTestId("dungeon-obstacle-effects")).toBeNull();
    rerender(<DungeonCombatScene view={project(record, 5)!} />);
    await waitFor(() => expect(container.querySelectorAll("[data-obstacle-hit]")).toHaveLength(4));
    rerender(<DungeonCombatScene view={project(record)!} />);
    expect(screen.queryByTestId("dungeon-obstacle-effects")).toBeNull();
    expect(screen.getByTestId("dungeon-obstacle-wall").dataset).toMatchObject({ phase: "strike", settled: "true" });
    unmount();
  });

  it("keeps the flame of the ritual apart, then gives mana to all or takes it from one", () => {
    const { container, rerender, unmount } = render(<DungeonCombatScene view={project(challengeRecord("ritual", "victory"), 3)!} />);
    const count = (selector: string) => container.querySelectorAll(selector).length;
    expect(count('[data-visual-key="encounter:challenge:ritual"]')).toBe(2);
    expect(screen.getAllByTestId("dungeon-non-combat-accessory")).toHaveLength(1);
    expect([count("[data-ritual-gift]"), count("[data-ritual-drain]")]).toEqual([0, 0]);
    rerender(<DungeonCombatScene view={project(challengeRecord("ritual", "victory"), 5)!} />);
    expect([count("[data-ritual-gift]"), count("[data-ritual-drain]")]).toEqual([4, 0]);
    unmount();
    const failed = project(challengeRecord("ritual", "defeat"), 5)!;
    const lost = render(<DungeonCombatScene view={failed} />);
    const drained = [...lost.container.querySelectorAll<SVGElement>("[data-ritual-drain]")].map((thread) => thread.dataset.ritualDrain);
    expect(drained).toEqual(Array(3).fill(failed.actors[0].id));
    lost.unmount();
  });

  it("opens eyes around the group without a device, then claws everybody only when surprised", () => {
    const record = challengeRecord("ambush", "defeat");
    const { container, rerender, unmount } = render(<DungeonCombatScene view={project(record, 3)!} />);
    expect(container.querySelectorAll("[data-ambush-eyes]")).toHaveLength(8);
    expect(screen.queryByTestId("dungeon-non-combat-accessory")).toBeNull();
    expect(screen.queryAllByTestId("dungeon-creature-strike")).toHaveLength(0);
    rerender(<DungeonCombatScene view={project(record, 5)!} />);
    const strikes = screen.getAllByTestId("dungeon-creature-strike");
    expect(strikes.map((strike) => strike.dataset.contactStyle)).toEqual(Array(4).fill("claw"));
    rerender(<DungeonCombatScene view={project(record)!} />);
    expect(screen.queryByTestId("dungeon-ambush-effects")).toBeNull();
    unmount();
    expect(project(challengeRecord("ambush", "victory"), 5)!.effects.some((effect) => effect.contact)).toBe(false);
  });

  it.each([["victory", "solved", "release"], ["defeat", "failed", "strike"]] as const)("plays the trap step by step (%s)", (outcome, answer, end) => {
    const record = challengeRecord("trap", outcome);
    const views = [1, 2, 3, 4, 5].map((count) => project(record, count));
    expect(views.map((view) => view?.trapPhase)).toEqual([undefined, undefined, "attempt", answer, end]);
    expect(views.every((view) => view?.actors.every((actor) => actor.visualPose === "neutral" && actor.motion === "idle"))).toBe(true);
    expect(views.map((view) => view?.actors[0].name)).toEqual(Array(5).fill("Céleste"));
    expect(views[1]!.actors[0].standard.xPercent).toBeGreaterThan(views[0]!.actors[0].standard.xPercent);
    // A sprung trap hurts the whole group at the same moment, and nobody before.
    expect(views[3]!.actors.some((actor) => actor.reaction === "impact")).toBe(false);
    expect(views[4]!.actors.every((actor) => actor.reaction === "impact")).toBe(outcome === "defeat");
    expect(views[4]!.effects.every((effect) => effect.offset === 0)).toBe(true);
    // A room already finished keeps the trap shut or open, without playing its effects again.
    expect(project(record)).toMatchObject({ trapPhase: end, trapSettled: true });
    const timeline = createEncounterSceneTimeline(record, names);
    expect(getEncounterPlaybackIntervals(timeline).slice(2, 6)).toEqual([1200, 2600, 1000, 2000]);
  });

  it("draws the jaws of the trap apart, and bites the group only when the damage lands", async () => {
    const record = challengeRecord("trap", "defeat");
    const { container, rerender, unmount } = render(<DungeonCombatScene view={project(record, 3)!} />);
    // Nothing announces the outcome while the hero works on the trap, nor when the jaws snap.
    expect(screen.queryByTestId("dungeon-trap-effects")).toBeNull();
    rerender(<DungeonCombatScene view={project(record, 4)!} />);
    expect(screen.queryByTestId("dungeon-trap-effects")).toBeNull();
    rerender(<DungeonCombatScene view={project(record, 5)!} />);
    expect(container.querySelectorAll('[data-visual-key="encounter:challenge:trap"]')).toHaveLength(3);
    expect(screen.getAllByTestId("dungeon-non-combat-accessory")).toHaveLength(1);
    await waitFor(() => expect(container.querySelectorAll("[data-trap-bite]")).toHaveLength(4));
    rerender(<DungeonCombatScene view={project(record)!} />);
    expect(screen.queryByTestId("dungeon-trap-effects")).toBeNull();
    unmount();
  });

  it("keeps party damage, selected mana loss and negotiation gold loss exact", () => {
    const trap = project(challengeRecord("trap", "defeat"));
    const enigma = project(challengeRecord("enigma", "defeat"));
    const negotiation = project(challengeRecord("negotiation", "defeat"));

    expect(trap?.effects).toHaveLength(4);
    expect(trap?.effects.map((effect) => effect.label)).toEqual(["−2", "−2", "−2", "−2"]);
    expect(trap?.actors.every((actor) => actor.state !== "ko")).toBe(true);
    expect(enigma?.effects).toMatchObject([
      { targetActorId: expect.stringContaining("hero-c"), kind: "mana-spent", label: "PM −2 · 14/20" },
    ]);
    expect(negotiation?.nonCombatDetails).toEqual([
      "Épreuve échouée · progression maintenue",
      "Or −7",
    ]);
  });

  it.each(DUNGEON_CHALLENGE_KINDS)("keeps a failed %s challenge distinct from a wipe", (kind) => {
    const view = project(challengeRecord(kind, "defeat"));
    expect(view).toMatchObject({
      nonCombat: kind,
      nonCombatOutcome: "defeat",
      result: null,
    });
    expect(view?.nonCombatDetails?.[0]).toBe("Épreuve échouée · progression maintenue");
  });

  it("keeps an incomplete historical challenge useful without inventing an actor or value", () => {
    const legacy = {
      encounterId: "legacy-trap",
      dungeonId: "undercity",
      kind: "trap",
      floor: 2,
      room: 3,
      outcome: "defeat",
      roundCount: 0,
      enemy: null,
      transcript: [{ sequence: 4, type: "future.challenge", message: "Ancienne épreuve conservée." }],
      rewards: { gold: 0, loot: [] },
    } satisfies CanonicalDungeonEncounterRecord;

    expect(project(legacy)).toMatchObject({
      actors: [],
      effects: [],
      nonCombatDetails: ["Épreuve échouée · progression maintenue"],
      actionSummary: "Ancienne épreuve conservée.",
    });
  });

  it("renders a failed challenge without a combat defeat overlay", () => {
    const view = project(challengeRecord("ambush", "defeat"));
    if (!view) throw new Error("challenge view missing");
    render(<DungeonCombatScene view={view} animationsEnabled={false} />);

    expect(screen.queryByTestId("dungeon-combat-result")).not.toBeInTheDocument();
    expect(screen.getByText("Épreuve échouée · progression maintenue")).toBeVisible();
    expect(screen.getByRole("list", { name: "Embuscade" })).toBeVisible();
  });
});
