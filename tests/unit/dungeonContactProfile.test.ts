import { describe, expect, it } from "vitest";
import type { CanonicalDungeonEncounterRecord } from "../../shared/contracts/authoritative";
import { createEncounterSceneProjection, createEncounterSceneTimeline } from "../../src/domain/encounterSceneProjection";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { CREATURE_ATTACKS, getDungeonContactProfile } from "../../src/domain/dungeonContactProfile";
import { contactFamiliesRecord, contactFamiliesLethalRecord } from "../browser/fixtures/contactFamiliesRecord";
import { resolveAuthoritativeDungeonEncounter } from "../../shared/domain/authoritative-dungeon";
import { initialTownState } from "../../supabase/functions/game-api/town-authority";
import { UNDERCITY_ZONES } from "../../shared/domain/undercity";
import { createCreatureRecord } from "../browser/fixtures/creatureRecord";
import { makeHero } from "../fixtures/game";

function sceneAt(visibleCount: number, record: CanonicalDungeonEncounterRecord = contactFamiliesRecord) {
  return createEncounterSceneProjection(record, new Map(), { visibleCount, complete: false });
}
function viewAt(count: number) { return createDungeonCombatSceneView(sceneAt(count)); }

describe("CDI-120 creature attacks", () => {
  const views = (pack: string) => {
    const record = createCreatureRecord(pack);
    return record.transcript.slice(1).map((event, index) => ({ event, view: createDungeonCombatSceneView(sceneAt(index + 2, record)) }));
  };

  it("hits with the body part and the size of each creature, on the recorded target only", () => {
    for (const [pack, attacks] of [
      ["rat-pack", ["bite", "bite", "bite"]], ["water-parasites", ["suction", "pinch", "bite"]],
      ["cistern-leeches", ["suction", "suction"]], ["vermin-mother", ["claw"]], ["court-vermin", ["bite", "claw"]],
      ["pipe-slime", ["slime"]], ["reservoir-slime", ["slime"]],
    ] as const) {
      attacks.forEach((style, index) => {
        const { event, view } = views(pack)[index];
        const marks = view.effects.filter((effect) => effect.contact);
        expect(marks).toHaveLength(1);
        expect(marks[0].contact).toMatchObject({ style, delayMs: 160, creature: { style } });
        expect(view.actors.find((actor) => actor.id === marks[0].targetActorId)?.name).toBe(event.heroName);
        expect(view.actors.find((actor) => actor.active)?.contact?.style).toBe(style);
      });
    }
    const size = (pack: string) => views(pack)[0].view.effects.find((effect) => effect.contact)!.contact!.creature!;
    expect(size("colossal-rat").size).toBeGreaterThan(size("rat-pack").size);
    expect([size("pipe-slime").matter, size("reservoir-slime").matter]).toEqual(["green", "blue"]);
  });

  it("draws nothing on a dodge and still draws the lethal hit", () => {
    const [, , , dodged, , lethal] = views("water-parasites").map(({ view }) => view);
    expect(dodged.effects.filter((effect) => effect.contact)).toEqual([]);
    expect(dodged.actors.filter((actor) => actor.reaction === "dodge")).toHaveLength(1);
    expect(lethal.effects.filter((effect) => effect.contact)).toHaveLength(1);
    expect(lethal.actors.filter((actor) => actor.reaction === "ko")).toHaveLength(1);
  });

  it("only names creatures that exist", () => {
    const keys = new Set(UNDERCITY_ZONES.flatMap((zone) => [...zone.encounters, zone.elite, zone.boss])
      .flatMap((blueprint) => blueprint.members.map((member) => `${blueprint.id}:${member.key}`)));
    expect(Object.keys(CREATURE_ATTACKS).filter((key) => !keys.has(key))).toEqual([]);
  });
});

