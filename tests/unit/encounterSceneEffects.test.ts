import { describe, expect, it } from "vitest";
import type { CanonicalDungeonEncounterRecord, CanonicalDungeonTranscriptEvent } from "../../shared/contracts/authoritative";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import {
  createEncounterSceneTimeline,
  projectEncounterScene,
  type EncounterSceneTimeline,
} from "../../src/domain/encounterSceneProjection";

// Two heroes (slots 0-1) and two enemies (slots 0-1) across four rounds.
const transcript: CanonicalDungeonTranscriptEvent[] = [
  { sequence: 0, type: "encounter.started", monsterId: "enemy-a", enemyHp: 16, enemyMaxHp: 16 },
  {
    sequence: 1, type: "hero.skill.buff", round: 1, heroId: "hero-a", monsterId: "enemy-a",
    skillId: "guard_stance", durationRounds: 2, targets: ["h", 0], sourceMana: [20, 2, 20],
  },
  {
    sequence: 2, type: "hero.skill.debuff", round: 1, heroId: "hero-b", monsterId: "enemy-a",
    skillId: "discordant_chord", durationRounds: 1, targets: ["e", 0, 1], sourceMana: [60, 8, 60],
  },
  {
    sequence: 3, type: "enemy.hit", round: 1, heroId: "hero-a", monsterId: "enemy-a",
    damage: 4, heroHpBefore: 30, heroHp: 26, heroMaxHp: 40,
  },
  {
    sequence: 4, type: "hero.skill.buff", round: 2, heroId: "hero-b", monsterId: "enemy-a",
    skillId: "inspiring_song", durationRounds: 2, targets: ["h", 0, 1], sourceMana: [8, 0, 60],
  },
  {
    sequence: 5, type: "hero.skill.buff", round: 2, heroId: "hero-a", monsterId: "enemy-a",
    skillId: "guard_stance", durationRounds: 2, targets: ["h", 0], sourceMana: [2, 0, 20],
  },
  {
    sequence: 6, type: "hero.defeated", round: 3, heroId: "hero-b", monsterId: "enemy-b",
    damage: 12, heroHpBefore: 12, heroHp: 0, heroMaxHp: 35,
  },
  {
    sequence: 7, type: "hero.hit", round: 4, heroId: "hero-a", monsterId: "enemy-a",
    damage: 16, enemyHp: 0, enemyMaxHp: 16,
  },
  { sequence: 8, type: "encounter.victory" },
];

function encounter(events: CanonicalDungeonTranscriptEvent[] = transcript): CanonicalDungeonEncounterRecord {
  return {
    encounterId: "effects-cycle",
    kind: "fight",
    floor: 1,
    room: 1,
    outcome: "victory",
    roundCount: 4,
    enemy: { id: "pack", name: "Meute", hp: 0, maxHp: 32 },
    enemies: [
      { id: "enemy-a", name: "Rat des canaux", hp: 0, maxHp: 16 },
      { id: "enemy-b", name: "Rat galeux", hp: 16, maxHp: 16 },
    ],
    initialActors: {
      v: 1,
      h: [
        ["hero-a", "Novice_Female_1", 30, 40, 20, 20, 0],
        ["hero-b", "Aede_Male_2", 12, 35, 60, 60, 0],
      ],
      b: "rat-pack",
      e: [["a", 16, 16], ["b", 16, 16]],
    },
    transcript: events,
    rewards: { gold: 0, loot: [] },
  };
}

function stepIndex(timeline: EncounterSceneTimeline, sequence: number): number {
  const index = timeline.steps.findIndex((step) => step.sequence === sequence);
  if (index < 0) throw new Error(`no step for sequence ${sequence}`);
  return index;
}

/** Active effects after the step of `sequence`, as "source:skill:remainingRounds". */
function effectsAfter(timeline: EncounterSceneTimeline, sequence: number): string[] {
  const state = projectEncounterScene(timeline, { visibleCount: stepIndex(timeline, sequence) + 1, complete: false });
  const sourceById = new Map(timeline.actors.map((actor) => [actor.id, actor.sourceId]));
  return state.activeEffects
    .map((effect) => `${sourceById.get(effect.targetId)}:${effect.sourceSkillId}:${effect.remainingRounds}`)
    .sort();
}

