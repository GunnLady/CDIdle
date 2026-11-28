import { describe, expect, it } from "vitest";
import { createEncounterSceneTimeline, createEncounterSceneProjection } from "../../src/domain/encounterSceneProjection";
import { createEncounterView } from "../../src/domain/dungeonPresentation";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { getEncounterPlaybackIntervals } from "../../src/domain/encounterPlayback";
import { resolveAuthoritativeDungeonEncounter } from "../../shared/domain/authoritative-dungeon";
import { initialTownState } from "../../supabase/functions/game-api/town-authority";
import { makeHero } from "../fixtures/game";
import { pugilistPilotRecord, pugilistLethalRecord } from "../browser/fixtures/pugilistPilotRecord";

function resolveSkill(skill: string, physicalDamage: number) {
  const hero = makeHero({
    id: "contact-hero", classType: skill === "cleaving_strike" ? "Guerrier" : "Pugiliste", spriteIndex: 0,
    activeSkills: [skill], currentHp: 2000, currentMana: 1000,
    calculatedStats: { ...makeHero().calculatedStats, maxHp: 2000, hp: 2000, maxMana: 1000, mana: 1000,
      physicalDamage, physicalDefense: 1000, criticalChance: 1, speed: 1 },
  });
  return resolveAuthoritativeDungeonEncounter({ ...initialTownState(), heroes: [hero], currentEncounter: {
    encounterId: "contact-resolver", kind: "pending", status: "active", dungeonId: "undercity",
    floor: 1, room: 1, participantHeroIds: [hero.id],
  } }, "contact-resolver", { next: () => 0, nextInt: () => 0 }).encounter;
}

describe("CDI-119 contact actions", () => {
  it("groups a real cleave into one action while preserving its complete transcript", () => {
    const record = resolveSkill("cleaving_strike", 13);
    const original = structuredClone(record);
    const timeline = createEncounterSceneTimeline(record);
    const index = timeline.steps.findIndex((step) => step.skillId === "cleaving_strike");
    const step = timeline.steps[index];
    const events = record.transcript.filter((event) => event.skillId === "cleaving_strike" && event.round === step.round);
    expect(events.length).toBeGreaterThan(1);
    expect(step.impacts.filter((impact) => impact.hp)).toHaveLength(events.length);
    expect(step.impacts.filter((impact) => impact.mana)).toHaveLength(1);
    expect(timeline.steps.filter((entry) => entry.actionId === step.actionId)).toHaveLength(1);
    expect(getEncounterPlaybackIntervals(timeline)[index + 1]).toBe(1200);
    const view = createEncounterView(record, new Map(), { visibleCount: index + 1, complete: false });
    expect(view.transcript.at(-1)?.id).toBe(`${record.encounterId}-${events.at(-1)!.sequence}`);
    expect(view.visualScene!.actors.filter((actor) => actor.active)).toHaveLength(1);
    expect(record).toEqual(original);
  });

  it.each([[1, 5], [13, 2]])("plays only reachable hits from a real combo (damage %i)", (damage, count) => {
    const record = resolveSkill("rapid_combo", damage);
    const timeline = createEncounterSceneTimeline(record);
    const index = timeline.steps.findIndex((step) => step.skillId === "rapid_combo");
    const event = record.transcript.find((event) => event.skillId === "rapid_combo")!;
    expect(event.hitResults).toHaveLength(5);
    const scene = createEncounterSceneProjection(record, new Map(), { visibleCount: index + 1, complete: false });
    const view = createDungeonCombatSceneView(scene);
    const marks = view.effects.filter((effect) => effect.contact);
    expect(marks).toHaveLength(count);
    expect(view.actors.find((actor) => actor.active)?.contact?.contacts).toEqual(marks.map((_, i) => 110 + i * 80));
    expect(view.actors.flatMap((actor) => actor.hitFlashes ?? [])).toHaveLength(count);
    expect(view.actors.flatMap((actor) => actor.healthChanges ?? []).map((change) => change.delayMs))
      .toEqual(marks.map((effect) => effect.delayMs));
    expect(marks.every((effect) => effect.offset === 0)).toBe(true);
  });

  it("keeps earth and wind at contact, with a single reception per cleave target", () => {
    const timeline = createEncounterSceneTimeline(pugilistPilotRecord);
    expect(timeline.steps).toHaveLength(6);
    expect(timeline.steps.map((step) => step.index)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const [count, pace, marks] of [[2, "sweep", 3], [3, "earth", 1], [4, "wind", 1], [5, "combo", 5]] as const) {
      const scene = createEncounterSceneProjection(pugilistPilotRecord, new Map(), { visibleCount: count, complete: false });
      const view = createDungeonCombatSceneView(scene);
      expect(view.actionMode).toBe("melee");
      expect(view.actionEffects).toEqual([]);
      expect(view.actors.find((actor) => actor.active)?.contact?.pace).toBe(pace);
      expect(view.effects.filter((effect) => effect.contact)).toHaveLength(marks);
      expect(view.effects.filter((effect) => effect.kind === "skill")).toHaveLength(1);
      expect(view.effects.length).toBeLessThanOrEqual(16);
    }
    const view = createEncounterView(pugilistPilotRecord, new Map(), { visibleCount: 2, complete: false });
    expect(view.transcript).toHaveLength(4);
    expect(view.scene?.actors.filter((actor) => actor.team === "enemies").map((actor) => actor.currentHp)).toEqual([0, 35, 30]);
    expect(createEncounterView(pugilistPilotRecord, new Map()).transcript).toHaveLength(8);
    const lethal = createEncounterSceneProjection(pugilistLethalRecord, new Map(), { visibleCount: 5, complete: false });
    expect(lethal.activeStep?.impacts.filter((impact) => impact.hp).map((impact) => impact.hp?.after)).toEqual([4, 0]);
  });
});