describe("CDI-118 contact choreography", () => {
  it("uses the historical sprite weapon and preserves legacy identity aliases", () => {
    const scene = sceneAt(2);
    const source = scene.actors.find((actor) => actor.id === scene.activeStep?.sourceActorId)!;
    for (const [visualKey, style] of [
      ["Novice_Male_0", "light"], ["Guerrier_Male_2", "heavy"],
      ["Guerrier_Female_1", "thrust"], ["Voleur_Male_13", "thrust"],
    ]) {
      expect(getDungeonContactProfile(scene.activeStep, { ...source, visualKey })?.style).toBe(style);
    }
    expect(getDungeonContactProfile(scene.activeStep, { ...source, visualKey: "Archer_Male_0" })).toBeNull();
  });

  it("makes heavy deliberate and quick brief, with synchronized health contacts", () => {
    for (const [count, pace, contactMs, durationMs] of [[5, "heavy", 220, 400], [7, "quick", 96, 240]] as const) {
      const view = viewAt(count);
      expect(view.actors.find((actor) => actor.active)?.contact).toMatchObject({ pace, contacts: [contactMs], durationMs });
      const mark = view.effects.find((effect) => effect.contact)!;
      expect(mark.contact?.delayMs).toBe(contactMs);
      expect(view.actors.find((actor) => actor.id === mark.targetActorId)?.healthChanges?.[0].delayMs).toBe(contactMs);
    }
  });

  it("plays exactly the two received impacts and their intermediate health", () => {
    const view = viewAt(8);
    expect(view.actors.find((actor) => actor.active)?.contact?.contacts).toEqual([110, 190]);
    const marks = view.effects.filter((effect) => effect.contact);
    expect(marks.map((effect) => [effect.label, effect.contact?.delayMs, effect.kind])).toEqual([
      ["−4", 110, "damage"], ["−6", 190, "critical"],
    ]);
    expect(new Set(marks.map((effect) => effect.targetActorId)).size).toBe(1);
    const target = view.actors.find((actor) => actor.id === marks[0].targetActorId)!;
    expect(target.healthChanges).toEqual([{ value: 30, delayMs: 110 }, { value: 24, delayMs: 190 }]);
    expect(marks.map((effect) => effect.delayMs + effect.offset * 600)).toEqual([110, 190]);
    expect(marks.map((effect) => effect.lane)).toEqual([0, 1]);
    expect(target.reactionContact).toMatchObject({ delayMs: 110, intervalMs: 80, count: 2 });
    expect(target.hitFlashes).toEqual([{ delayMs: 110, critical: false }, { delayMs: 190, critical: true }]);
    expect(view.effects.filter((effect) => effect.kind === "skill")).toHaveLength(1);
    expect(view.effects.filter((effect) => effect.kind === "mana-spent").map((effect) => effect.label))
      .toEqual(["PM −32 · 68/100"]);
    expect(contactFamiliesRecord.transcript.filter((event) => event.skillId === "double_cut")).toHaveLength(1);
  });

  it("distinguishes the single heavy sweep from the two hits of Double entaille", () => {
    const normal = viewAt(4).effects.filter((effect) => effect.contact);
    const skill = viewAt(7).effects.filter((effect) => effect.contact);
    expect(normal).toHaveLength(1);
    expect(normal[0].contact).toMatchObject({ style: "thrust", pace: "normal" });
    expect(skill).toHaveLength(1);
    expect(skill[0].contact).toMatchObject({ style: "thrust", pace: "quick", delayMs: 96 });
    expect(viewAt(8).effects.filter((effect) => effect.contact).every((effect) => effect.contact?.pace === "double")).toBe(true);
  });

  it("reacts on the struck hero even when the enemy has no weapon contact profile", () => {
    const view = viewAt(11);
    const target = view.actors.find((actor) => actor.team === "heroes" && actor.reaction === "impact");
    expect(target?.reactionContact).toEqual({ delayMs: 160, count: 1, intervalMs: 150 });
    expect(target?.hitFlashes).toEqual([{ delayMs: 160, critical: false }]);
    expect(view.actors.filter((actor) => actor.reactionContact)).toHaveLength(1);
  });

  it("does not invent the advertised second hit after a lethal first hit", () => {
    const view = createDungeonCombatSceneView(sceneAt(10, contactFamiliesLethalRecord));
    expect(view.actors.find((actor) => actor.active)?.contact?.contacts).toEqual([110]);
    expect(view.effects.filter((effect) => effect.contact)).toHaveLength(1);
    expect(view.actors.flatMap((actor) => actor.hitFlashes ?? [])).toEqual([{ delayMs: 110, critical: false }]);
    expect(view.actors.filter((actor) => actor.team === "enemies" && actor.state !== "ko")).toHaveLength(2);
    const next = viewAt(11);
    expect(next.actors.filter((actor) => actor.team === "heroes").every((actor) => actor.visualPose === "combat_idle")).toBe(true);
  });

  it("stops contacts, flashes and damage labels after a lethal hit in a real resolver transcript", () => {
    const hero = makeHero({
      id: "lethal-rogue", classType: "Voleur", spriteIndex: 3,
      activeSkills: ["double_cut"], currentHp: 2000, currentMana: 1000,
      calculatedStats: {
        ...makeHero().calculatedStats, maxHp: 2000, hp: 2000,
        maxMana: 1000, mana: 1000, physicalDamage: 13,
        physicalDefense: 1000, criticalChance: 1, speed: 1,
      },
    });
    const state = { ...initialTownState(), heroes: [hero], currentEncounter: {
      encounterId: "lethal-double-cut", kind: "pending" as const, status: "active" as const,
      dungeonId: "undercity", floor: 1, room: 1, participantHeroIds: [hero.id],
    } };
    const { encounter } = resolveAuthoritativeDungeonEncounter(state, "lethal-double-cut", {
      next: () => 0, nextInt: () => 0,
    });
    const event = encounter.transcript.find((entry) => entry.skillId === "double_cut")!;
    expect(event.hitResults).toEqual([
      { hit: 1, damage: 17, critical: true }, { hit: 2, damage: 17, critical: true },
    ]);
    expect(event.enemyMaxHp).toBe(16);
    const before = structuredClone(encounter);
    const timeline = createEncounterSceneTimeline(encounter);
    const index = timeline.steps.findIndex((step) => step.sequence === event.sequence);
    const scene = createEncounterSceneProjection(encounter, new Map(), { visibleCount: index + 1, complete: false });
    const view = createDungeonCombatSceneView(scene);
    const strikes = scene.activeStep!.impacts.filter((impact) => impact.hp);
    expect(strikes).toHaveLength(1);
    expect(strikes[0]).toMatchObject({ hit: 1, appliedValue: 16, hp: { before: 16, after: 0 } });
    expect(view.actors.find((actor) => actor.active)?.contact?.contacts).toEqual([110]);
    expect(view.effects.filter((effect) => effect.contact)).toHaveLength(1);
    expect(view.actors.flatMap((actor) => actor.hitFlashes ?? [])).toEqual([{ delayMs: 110, critical: true }]);
    expect(view.actors.filter((actor) => actor.team === "enemies" && actor.state !== "ko")).toHaveLength(2);
    expect(encounter).toEqual(before);
  });

  it("announces the recorded skill name and keeps old traces honest", () => {
    const scene = sceneAt(5);
    expect(scene.activeStep?.skillName).toBe("Frappe lourde");
    expect(createDungeonCombatSceneView(scene).effects.find((effect) => effect.kind === "skill"))
      .toMatchObject({ label: "Frappe lourde", targetActorId: scene.activeStep?.sourceActorId });
    scene.activeStep!.skillName = null;
    expect(createDungeonCombatSceneView(scene).effects.find((effect) => effect.kind === "skill")?.label).toBe("Compétence inconnue");
    expect(viewAt(2).effects.some((effect) => effect.kind === "skill")).toBe(false);
    expect(viewAt(6).effects.some((effect) => effect.contact)).toBe(false);
    expect(viewAt(6).actors.flatMap((actor) => actor.hitFlashes ?? [])).toEqual([]);
  });
});
