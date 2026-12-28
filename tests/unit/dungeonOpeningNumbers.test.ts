import { describe, expect, it } from "vitest";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../src/domain/encounterSceneProjection";
import { createReviewRecord } from "../browser/fixtures/reviewFights";

describe("numbers at the start of a fight", () => {
  const record = createReviewRecord("full");
  // A real enemy of this fight, with the health it has when the fight opens.
  const timelineEnemy = createEncounterSceneTimeline(record).actors.find((actor) => actor.team === "enemies")!;
  const labels = (extra: Record<string, unknown>) => {
    const timeline = createEncounterSceneTimeline({
      ...record,
      transcript: [{
        sequence: 0, type: "encounter.started", category: "info", message: "Le combat commence.",
        monsterId: timelineEnemy.sourceId, enemyHp: timelineEnemy.currentHp, enemyMaxHp: timelineEnemy.maximumHp, ...extra,
      }],
    } as typeof record);
    return createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: 1, complete: false }))
      .effects.map((effect) => effect.label);
  };

  it("shows no number when the log only states the health of an enemy", () => {
    expect(labels({})).toEqual([]);
  });

  it("still shows a hit that deals no damage", () => {
    expect(labels({ type: "hero.hit", damage: 0 })).toEqual(["−0"]);
  });
});
