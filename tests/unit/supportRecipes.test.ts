import { describe, expect, it } from "vitest";
import type { CanonicalDungeonEncounterRecord, CanonicalDungeonTranscriptEvent } from "../../shared/contracts/authoritative";
import { getDungeonCombatActionProfile } from "../../src/domain/dungeonCombatActionProfile";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { getEncounterPlaybackIntervals } from "../../src/domain/encounterPlayback";
import {
  createEncounterSceneTimeline,
  projectEncounterScene,
  type EncounterSceneTimeline,
} from "../../src/domain/encounterSceneProjection";
import { skillStatusEffectCategory } from "../../src/domain/statusEffectCategory";

// CDI-125: buffs and debuffs render by effect category, only on the targets
// recorded by the resolver; the soothing song keeps the shared healing effect.
const hit = { heroId: "hero-a", monsterId: "enemy-a" };
const transcript: CanonicalDungeonTranscriptEvent[] = [
  { sequence: 0, type: "encounter.started", monsterId: "enemy-a", enemyHp: 40, enemyMaxHp: 40 },
  // Hero C is absent from the collective song: only the recorded targets receive it.
  { sequence: 1, type: "hero.skill.buff", round: 1, heroId: "hero-b", monsterId: "enemy-a",
    skillId: "inspiring_song", durationRounds: 2, targets: ["h", 0, 1, 3], sourceMana: [60, 4, 60] },
  { sequence: 2, type: "hero.skill.debuff", round: 1, heroId: "hero-b", monsterId: "enemy-a",
    skillId: "discordant_chord", durationRounds: 2, targets: ["e", 0, 1], sourceMana: [4, 0, 60] },
  { sequence: 3, type: "hero.skill.debuff", round: 1, heroId: "hero-c", monsterId: "enemy-b",
    skillId: "weakening_shout", durationRounds: 2, targets: ["e", 1], sourceMana: [30, 14, 30] },
  { sequence: 4, type: "hero.skill.debuff", round: 1, heroId: "hero-d", monsterId: "enemy-a",
    skillId: "blinding_dust", durationRounds: 2, targets: ["e", 0], sourceMana: [40, 12, 40] },
  { sequence: 5, type: "hero.skill.buff", round: 2, ...hit,
    skillId: "guard_stance", durationRounds: 2, targets: ["h", 0], sourceMana: [30, 12, 30] },
  { sequence: 6, type: "hero.skill.buff", round: 2, heroId: "hero-c", monsterId: "enemy-a",
    skillId: "provocation", durationRounds: 2, targets: ["h", 2], sourceMana: [14, 0, 30] },
  { sequence: 7, type: "hero.skill.buff", round: 2, heroId: "hero-d", monsterId: "enemy-a",
    skillId: "battle_focus", durationRounds: 2, targets: ["h", 3], sourceMana: [12, 0, 40] },
  // Soothing song heals only the allies that actually gained HP.
  { sequence: 8, type: "hero.skill.heal", round: 3, heroId: "hero-b", targetHeroId: "hero-a",
    skillId: "soothing_song", healing: 6, heroHpBefore: 20, heroHp: 26, heroMaxHp: 40 },
  { sequence: 9, type: "hero.skill.heal", round: 3, heroId: "hero-b", targetHeroId: "hero-d",
    skillId: "soothing_song", healing: 4, heroHpBefore: 30, heroHp: 34, heroMaxHp: 40 },
  { sequence: 10, type: "hero.hit", round: 4, ...hit, damage: 40, enemyHp: 0, enemyMaxHp: 40 },
  { sequence: 11, type: "encounter.victory" },
];

function encounter(): CanonicalDungeonEncounterRecord {
  return {
    encounterId: "support-recipes",
    kind: "fight",
    floor: 1,
    room: 1,
    outcome: "victory",
    roundCount: 4,
    enemy: { id: "pack", name: "Meute", hp: 0, maxHp: 80 },
    enemies: [
      { id: "enemy-a", name: "Rat des canaux", hp: 0, maxHp: 40 },
      { id: "enemy-b", name: "Rat galeux", hp: 40, maxHp: 40 },
    ],
    initialActors: {
      v: 1,
      h: [
        ["hero-a", "Novice_Female_1", 20, 40, 30, 30, 0],
        ["hero-b", "Aede_Male_2", 40, 40, 60, 60, 0],
        ["hero-c", "Guerrier_Male_1", 40, 40, 30, 30, 0],
        ["hero-d", "Voleur_Female_1", 30, 40, 40, 40, 0],
      ],
      b: "rat-pack",
      e: [["a", 40, 40], ["b", 40, 40]],
    },
    transcript,
    rewards: { gold: 0, loot: [] },
  };
}

