import { describe, expect, it } from "vitest";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { getEncounterPlaybackIntervals } from "../../src/domain/encounterPlayback";
import { createEncounterSceneTimeline, projectEncounterScene, XP_REWARD_TYPES } from "../../src/domain/encounterSceneProjection";
import { createReviewRecord } from "../browser/fixtures/reviewFights";

describe("experience after a fight", () => {
  const record = createReviewRecord("full");
  const timeline = createEncounterSceneTimeline(record);
  const entries = timeline.steps.filter((step) => XP_REWARD_TYPES.includes(step.type));
  const intervals = getEncounterPlaybackIntervals(timeline);

  it("shows the whole team at once, then never waits on experience again", () => {
    expect(entries.length).toBeGreaterThan(1);
    expect(entries.map((step) => intervals[step.index + 1])).toEqual([1600, ...entries.slice(1).map(() => 0)]);
    const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: entries[0].index + 1, complete: false }));
    expect(view.actors.filter((actor) => actor.xpGained)).toHaveLength(4);
  });

  it("waits only for what is drawn once the fight is over", () => {
    const end = timeline.steps.findIndex((step) => step.type === "encounter.victory");
    expect(end).toBeGreaterThan(0);
    for (const step of timeline.steps.slice(end + 1)) {
      expect(intervals[step.index + 1] > 0).toBe(Boolean(step.xpGains || step.levelReached));
    }
  });

  it("adds up what each hero won", () => {
    const logged = record.transcript.filter((event) => XP_REWARD_TYPES.includes(event.type)).reduce((total, event) => total + Number(event.xp), 0);
    expect(entries[0].xpGains?.reduce((total, gain) => total + gain.xp, 0)).toBe(logged);
  });

  it("adds no wait to older records that do not give the amount", () => {
    const old = createEncounterSceneTimeline({ ...record, transcript: record.transcript.map(({ xp: _xp, ...event }) => event) });
    const waits = getEncounterPlaybackIntervals(old);
    expect(old.steps.filter((step) => XP_REWARD_TYPES.includes(step.type)).every((step) => waits[step.index + 1] === 0)).toBe(true);
  });
});
