import { describe, expect, it } from "vitest";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../src/domain/encounterSceneProjection";
import { createServerStatusEffectsReview } from "../browser/fixtures/serverStatusEffectsRecord";

// Guards the CDI-114 harness review: the resolver-produced combat must keep
// showing every reviewed effect starting, expiring and being cast again.
describe("server status effects review fixture", () => {
  const review = createServerStatusEffectsReview();
  const transcript = review.record.transcript as Array<Record<string, unknown>>;
  const casts = transcript.filter((event) => event.type === "hero.skill.buff" || event.type === "hero.skill.debuff");

  it("is produced deterministically by the authoritative resolver", () => {
    expect(createServerStatusEffectsReview().record).toEqual(review.record);
    expect(review.record.outcome).toBe("victory");
  });

  it("casts the self, enemy and collective effects, some of them again", () => {
    const counts = ["guard_stance", "weakening_shout", "inspiring_song"]
      .map((skillId) => casts.filter((event) => event.skillId === skillId).length);
    expect(counts.every((count) => count >= 1), String(counts)).toBe(true);
    expect(counts.some((count) => count > 1), String(counts)).toBe(true);
    const song = casts.find((event) => event.skillId === "inspiring_song");
    expect(song?.targets).toEqual(["h", 0, 1, 2, 3]);
  });

  it("shows effects expiring before a later cast", () => {
    const timeline = createEncounterSceneTimeline(review.record);
    const active = (visibleCount: number) => projectEncounterScene(timeline, { visibleCount, complete: false })
      .activeEffects.length;
    const emptiedAfterEffect = timeline.steps.some((_, index) => index > 0 && active(index) > 0 && active(index + 1) === 0);
    expect(emptiedAfterEffect).toBe(true);
  });

  it("labels each step and lists the effect changes", () => {
    expect(review.labels).toHaveLength(createEncounterSceneTimeline(review.record).steps.length);
    expect(review.effectChangeSteps.length).toBeGreaterThan(casts.length / 2);
  });
});