const timeline = createEncounterSceneTimeline(encounter());
const sourceById = new Map(timeline.actors.map((actor) => [actor.id, actor.sourceId]));

function viewAt(sequence: number) {
  const index = timeline.steps.findIndex((step) => step.sequence === sequence);
  if (index < 0) throw new Error(`no step for sequence ${sequence}`);
  return createDungeonCombatSceneView(projectEncounterScene(timeline, { visibleCount: index + 1, complete: false }));
}

function reached(sequence: number) {
  return viewAt(sequence).actionEffects.map((effect) => ({
    kind: effect.kind,
    source: sourceById.get(effect.sourceActorId),
    target: sourceById.get(effect.targetActorId),
  }));
}

function stepOf(t: EncounterSceneTimeline, sequence: number) {
  const step = t.steps.find((candidate) => candidate.sequence === sequence);
  if (!step) throw new Error(`no step for sequence ${sequence}`);
  return step;
}

describe("CDI-125 support recipes", () => {
  it("maps the eight skills to their shared rendering", () => {
    const profiles = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((sequence) => {
      const step = stepOf(timeline, sequence);
      return [step.skillId, getDungeonCombatActionProfile(step)];
    }));
    expect(profiles).toEqual({
      inspiring_song: "status",
      discordant_chord: "status",
      weakening_shout: "status",
      soothing_song: "healing",
      blinding_dust: "status",
      guard_stance: "status",
      provocation: "status",
      battle_focus: "status",
    });
  });

  it("lights every recorded power target at once, with nothing travelling", () => {
    const view = viewAt(1);
    expect(reached(1)).toEqual([]);
    expect(view.actors.map((actor) => [sourceById.get(actor.id), actor.statusCast ?? null])).toEqual([
      ["hero-a", { category: "power", delayMs: 150 }],
      ["hero-b", { category: "power", delayMs: 150 }],
      ["hero-c", null],
      ["hero-d", { category: "power", delayMs: 150 }],
      ["enemy-a", null],
      ["enemy-b", null],
    ]);
    expect(view.actors.find((actor) => sourceById.get(actor.id) === "hero-b")?.motion).toBe("cast");
  });

  const castTargets = (sequence: number) => viewAt(sequence).actors
    .flatMap((actor) => actor.statusCast ? [[sourceById.get(actor.id), actor.statusCast.category]] : []);

  it("weakens the debuffed enemies only, without travel or invented damage", () => {
    expect(castTargets(2)).toEqual([["enemy-a", "weakness"], ["enemy-b", "weakness"]]);
    expect(castTargets(3)).toEqual([["enemy-b", "weakness"]]);
    expect(castTargets(4)).toEqual([["enemy-a", "weakness"]]);
    for (const sequence of [2, 3, 4]) {
      expect(reached(sequence)).toEqual([]);
      expect(viewAt(sequence).effects.some((effect) => effect.kind === "damage" || effect.kind === "critical")).toBe(false);
    }
    expect(viewAt(4).actors.find((actor) => sourceById.get(actor.id) === "enemy-a")?.reaction).toBe("none");
  });

  it("plays guard stance as protection and provocation as a taunt on the caster", () => {
    expect(castTargets(5)).toEqual([["hero-a", "protection"]]);
    expect(castTargets(6)).toEqual([["hero-c", "taunt"]]);
    expect([...reached(5), ...reached(6)]).toEqual([]);
  });

  it.each(["holy_mark", "crippling_shot", "static_trap"])("breaks the plates of the enemy hit by %s", (skillId) => {
    const marked = createEncounterSceneTimeline({ ...encounter(), transcript: [
      transcript[0],
      { sequence: 1, type: "hero.skill.debuff", round: 1, heroId: "hero-b", monsterId: "enemy-b",
        skillId, durationRounds: 2, targets: ["e", 1], sourceMana: [60, 22, 60] },
    ] });
    const view = createDungeonCombatSceneView(projectEncounterScene(marked, {
      visibleCount: marked.steps.findIndex((step) => step.sequence === 1) + 1, complete: false,
    }));
    const cast = view.actors.filter((actor) => actor.statusCast);
    expect(cast.map((actor) => [marked.actors.find((entry) => entry.id === actor.id)?.sourceId, actor.statusCast?.category]))
      .toEqual([["enemy-b", "vulnerability"]]);
    expect(view.actionEffects).toEqual([]);
  });

  it("plays a self power buff on the caster as its own target, the marker after the sparks", () => {
    const view = viewAt(7);
    expect(reached(7)).toEqual([]);
    const focus = view.actors.find((actor) => sourceById.get(actor.id) === "hero-d");
    expect(focus).toMatchObject({ motion: "cast", statusCast: { category: "power" } });
    expect(view.actors.filter((actor) => actor.statusCast)).toHaveLength(1);
    expect(focus?.statusMarkers.find((marker) => marker.name === "Concentration martiale"))
      .toMatchObject({ category: "power", remainingRounds: 2, appearDelayMs: 700 });
  });

  it("keeps the cast gesture on a caster outside its power targets, the effect on the target only", () => {
    const benediction = createEncounterSceneTimeline({ ...encounter(), transcript: [
      transcript[0],
      { sequence: 1, type: "hero.skill.buff", round: 1, heroId: "hero-b", monsterId: "enemy-a",
        skillId: "benediction", durationRounds: 2, targets: ["h", 2], sourceMana: [60, 40, 60] },
    ] });
    const view = createDungeonCombatSceneView(projectEncounterScene(benediction, {
      visibleCount: benediction.steps.findIndex((step) => step.sequence === 1) + 1, complete: false,
    }));
    const source = (id: string) => benediction.actors.find((entry) => entry.id === id)?.sourceId;
    expect(view.actors.filter((actor) => actor.statusCast).map((actor) => source(actor.id))).toEqual(["hero-c"]);
    expect(view.actors.find((actor) => source(actor.id) === "hero-b")?.motion).toBe("cast");
  });

  it("sings soothing song to the healed allies only", () => {
    // CDI-124: the song heals in place, nothing travels.
    expect(reached(8)).toEqual([]);
    expect(viewAt(8).actors.filter((actor) => actor.spellCast).map((actor) => [actor.spellCast?.effect, sourceById.get(actor.id)]))
      .toEqual([["heal-song", "hero-a"], ["heal-song", "hero-d"]]);
  });

  it("delays a new marker until its effect lands", () => {
    const shouted = viewAt(3).actors.find((actor) => sourceById.get(actor.id) === "enemy-b");
    expect(shouted?.statusMarkers.find((marker) => marker.name === "Cri affaiblissant")?.appearDelayMs).toBeGreaterThan(0);
    const earlier = shouted?.statusMarkers.find((marker) => marker.name === "Accord discordant");
    expect(earlier?.appearDelayMs).toBeUndefined();
  });

  it("keeps one playback step per action and lets every status cast finish", () => {
    const intervals = getEncounterPlaybackIntervals(timeline);
    expect(intervals).toHaveLength(timeline.steps.length + 1);
    const at = (sequence: number) => intervals[timeline.steps.findIndex((step) => step.sequence === sequence) + 1];
    expect([at(1), at(4), at(5), at(7), at(8)]).toEqual([2400, 2400, 2400, 2400, 2400]);
  });
});

describe("CDI-125 harness review record", () => {
  it("shows every status category, the soothing song as one action", async () => {
    const { supportRecipesRecord } = await import("../browser/fixtures/supportRecipesRecord");
    const reviewTimeline = createEncounterSceneTimeline(supportRecipesRecord);
    const casts = reviewTimeline.steps
      .filter((step) => step.skillId)
      .map((step) => [step.skillId, skillStatusEffectCategory(step.skillId), step.targetActorIds.length]);
    expect(casts).toEqual([
      ["inspiring_song", "power", 4],
      ["weakening_shout", "weakness", 1],
      ["blinding_dust", "weakness", 1],
      ["sacred_barrier", "protection", 1],
      ["provocation", "taunt", 1],
      ["holy_mark", "vulnerability", 1],
      ["discordant_chord", "weakness", 2],
      ["soothing_song", null, 3],
    ]);
  });
});
