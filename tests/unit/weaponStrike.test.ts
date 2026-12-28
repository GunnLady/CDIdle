import { describe, expect, it } from "vitest";
import { WEAPON_INFO_LIST } from "../../shared/domain/items/weapons";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { getEncounterPlaybackIntervals } from "../../src/domain/encounterPlayback";
import { createEncounterSceneProjection, createEncounterSceneTimeline } from "../../src/domain/encounterSceneProjection";
import { WEAPON_STRIKES } from "../../src/domain/weaponStrike";
import { createReviewRecord } from "../browser/fixtures/reviewFights";

/** What the scene draws for each basic attack of the heroes, by recorded weapon. */
function drawn(fight: "melee" | "ranged", weaponType?: string | null) {
  const record = structuredClone(createReviewRecord("weapons", fight));
  for (const event of record.transcript) {
    if (weaponType === undefined || !event.type.startsWith("hero.hit")) continue;
    if (weaponType === null) delete event.weaponType;
    else event.weaponType = weaponType;
  }
  const timeline = createEncounterSceneTimeline(record);
  const intervals = getEncounterPlaybackIntervals(timeline);
  return timeline.steps.flatMap((step, index) => {
    if (!step.type.startsWith("hero.hit")) return [];
    const view = createDungeonCombatSceneView(createEncounterSceneProjection(record, new Map(), { visibleCount: index + 1, complete: false }));
    const marks = view.effects.flatMap((effect) => effect.contact?.strike ?? []);
    const casts = view.actors.flatMap((actor) => actor.spellCast?.effect ?? []);
    return [{ weapon: step.weaponType, marks, casts, motion: view.actors.find((actor) => actor.active)?.motion, ms: intervals[index + 1] }];
  });
}
const pairs = (fight: "melee" | "ranged") => new Set(drawn(fight).map(({ weapon, marks, casts }) => `${weapon}:${[...marks, ...casts].join()}`));

describe("basic attacks by type of weapon (CDI-162)", () => {
  it("gives a type to every weapon of the catalogue, and to nothing else", () => {
    expect(Object.keys(WEAPON_STRIKES).sort()).toEqual(WEAPON_INFO_LIST.map(({ id }) => id).sort());
  });

  it("draws the weapon each hero really carries", () => {
    expect(pairs("melee")).toEqual(new Set(["sword:slash", "dagger:stab", "mace:smash"]));
    expect(pairs("ranged")).toEqual(new Set(["staff:arcane", "shortbow:shot", "basic_rifle:bullet", "instrument:sound"]));
  });

  it("draws exactly one attack for every weapon, whoever carries it", () => {
    for (const { id } of WEAPON_INFO_LIST) {
      const strike = WEAPON_STRIKES[id];
      const melee = ["slash", "stab", "smash"].includes(strike);
      const hits = drawn("ranged", id);
      expect(hits.length, id).toBeGreaterThan(0);
      for (const hit of hits) expect(hit, id).toMatchObject({ marks: melee ? [strike] : [], casts: melee ? [] : [strike], motion: melee ? "melee" : "ranged" });
    }
  });

  it("keeps the attack of the class when no weapon is recorded", () => {
    expect(new Set(drawn("ranged", null).map(({ marks, casts }) => [...marks, ...casts].join()))).toEqual(new Set(["smash", "shot"]));
    expect(drawn("melee", null).every(({ marks }) => marks.length === 1)).toBe(true);
  });

  it("does not hold the fight longer than a drawing needs", () => {
    expect(new Set(drawn("melee").map(({ ms }) => ms))).toEqual(new Set([1200]));
    for (const { casts, ms } of drawn("ranged")) expect(ms).toBe(casts[0] === "shot" ? 2400 : 1800);
  });
});