describe("temporary effect cycle in the encounter scene", () => {
  const timeline = createEncounterSceneTimeline(encounter());

  it("starts self buffs and collective debuffs on their real targets", () => {
    expect(effectsAfter(timeline, 1)).toEqual(["hero-a:guard_stance:2"]);
    expect(effectsAfter(timeline, 2)).toEqual([
      "enemy-a:discordant_chord:1",
      "enemy-b:discordant_chord:1",
      "hero-a:guard_stance:2",
    ]);
  });

  it("expires at the round end like the resolver and renews instead of stacking", () => {
    // Round 2: the one-round debuff ended, the guard counted down, the song covers both allies.
    expect(effectsAfter(timeline, 4)).toEqual([
      "hero-a:guard_stance:1",
      "hero-a:inspiring_song:2",
      "hero-b:inspiring_song:2",
    ]);
    // Casting the guard again replaces it with its full duration.
    expect(effectsAfter(timeline, 5)).toEqual([
      "hero-a:guard_stance:2",
      "hero-a:inspiring_song:2",
      "hero-b:inspiring_song:2",
    ]);
    expect(effectsAfter(timeline, 6)).toEqual([
      "hero-a:guard_stance:1",
      "hero-a:inspiring_song:1",
      "hero-b:inspiring_song:1",
    ]);
    expect(effectsAfter(timeline, 7)).toEqual([]);
  });

  it("clears every effect with the encounter result", () => {
    expect(effectsAfter(timeline, 8)).toEqual([]);
    expect(projectEncounterScene(timeline).activeEffects).toEqual([]);
  });

  it("adds no playback step and keeps the mana change on the cast", () => {
    const withoutEffectData = createEncounterSceneTimeline(encounter(transcript.map(
      ({ durationRounds: _duration, ...event }) => event as CanonicalDungeonTranscriptEvent,
    )));
    expect(withoutEffectData.steps.map((step) => step.id)).toEqual(timeline.steps.map((step) => step.id));
    const cast = timeline.steps[stepIndex(timeline, 1)];
    expect(cast.impacts).toEqual([expect.objectContaining({
      kind: "resource",
      mana: { before: 20, after: 2, maximum: 20 },
    })]);
  });

  it("keeps older traces neutral when targets or duration are missing", () => {
    const legacy = createEncounterSceneTimeline(encounter(transcript.map((event) => {
      const { targets: _targets, ...withoutTargets } = event;
      return withoutTargets as CanonicalDungeonTranscriptEvent;
    })));
    expect(legacy.steps.flatMap((step) => step.effectApplications)).toEqual([]);
    expect(projectEncounterScene(legacy, { visibleCount: legacy.steps.length, complete: false }).activeEffects).toEqual([]);
  });

  it("labels markers in the combat scene and hides them on a knocked-out target", () => {
    const state = projectEncounterScene(timeline, { visibleCount: stepIndex(timeline, 6) + 1, complete: false });
    const view = createDungeonCombatSceneView(state);
    const heroA = view.actors.find((actor) => actor.id === timeline.actors.find((entry) => entry.sourceId === "hero-a")?.id);
    const heroB = view.actors.find((actor) => actor.id === timeline.actors.find((entry) => entry.sourceId === "hero-b")?.id);

    expect(heroA?.statusMarkers).toEqual([
      expect.objectContaining({
        polarity: "buff", label: "Chant inspirant (bonus, 1 tour)", name: "Chant inspirant", kindLabel: "Bonus",
        effectSummary: "+25% dégâts physiques, +25% dégâts magiques", remainingRounds: 1, roundsLabel: "Encore 1 tour",
      }),
      expect.objectContaining({
        polarity: "buff", label: "Posture défensive (bonus, 1 tour)",
        effectSummary: "+25% défense physique", remainingRounds: 1,
      }),
    ]);
    expect(heroB?.state).toBe("ko");
    expect(heroB?.statusMarkers).toEqual([]);
  });

  it("gives buff and debuff casts their category rendering instead of the neutral notice", () => {
    for (const sequence of [1, 2]) {
      const view = createDungeonCombatSceneView(
        projectEncounterScene(timeline, { visibleCount: stepIndex(timeline, sequence) + 1, complete: false }),
      );
      expect(view).toMatchObject({ actionMode: "status", neutralNotice: false });
    }
  });

  it("keeps the neutral notice hidden for a buff without a recipe", () => {
    const unknownSkill = createEncounterSceneTimeline(encounter(transcript.map((event) => (
      event.sequence === 1 ? { ...event, skillId: "future_buff" } : event
    ))));
    const view = createDungeonCombatSceneView(
      projectEncounterScene(unknownSkill, { visibleCount: stepIndex(unknownSkill, 1) + 1, complete: false }),
    );
    expect(view).toMatchObject({ actionMode: "neutral", neutralNotice: false });
  });

  it("labels debuffs on enemies", () => {
    const state = projectEncounterScene(timeline, { visibleCount: stepIndex(timeline, 2) + 1, complete: false });
    const view = createDungeonCombatSceneView(state);
    const enemyMarkers = view.actors.filter((actor) => actor.team === "enemies").map((actor) => actor.statusMarkers);
    expect(enemyMarkers).toEqual([
      [expect.objectContaining({ polarity: "debuff", label: "Accord discordant (malus, 1 tour)" })],
      [expect.objectContaining({ polarity: "debuff", label: "Accord discordant (malus, 1 tour)" })],
    ]);
    expect(enemyMarkers[0]?.[0]).toMatchObject({ kindLabel: "Malus", effectSummary: expect.stringMatching(/^-25% dégâts physiques/) });
  });
});
