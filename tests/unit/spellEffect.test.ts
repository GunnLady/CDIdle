import { describe, expect, it } from "vitest";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../src/domain/encounterSceneProjection";
import { getSpellEffect } from "../../src/domain/spellEffect";
import { deviceRecord } from "../browser/fixtures/deviceRecord";
import { elementalRecord } from "../browser/fixtures/elementalRecord";
import { sacredNatureRecord } from "../browser/fixtures/sacredNatureRecord";
import { shotRecord } from "../browser/fixtures/shotRecord";

describe("spell effects (CDI-121 to CDI-124)", () => {
  it("reads structured identifiers only", () => {
    expect(getSpellEffect(null)).toBeNull();
    expect(getSpellEffect({ type: "hero.skill.heal", skillId: "soothing_song" })).toBe("heal-song");
    expect(getSpellEffect({ type: "hero.skill.damage", skillId: "precise_shot" })).toBe("shot-precise");
    expect(getSpellEffect({ type: "hero.skill.debuff", skillId: "crippling_shot" })).toBe("shot-crippling");
    expect(getSpellEffect({ type: "hero.skill.damage", skillId: "fire_bolt" })).toBe("fire");
    // The identifier alone is not enough: the recorded action must be an attack.
    expect(getSpellEffect({ type: "hero.skill.buff", skillId: "fire_bolt" })).toBeNull();
    // Allies and enemies share the basic heal, and so does any heal without its own matter.
    expect(getSpellEffect({ type: "hero.skill.heal", skillId: "minor_heal" })).toBe("heal");
    expect(getSpellEffect({ type: "enemy.support", skillId: null })).toBe("heal");
    expect(getSpellEffect({ type: "hero.skill.heal", skillId: "constructor" })).toBe("heal");
  });

  it("shoots the basic attack of archers and named shooters, never of anyone else", () => {
    const attack = (type: string, source: { visualKey: string | null; contentKey: string | null }) => getSpellEffect({ type, skillId: null }, source);
    for (const variant of [0, 4, 5, 13, 19]) {
      expect(attack("hero.hit", { visualKey: `Archer_Female_${variant}`, contentKey: null })).toBe("shot");
    }
    expect(attack("enemy.hit", { visualKey: null, contentKey: "court-guard:b" })).toBe("shot");
    expect(attack("hero.hit", { visualKey: "Guerrier_Male_1", contentKey: null })).toBeNull();
    expect(attack("enemy.hit", { visualKey: null, contentKey: "exile-patrol:a" })).toBeNull();
    expect(attack("enemy.hit", { visualKey: null, contentKey: "smuggler-captain:b" })).toBeNull();
    expect(getSpellEffect({ type: "hero.hit", skillId: null })).toBeNull();
  });

  it("draws the CDI-121 shots on their recorded target, with their damage at the impact", () => {
    const timeline = createEncounterSceneTimeline(shotRecord);
    const sources = new Map(timeline.actors.map((actor) => [actor.id, actor.sourceId]));
    const shots = timeline.steps.flatMap((_step, index) => {
      const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
      const caster = view.actors.find((actor) => actor.active);
      const damage = view.effects.filter((effect) => ["damage", "critical", "defeat", "dodge"].includes(effect.kind)).map((effect) => [effect.kind, effect.delayMs]);
      return view.actors.flatMap((actor) => actor.spellCast ? [[
        view.actionMode, caster?.motion, sources.get(caster!.id), actor.spellCast.effect, sources.get(actor.id), actor.spellCast.missed ?? false, damage,
      ]] : []);
    });
    expect(shots).toEqual([
      ["projectile", "ranged", "archer-a", "shot", "guard", false, [["damage", 430]]],
      ["projectile", "ranged", "archer-b", "shot-precise", "crossbow", false, [["damage", 430]]],
      ["projectile", "ranged", "crossbow", "shot", "archer-a", false, [["damage", 430]]],
      // No damage is invented for the crippling shot.
      ["status", "ranged", "archer-a", "shot-crippling", "guard", false, []],
      ["projectile", "ranged", "archer-b", "shot-piercing", "guard", false, [["damage", 430]]],
      ["projectile", "ranged", "crossbow", "shot", "archer-b", true, [["dodge", 430]]],
      ["projectile", "ranged", "archer-b", "shot", "medic", false, [["critical", 430]]],
      ["projectile", "ranged", "archer-a", "shot-piercing", "crossbow", false, [["defeat", 430]]],
    ]);
  });

  it("makes the target of the crippling shot feel the hit, without a mana shield or any damage", () => {
    const timeline = createEncounterSceneTimeline(shotRecord);
    const index = timeline.steps.findIndex((step) => step.skillId === "crippling_shot");
    const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
    const struck = view.actors.filter((actor) => actor.reaction !== "none");
    expect(struck.map((actor) => timeline.actors.find((entry) => entry.id === actor.id)?.sourceId)).toEqual(["guard"]);
    expect(struck[0]).toMatchObject({
      reaction: "impact", reactionContact: { delayMs: 430, count: 1 }, hitFlashes: [{ delayMs: 430, critical: false }],
      spellCast: { effect: "shot-crippling" }, statusMarkers: [{ name: "Tir handicapant" }],
    });
    expect(view.actors.every((actor) => actor.statusCast === undefined)).toBe(true);
  });

  it("draws each action on its recorded target, including oneself and a lethal smite", () => {
    const timeline = createEncounterSceneTimeline(sacredNatureRecord);
    const sources = new Map(timeline.actors.map((actor) => [actor.id, actor.sourceId]));
    const casts = timeline.steps.flatMap((step, index) => {
      const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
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
