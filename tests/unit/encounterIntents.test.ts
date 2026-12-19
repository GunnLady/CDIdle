import { describe, expect, it } from "vitest";
import type { CanonicalDungeonEncounterRecord } from "../../shared/contracts/authoritative";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../src/domain/encounterSceneProjection";
import { createIntentRecord, INTENT_FIGHTS } from "../browser/fixtures/intentRecord";

function play(record: CanonicalDungeonEncounterRecord) {
  const timeline = createEncounterSceneTimeline(record);
  return timeline.steps.map((step, index) => {
    const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
    return { step, view, enemies: view.actors.filter((actor) => actor.team === "enemies") };
  });
}
function rounds(played: ReturnType<typeof play>) {
  const byRound = new Map<number, typeof played>();
  for (const entry of played) {
    if (entry.step.round !== null) byRound.set(entry.step.round, [...(byRound.get(entry.step.round) ?? []), entry]);
  }
  return byRound;
}

// Every fight comes from the authoritative resolver.
describe("CDI-126 enemy intentions on real fights", () => {
  it("replays the fight each review announces", () => {
    for (const { id } of INTENT_FIGHTS) expect(createIntentRecord(id).initialActors?.b).toBe(id);
  });

  it.each(["vermin-mother", "pipe-slime", "court-champion"])("lights %s for its whole round of assault and no other", (id) => {
    const record = createIntentRecord(id);
    const announced = new Map(record.transcript.filter((event) => event.type === "enemy.intent").map((event) => [event.round, event.intent]));
    expect([...announced.values()].slice(0, 5)).toEqual(["Préparation", "Préparation", "Assaut", "Préparation", "Préparation"]);
    for (const [round, steps] of rounds(play(record))) {
      const alive = steps.filter(({ enemies }) => enemies[0].state !== "ko").map(({ enemies }) => enemies[0].assault);
      const lit = announced.get(round) === "Assaut";
      const expected = alive.map((_, index) => lit ? index === 0 ? "start" : "hold"
        : index === 0 && announced.get(round - 1) === "Assaut" ? "end" : undefined);
      expect(alive).toEqual(expected);
    }
  });

  it("enlarges every attack of the assault, bonus strike included, and none of the others", () => {
    const attacks = play(createIntentRecord("vermin-mother")).filter(({ step }) => step.type === "enemy.hit");
    const seen = attacks.map(({ step, view, enemies }) => [
      step.round! % 3 === 0, enemies[0].empowered === true, view.effects.find((effect) => effect.contact)?.contact?.creature?.size,
    ]);
    expect(attacks.filter(({ step }) => step.round === 3)).toHaveLength(2);
    for (const [assault, empowered, size] of seen) expect([empowered, size]).toEqual([assault, assault ? 1.5 : 1.2]);
  });

  it("breaks the group shield when the round after the protector's death is announced", () => {
    const played = play(createIntentRecord("tribute-collector"));
    const protectorDown = played.findIndex(({ step }) => step.impacts.some((impact) => impact.kind === "defeat"));
    const deathRound = played[protectorDown].step.round!;
    expect(played[0].view.groupShield).toBeUndefined();
    for (const { step, view } of played.slice(1)) {
      if (step.round !== null) expect(view.groupShield).toBe(step.round <= deathRound ? "form" : "break");
    }
    const exposed = played.find(({ step }) => step.round === deathRound + 1)!;
    expect(exposed.enemies.map((actor) => actor.intentLabel)).toEqual([undefined, "exposé", "exposé"]);
  });

  it("protects a lone sentinel for two rounds", () => {
    for (const [round, steps] of rounds(play(createIntentRecord("banished-sentinel")))) {
      for (const { view } of steps) expect(view.groupShield).toBe(round <= 2 ? "form" : "break");
    }
  });

  it("shows nothing without a protection to lose, nor for a trace without intentions, and adds no step", () => {
    const record = createIntentRecord("tribute-collector");
    const exposed = { ...record, transcript: record.transcript.map((event) => event.type === "enemy.intent" ? { ...event, intent: "Exposé" } : event) };
    const old = { ...record, transcript: record.transcript.filter((event) => event.type !== "enemy.intent") };
    for (const trace of [exposed, old]) {
      for (const { view } of play(trace)) {
        expect(view.groupShield).toBeUndefined();
        expect(view.actors.some((actor) => actor.assault || actor.empowered)).toBe(false);
      }
    }
    expect(play(old)).toHaveLength(play(record).length);
  });
});
