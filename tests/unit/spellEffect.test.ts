import { describe, expect, it } from "vitest";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../src/domain/encounterSceneProjection";
import { getSpellEffect } from "../../src/domain/spellEffect";
import { deviceRecord } from "../browser/fixtures/deviceRecord";
import { elementalRecord } from "../browser/fixtures/elementalRecord";
import { sacredNatureRecord } from "../browser/fixtures/sacredNatureRecord";

describe("spell effects (CDI-122 to CDI-124)", () => {
  it("reads structured identifiers only", () => {
    expect(getSpellEffect(null)).toBeNull();
    expect(getSpellEffect({ type: "hero.skill.heal", skillId: "soothing_song" })).toBe("heal-song");
    expect(getSpellEffect({ type: "hero.skill.damage", skillId: "precise_shot" })).toBeNull();
    expect(getSpellEffect({ type: "hero.skill.damage", skillId: "fire_bolt" })).toBe("fire");
    // The identifier alone is not enough: the recorded action must be an attack.
    expect(getSpellEffect({ type: "hero.skill.buff", skillId: "fire_bolt" })).toBeNull();
    // Allies and enemies share the basic heal, and so does any heal without its own matter.
    expect(getSpellEffect({ type: "hero.skill.heal", skillId: "minor_heal" })).toBe("heal");
    expect(getSpellEffect({ type: "enemy.support", skillId: null })).toBe("heal");
    expect(getSpellEffect({ type: "hero.skill.heal", skillId: "constructor" })).toBe("heal");
  });

  it("draws each action on its recorded target, including oneself and a lethal smite", () => {
    const timeline = createEncounterSceneTimeline(sacredNatureRecord);
    const sources = new Map(timeline.actors.map((actor) => [actor.id, actor.sourceId]));
    const casts = timeline.steps.flatMap((step, index) => {
      const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
      expect(view.actionEffects).toEqual([]);
      return view.actors.flatMap((actor) => {
        const effect = actor.spellCast?.effect ?? actor.statusCast?.category;
        return effect ? [[step.skillId ?? step.type, effect, sources.get(actor.id)]] : [];
      });
    });
    expect(casts).toEqual([
      ["minor_heal", "heal", "sacred-warrior"],
      ["wild_regrowth", "heal-nature", "sacred-druid"],
      ["holy_smite", "smite", "guard"],
      ["enemy.support", "heal", "guard"],
      ["sacred_barrier", "protection", "sacred-warrior"],
      ["thorn_grasp", "weakness", "crossbow"],
      ["holy_mark", "vulnerability", "crossbow"],
      ["barkskin", "protection", "sacred-druid"],
      ["benediction", "power", "sacred-warrior"],
      ["wild_regrowth", "heal-nature", "sacred-acolyte"],
      ["holy_smite", "smite", "medic"],
    ]);
  });

  it("carries the real health share before and after a heal", () => {
    const timeline = createEncounterSceneTimeline(sacredNatureRecord);
    const castAt = (sequence: number) => createDungeonCombatSceneView(projectEncounterScene(timeline, {
      visibleCount: timeline.steps.findIndex((step) => step.sequence === sequence) + 1, complete: false,
    })).actors.find((actor) => actor.spellCast)?.spellCast;
    expect(castAt(1)).toEqual({ effect: "heal", from: 0.5, to: 0.7 });
    expect(castAt(10)?.to).toBe(1);
  });

  it("replaces the generic bolt of the three elemental spells, lethal or not", () => {
    const timeline = createEncounterSceneTimeline(elementalRecord);
    const sources = new Map(timeline.actors.map((actor) => [actor.id, actor.sourceId]));
    const casts = timeline.steps.flatMap((_step, index) => {
      const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
      expect(view.actionEffects).toEqual([]);
      const caster = view.actors.find((actor) => actor.active);
      return view.actors.flatMap((actor) => actor.spellCast
        ? [[view.actionMode, sources.get(caster!.id), actor.spellCast.effect, sources.get(actor.id), actor.healthDelayMs, actor.state === "ko"]] : []);
    });
    expect(casts).toEqual([
      ["magic", "mage-a", "fire", "guard", 430, false],
      ["magic", "mage-b", "ice", "crossbow", 430, false],
      ["magic", "mage-c", "lightning", "medic", 430, false],
      ["magic", "mage-b", "fire", "guard", 430, true],
      ["magic", "mage-c", "ice", "crossbow", 430, true],
      ["magic", "mage-a", "lightning", "medic", 430, true],
    ]);
  });

  it("draws the seven CDI-123 skills on the recorded targets only, one action per flame jet", () => {
    const timeline = createEncounterSceneTimeline(deviceRecord);
    const sources = new Map(timeline.actors.map((actor) => [actor.id, actor.sourceId]));
    const casts = timeline.steps.flatMap((step, index) => {
      const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
      expect(view.actionEffects).toEqual([]);
      const targets = view.actors.filter((actor) => actor.spellCast || actor.statusCast);
      return targets.length ? [[
        step.skillId, view.actionMode, targets[0].spellCast?.effect ?? targets[0].statusCast,
        targets.map((actor) => `${sources.get(actor.id)}${actor.state === "ko" ? ":ko" : ""}`),
      ]] : [];
    });
    expect(casts).toEqual([
      ["water_lance", "magic", "water", ["guard"]],
      ["flame_thrower", "projectile", "flame-jet", ["guard", "crossbow", "medic"]],
      ["static_trap", "status", { category: "vulnerability", delayMs: 150, device: true }, ["medic"]],
      ["stone_spike", "magic", "stone", ["crossbow"]],
      ["lightning_arc", "projectile", "arc", ["guard"]],
      ["overcharged_core", "status", { category: "power", delayMs: 150, device: true }, ["artificer-b"]],
      ["wind_blade", "magic", "wind", ["medic"]],
      ["lightning_arc", "projectile", "arc", ["crossbow:ko"]],
      ["flame_thrower", "projectile", "flame-jet", ["guard:ko", "medic:ko"]],
    ]);
  });
});
