import { describe, expect, it } from "vitest";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../src/domain/encounterSceneProjection";
import { getSpellEffect } from "../../src/domain/spellEffect";
import { sacredNatureRecord } from "../browser/fixtures/sacredNatureRecord";

describe("CDI-124 spell effects", () => {
  it("reads structured identifiers only", () => {
    expect(getSpellEffect(null)).toBeNull();
    expect(getSpellEffect({ type: "hero.skill.heal", skillId: "soothing_song" })).toBe("heal-song");
    expect(getSpellEffect({ type: "hero.skill.damage", skillId: "fire_bolt" })).toBeNull();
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
});
