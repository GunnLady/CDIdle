import { describe, expect, it } from "vitest";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { createDungeonNonCombatSceneView } from "../../src/domain/dungeonNonCombatScene";
import {
  createEncounterSceneTimeline, projectEncounterScene, type EncounterSceneReward,
} from "../../src/domain/encounterSceneProjection";
import { createReviewRecord } from "../browser/fixtures/reviewFights";

const reward = (kind: EncounterSceneReward["kind"], amount: number, contentId: string | null = null, name: string | null = null) => (
  { kind, amount, contentId, name, rarity: null }
);

describe("rewards of a won fight", () => {
  const record = createReviewRecord("full");
  const timeline = createEncounterSceneTimeline(record);
  const scene = projectEncounterScene(timeline, { visibleCount: timeline.steps.length, complete: true });
  const lines = (rewards: EncounterSceneReward[], result: "victory" | "defeat" = "victory") => (
    createDungeonCombatSceneView({ ...scene, rewards, result }).resultRewards
  );

  it("adds up the same reward and always shows a real name", () => {
    expect(lines([
      reward("gold", 1534), reward("gold", 1280),
      reward("material", 5, "refined_metal"), reward("material", 5, "refined_metal", "Métal raffiné"),
      reward("item", 1, "progression_cloak"), reward("blueprint", 1, "progression_cloak"),
    ])).toEqual(["+2814 or", "Métal raffiné ×10", "Cape évolutive ×1", "Plan · Cape évolutive"]);
  });

  it("shows nothing without a reward or after a defeat", () => {
    expect(lines([reward("empty", 0)])).toBeUndefined();
    expect(lines([reward("gold", 5)], "defeat")).toBeUndefined();
  });
});

describe("announcement of a challenge", () => {
  it("shows only the name of the challenge, and leaves other summaries as they are", () => {
    const record = createReviewRecord("riddle");
    const timeline = createEncounterSceneTimeline(record);
    const view = createDungeonNonCombatSceneView(record, timeline, projectEncounterScene(timeline, { visibleCount: 1, complete: false }));
    const name = timeline.steps[0].summary?.match(/« (.+) »/)?.[1];
    expect(name).toBeTruthy();
    expect(view?.nonCombatDetails).toEqual([name]);
  });
});
