import { describe, expect, it } from "vitest";
import { SKILLS_LIBRARY } from "../../shared/data/skills";
import { getDungeonCombatActionProfile } from "../../src/domain/dungeonCombatActionProfile";
import { getEncounterPlaybackIntervals } from "../../src/domain/encounterPlayback";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { createEncounterSceneTimeline, projectEncounterScene, type EncounterSceneStep } from "../../src/domain/encounterSceneProjection";
import { createReviewRecord } from "../browser/fixtures/reviewFights";

describe("combat coverage (CDI-135)", () => {
  it("gives each of the 36 active skills its own rendering", () => {
    const active = SKILLS_LIBRARY.filter((skill) => skill.type === "active");
    const neutral = active.filter((skill) => getDungeonCombatActionProfile(
      { type: `hero.skill.${skill.effect.type}`, skillId: skill.id } as EncounterSceneStep,
    ) === "neutral");
    expect(active).toHaveLength(36);
    expect(neutral.map(({ id }) => id)).toEqual([]);
  });

  it("keeps the result on screen while the rewards are read, without any technical notice", () => {
    const timeline = createEncounterSceneTimeline(createReviewRecord("full"));
    const victory = timeline.steps.findIndex((step) => step.result);
    const views = timeline.steps.map((_, index) => createDungeonCombatSceneView(
      projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }),
    ));
    expect(victory).toBeLessThan(timeline.steps.length - 1);
    expect(views.slice(0, victory).some((view) => view.neutralNotice || view.actionMode === "result")).toBe(false);
    for (const view of views.slice(victory)) {
      expect(view).toMatchObject({ actionMode: "result", result: "victory", neutralNotice: false });
      // Heroes who level up are celebrated one at a time, without any action of their own.
      expect(view.actors.filter((actor) => actor.levelReached).length).toBeLessThanOrEqual(1);
      expect(view.effects).toEqual([]);
      expect(view.actors.filter((actor) => actor.team === "heroes").every((actor) => actor.visualPose === "neutral")).toBe(true);
    }
    const levels = timeline.steps.filter((step) => step.type === "hero.level_up");
    expect(levels).toHaveLength(4);
    expect(views.flatMap((view) => view.actors).filter((actor) => actor.levelReached).map((actor) => [actor.name, actor.levelReached]))
      .toEqual([["Borin", 3], ["Céleste", 3], ["Maëlle", 3], ["Abel", 3]]);
    const intervals = getEncounterPlaybackIntervals(timeline);
    expect(levels.map((step) => intervals[step.index + 1])).toEqual([2000, 2000, 2000, 2000]);
  });

  it("shows no level on older records that do not give one", () => {
    const record = createReviewRecord("full");
    const timeline = createEncounterSceneTimeline({
      ...record,
      transcript: record.transcript.map(({ levelAfter: _levelAfter, ...event }) => event),
    });
    expect(timeline.steps.some((step) => step.levelReached)).toBe(false);
  });
});
