import { describe, expect, it } from "vitest";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { createEncounterSceneTimeline, projectEncounterScene } from "../../src/domain/encounterSceneProjection";
import { getSpellEffect } from "../../src/domain/spellEffect";
import { createReviewRecord, type CombatReviewId } from "../browser/fixtures/reviewFights";

const ATTACK_RESULTS = ["damage", "critical", "defeat", "dodge"];

/** Every drawn effect of a real fight, next to the events the resolver recorded for that action. */
function playEffects(review: CombatReviewId, fight?: string) {
  const record = createReviewRecord(review, fight);
  const timeline = createEncounterSceneTimeline(record);
  const sources = new Map(timeline.actors.map((actor) => [actor.id, actor.sourceId]));
  return timeline.steps.flatMap((step, index) => {
    const view = createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
    const drawn = view.actors.filter((actor) => actor.spellCast || actor.statusCast);
    if (drawn.length === 0) return [];
    const next = timeline.steps[index + 1]?.sequence ?? Infinity;
    const events = record.transcript.filter((event) => event.sequence >= step.sequence && event.sequence < next
      && (event.skillId ?? event.type) === (step.skillId ?? step.type));
    const slots = events[0].targets;
    const recorded = slots ? slots.slice(1).map((slot) => slots[0] === "h" ? record.initialActors!.h[Number(slot)][0] : record.enemies![Number(slot)].id)
      : events.map((event) => String(event.targetMonsterId ?? event.targetHeroId ?? (event.type.startsWith("enemy.") || event.type === "hero.defeated" ? event.heroId : event.monsterId)));
    const caster = view.actors.find((actor) => actor.active);
    return [{
      action: step.skillId ?? step.type, event: events[0], view, caster, casterId: caster && sources.get(caster.id), drawn,
      effects: [...new Set(drawn.map((actor) => actor.spellCast?.effect ?? actor.statusCast?.category))],
      targets: drawn.map((actor) => sources.get(actor.id)), recorded,
      results: view.effects.filter((effect) => ATTACK_RESULTS.includes(effect.kind)).map((effect) => [effect.kind, effect.delayMs]),
    }];
  });
}
/** Effect of each action, checked on its recorded targets and no other actor. */
function effectsByAction(played: ReturnType<typeof playEffects>) {
  for (const { targets, recorded, effects } of played) {
    expect([...targets].sort()).toEqual([...recorded].sort());
    expect(effects).toHaveLength(1);
  }
  return Object.fromEntries(played.map(({ action, effects }) => [action, effects[0]]));
}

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
    const shots = playEffects("shots");
    const effects = effectsByAction(shots);
    expect(effects).toMatchObject({ "hero.hit": "shot", precise_shot: "shot-precise", piercing_arrow: "shot-piercing", crippling_shot: "shot-crippling", "enemy.hit": "shot", "enemy.dodged": "shot" });
    const kinds = new Set<string>();
    for (const { action, event, view, caster, casterId, drawn, results } of shots) {
      expect([caster?.motion, casterId]).toEqual(["ranged", event.type.startsWith("enemy.") ? event.monsterId : event.heroId]);
      // No damage is invented for the crippling shot.
      const kind = action === "crippling_shot" ? null : event.type === "enemy.dodged" ? "dodge"
        : event.critical || event.criticalHitCount ? "critical" : event.enemyHp === 0 || event.heroHp === 0 ? "defeat" : "damage";
      expect(results).toEqual(kind ? [[kind, 430]] : []);
      expect(view.actionMode).toBe(kind ? "projectile" : "status");
      expect(drawn[0].spellCast?.missed ?? false).toBe(kind === "dodge");
      if (kind) kinds.add(kind);
    }
    expect([...kinds].sort()).toEqual([...ATTACK_RESULTS].sort());
  });

  it("makes the target of the crippling shot feel the hit, without a mana shield or any damage", () => {
    const { view, recorded, targets } = playEffects("shots").find(({ action }) => action === "crippling_shot")!;
    const struck = view.actors.filter((actor) => actor.reaction !== "none");
    expect(targets).toEqual(recorded);
    expect(struck).toHaveLength(1);
    expect(struck[0]).toMatchObject({
      reaction: "impact", reactionContact: { delayMs: 430, count: 1 }, hitFlashes: [{ delayMs: 430, critical: false }],
      spellCast: { effect: "shot-crippling" }, statusMarkers: [{ name: "Tir handicapant" }],
    });
    expect(view.actors.every((actor) => actor.statusCast === undefined)).toBe(true);
  });

  it("draws the sacred and natural actions on their recorded target, including oneself and a lethal smite", () => {
    const heals = playEffects("sacred", "heals");
    const states = playEffects("sacred", "states");
    expect(effectsByAction(heals)).toMatchObject({ minor_heal: "heal", wild_regrowth: "heal-nature", holy_smite: "smite", "enemy.support": "heal" });
    expect(effectsByAction(states)).toMatchObject({ sacred_barrier: "protection", thorn_grasp: "weakness", barkskin: "protection", benediction: "power" });
    expect([...heals, ...states].some(({ casterId, targets }) => targets[0] === casterId)).toBe(true);
    expect(heals.some(({ action, drawn }) => action === "holy_smite" && drawn[0].state === "ko")).toBe(true);
  });

  it("carries the real health share before and after a heal", () => {
    const heals = playEffects("sacred", "heals").filter(({ event }) => event.type === "hero.skill.heal");
    expect(heals.length).toBeGreaterThan(1);
    for (const { event, drawn } of heals) {
      const share = (value: unknown) => Number(value) / Number(event.heroMaxHp);
      expect(drawn[0].spellCast?.from).toBeCloseTo(share(event.heroHpBefore));
      expect(drawn[0].spellCast?.to).toBeCloseTo(share(event.heroHp));
    }
  });

  it("replaces the generic bolt of the three elemental spells, lethal or not", () => {
    const casts = playEffects("elements").filter(({ action }) => action.includes("_"));
    expect(effectsByAction(casts)).toMatchObject({ fire_bolt: "fire", ice_shard: "ice", lightning_bolt: "lightning" });
    for (const { view, event, drawn } of casts) {
      expect([view.actionMode, drawn[0].healthDelayMs, drawn[0].state === "ko"]).toEqual(["magic", 430, event.enemyHp === 0]);
    }
    expect(new Set(casts.map(({ action, drawn }) => `${action}:${drawn[0].state === "ko"}`)).size).toBe(6);
  });

  it("draws the seven CDI-123 skills on the recorded targets only, one action per flame jet", () => {
    const attacks = playEffects("devices", "attacks");
    const states = playEffects("devices", "states");
    expect(effectsByAction(attacks)).toMatchObject({ water_lance: "water", stone_spike: "stone", wind_blade: "wind", lightning_arc: "arc", flame_thrower: "flame-jet" });
    expect(effectsByAction(states)).toMatchObject({ static_trap: "vulnerability", overcharged_core: "power" });
    for (const { action, view } of attacks.filter(({ event }) => event.type.startsWith("hero."))) expect(view.actionMode).toBe(["flame_thrower", "lightning_arc"].includes(action) ? "projectile" : "magic");
    for (const { action, drawn } of states) {
      if (action === "static_trap" || action === "overcharged_core") expect(drawn[0].statusCast).toMatchObject({ delayMs: 150, device: true });
    }
    expect(attacks.some(({ action, targets }) => action === "flame_thrower" && targets.length > 1)).toBe(true);
    expect(attacks.some(({ action, drawn }) => action === "flame_thrower" && drawn.some((actor) => actor.state === "ko"))).toBe(true);
  });

  it("draws every CDI-125 status category on its recorded targets, a group song as one action", () => {
    const guards = playEffects("support", "guards");
    const songs = playEffects("support", "songs");
    expect(effectsByAction(guards)).toMatchObject({ blinding_dust: "weakness", sacred_barrier: "protection", provocation: "taunt", holy_mark: "vulnerability" });
    expect(effectsByAction(songs)).toMatchObject({ inspiring_song: "power", discordant_chord: "weakness", weakening_shout: "weakness", soothing_song: "heal-song" });
    for (const song of ["inspiring_song", "discordant_chord", "soothing_song"]) {
      expect(songs.some(({ action, targets }) => action === song && targets.length > 1), song).toBe(true);
    }
  });
});
