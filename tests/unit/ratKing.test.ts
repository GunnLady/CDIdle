import { describe, expect, it } from "vitest";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { getEncounterPlaybackIntervals } from "../../src/domain/encounterPlayback";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../src/domain/encounterSceneProjection";
import { createReviewRecord } from "../browser/fixtures/reviewFights";

describe("the Rat King in a real fight (CDI-127)", () => {
  const record = createReviewRecord("king");
  const timeline = createEncounterSceneTimeline(record);
  const played = timeline.steps.map((step, index) => ({
    step, view: createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false })),
  }));
  const king = (view: typeof played[number]["view"]) => view.actors.find((actor) => actor.team === "enemies" && actor.visualKey?.startsWith("undercity:rat-king:c"))!;
  const change = played.findIndex(({ view }) => king(view).transformedFrom);

  it("changes form once, alone, at the round that follows the death of the last guard", () => {
    expect(played.filter(({ view }) => king(view).transformedFrom)).toHaveLength(1);
    const { step, view } = played[change];
    const deaths = record.transcript.filter((event) => event.enemyHp === 0 && event.targetMonsterId !== record.enemies![2].id
      && event.monsterId !== record.enemies![2].id);
    expect(deaths).toHaveLength(2);
    expect(step.round).toBe(Number(deaths[1].round) + 1);
    expect(king(view)).toMatchObject({ transformedFrom: "undercity:rat-king:c", visualKey: "undercity:rat-king:c:monstrous", intentLabel: "forme monstrueuse" });
    expect([view.effects, view.neutralNotice, view.actors.some((actor) => actor.active)]).toEqual([[], false, false]);
    expect(getEncounterPlaybackIntervals(timeline)[change + 1]).toBe(1800);
  });

  it("keeps each form before and after, whatever the point of resumption, without any shield", () => {
    for (const [index, { view }] of played.entries()) {
      expect(king(view).visualKey).toBe(index < change ? "undercity:rat-king:c" : "undercity:rat-king:c:monstrous");
      expect(king(view).nextVisualKey).toBe(index < change ? "undercity:rat-king:c:monstrous" : undefined);
      expect(view.groupShield).toBeUndefined();
    }
  });

  it("strikes with his axe, then with his claws, while his guards use their light blades", () => {
    const styles = played.flatMap(({ step, view }, index) => step.type === "enemy.hit"
      ? [[view.actors.find((actor) => actor.active)!.name, index < change, view.effects.find((effect) => effect.contact)?.contact?.style]] : []);
    expect(styles.length).toBeGreaterThan(4);
    for (const [name, before, style] of styles) {
      expect(style).toBe(name === record.enemies![2].name ? before ? "heavy" : "claw" : "light");
    }
  });
});
