import { describe, expect, it } from "vitest";
import { COMBAT_REVIEWS, createReviewRecord, type CombatReviewId, type ReviewFightEntry } from "../browser/fixtures/reviewFights";
import { createServerStatusEffectsRecord } from "../browser/fixtures/serverStatusEffectsRecord";
import { findTurnRuleBreaches } from "../browser/fixtures/turnRules";

const fights = (Object.keys(COMBAT_REVIEWS) as CombatReviewId[])
  .flatMap((review) => COMBAT_REVIEWS[review].fights.map((fight): [CombatReviewId, string, ReviewFightEntry] => [review, fight.id, fight]));

describe("combat reviews on real fights (CDI-159)", () => {
  it.each(fights)("%s/%s shows what it announces and follows the turn rules", (review, id, fight) => {
    const record = createReviewRecord(review, id);
    const seen = new Set(record.transcript.flatMap((event) => [event.type, event.skillId]));
    expect(record.kind === "fight" ? record.initialActors?.b : record.kind).toBe(fight.formation);
    expect(fight.shows.filter((effect) => !seen.has(effect))).toEqual([]);
    if (record.kind === "fight") expect(findTurnRuleBreaches(record)).toEqual([]);
  });

  it("follows the turn rules in the server status review", () => {
    expect(findTurnRuleBreaches(createServerStatusEffectsRecord())).toEqual([]);
  });

  it("detects what a handwritten fight gets wrong", () => {
    const record = createReviewRecord("shots");
    const heroTurn = record.transcript.findIndex((event) => event.type.startsWith("hero.") && event.round === 1);
    const enemyTurn = record.transcript.findIndex((event) => event.type === "enemy.hit" && event.round === 1);
    const without = (drop: (type: string) => boolean) => ({ ...record, transcript: record.transcript.filter((event) => !drop(event.type)) });
    const repeated = [...record.transcript];
    repeated.splice(enemyTurn + 1, 0, record.transcript[heroTurn]);
    expect(findTurnRuleBreaches(without((type) => type === "enemy.intent"))).toContain("round 1: intentions");
    expect(findTurnRuleBreaches(without((type) => type.startsWith("enemy.") && type !== "enemy.intent")).join()).toContain("did not act");
    expect(findTurnRuleBreaches({ ...record, transcript: repeated })).toContain("round 1: turn order");
    expect(findTurnRuleBreaches({ ...record, enemies: record.enemies?.slice(1) })).toContain("formation");
  });
});
