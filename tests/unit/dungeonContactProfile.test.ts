import { describe, expect, it } from "vitest";
import type { CanonicalDungeonEncounterRecord } from "../../shared/contracts/authoritative";
import { createEncounterSceneProjection, createEncounterSceneTimeline } from "../../src/domain/encounterSceneProjection";
import { createDungeonCombatSceneView } from "../../src/domain/dungeonCombatScene";
import { getSpellEffect } from "../../src/domain/spellEffect";
import { CREATURE_ATTACKS, getDungeonContactProfile } from "../../src/domain/dungeonContactProfile";
import { contactFamiliesRecord, contactFamiliesLethalRecord } from "../browser/fixtures/contactFamiliesRecord";
import { resolveAuthoritativeDungeonEncounter } from "../../shared/domain/authoritative-dungeon";
import { initialTownState } from "../../supabase/functions/game-api/town-authority";
import { CANONICAL_HERO_CLASS_TIERS } from "../../shared/domain/hero-classes";
import { UNDERCITY_ZONES } from "../../shared/domain/undercity";
import { UNDERCITY_COURT_ENEMY_VARIANT_VISUALS } from "../../src/assets/undercityCourtVisualManifest";
import { createReviewRecord } from "../browser/fixtures/reviewFights";
import { makeHero } from "../fixtures/game";

function sceneAt(visibleCount: number, record: CanonicalDungeonEncounterRecord = contactFamiliesRecord) {
  return createEncounterSceneProjection(record, new Map(), { visibleCount, complete: false });
}
function viewAt(count: number) { return createDungeonCombatSceneView(sceneAt(count)); }

describe("CDI-120 creature attacks", () => {
  /** Attacks of the creatures in a real fight, with the event the resolver recorded. */
  const attacks = (pack: string) => {
    const record = createReviewRecord("creatures", pack);
    return createEncounterSceneTimeline(record).steps.flatMap((step, index) => {
      const event = record.transcript.find((candidate) => candidate.sequence === step.sequence)!;
      if (!["enemy.hit", "enemy.dodged", "hero.defeated"].includes(event.type)) return [];
      const view = createDungeonCombatSceneView(sceneAt(index + 1, record));
      return [{ event, view, member: record.enemies!.findIndex(({ id }) => id === event.monsterId), marks: view.effects.filter((effect) => effect.contact) }];
    });
  };

  it("hits with the body part and the size of each creature, on the recorded target only", () => {
    for (const [pack, styles] of [
      ["rat-pack", ["bite", "bite", "bite"]], ["water-parasites", ["suction", "pinch", "bite"]],
      ["cistern-leeches", ["suction", "suction"]], ["vermin-mother", ["claw"]], ["court-vermin", ["bite", "claw"]],
      ["pipe-slime", ["slime"]], ["reservoir-slime", ["slime"]],
    ] as const) {
      const hits = attacks(pack).filter(({ event }) => event.type !== "enemy.dodged");
      expect(new Set(hits.map(({ member }) => member)).size, pack).toBe(styles.length);
      for (const { event, view, member, marks } of hits) {
        expect(marks).toHaveLength(1);
        expect(marks[0].contact).toMatchObject({ style: styles[member], delayMs: 160, creature: { style: styles[member] } });
        expect(view.actors.find((actor) => actor.id === marks[0].targetActorId)?.name).toBe(event.heroName);
        expect(view.actors.find((actor) => actor.active)?.contact?.style).toBe(styles[member]);
      }
    }
    const creature = (pack: string) => attacks(pack).find(({ marks }) => marks.length)!.marks[0].contact!.creature!;
    expect(creature("colossal-rat").size).toBeGreaterThan(creature("rat-pack").size);
    expect([creature("pipe-slime").matter, creature("reservoir-slime").matter]).toEqual(["green", "blue"]);
  });

  it("draws nothing on a dodge and still draws the lethal hit", () => {
    const played = attacks("water-parasites");
    const dodged = played.find(({ event }) => event.type === "enemy.dodged")!;
    const lethal = played.find(({ event }) => event.type === "hero.defeated")!;
    expect(dodged.marks).toEqual([]);
    expect(dodged.view.actors.filter((actor) => actor.reaction === "dodge")).toHaveLength(1);
    expect(lethal.marks).toHaveLength(1);
    expect(lethal.view.actors.filter((actor) => actor.reaction === "ko")).toHaveLength(1);
  });

  it("only names creatures that exist", () => {
    const keys = new Set(UNDERCITY_ZONES.flatMap((zone) => [...zone.encounters, zone.elite, zone.boss])
      .flatMap((blueprint) => blueprint.members.map((member) => `${blueprint.id}:${member.key}`)));
    for (const { blueprintId, memberKey, variantKey } of UNDERCITY_COURT_ENEMY_VARIANT_VISUALS) keys.add(`${blueprintId}:${memberKey}:${variantKey}`);
    expect(Object.keys(CREATURE_ATTACKS).filter((key) => !keys.has(key))).toEqual([]);
  });
});

describe("CDI-118 and CDI-119 contacts in real fights", () => {
  it.each([["contact", "families"], ["contact", "lethal"], ["pugilist", "pugilist"], ["pugilist", "combo"]] as const)(
    "marks every hit that lands in %s/%s, and no hit after a death", (review, fight) => {
      const record = createReviewRecord(review, fight);
      const timeline = createEncounterSceneTimeline(record);
      const landed = new Map<string, Set<number>>();
      for (const [index, step] of timeline.steps.entries()) {
        if (step.type !== "hero.skill.damage") continue;
        const view = createDungeonCombatSceneView(sceneAt(index + 1, record));
        const marks = view.effects.filter((effect) => effect.contact);
        expect(marks).toHaveLength(step.impacts.filter((impact) => impact.hp).length);
        expect(view.effects.filter((effect) => effect.kind === "skill")).toHaveLength(1);
        expect(view.actors.filter((actor) => actor.active)).toHaveLength(1);
        landed.set(step.skillId!, (landed.get(step.skillId!) ?? new Set()).add(marks.length));
      }
      if (fight === "families") expect(landed.get("double_cut")).toContain(2);
      if (fight === "lethal") expect(landed.get("double_cut")).toContain(1);
      if (fight === "pugilist") expect(landed.get("cleaving_strike")).toContain(3);
      if (fight === "combo") expect(landed.get("rapid_combo")).toContain(5);
    });
});

describe("CDI-160 basic attacks", () => {
  const scene = sceneAt(2);
  const step = scene.activeStep!;
  const source = scene.actors.find((actor) => actor.id === step.sourceActorId)!;

  it("gives every enemy a mark, or a shot", () => {
    const keys = UNDERCITY_ZONES.flatMap((zone) => [...zone.encounters, zone.elite, zone.boss])
      .flatMap((blueprint) => blueprint.members.map((member) => `${blueprint.id}:${member.key}`));
    const bare = keys.filter((contentKey) => {
      const enemy = { ...source, contentKey, visualKey: null };
      return getSpellEffect({ type: "enemy.hit", skillId: null }, enemy) !== "shot" && !getDungeonContactProfile(step, enemy);
    });
    expect(keys.length).toBeGreaterThan(60);
    expect(bare).toEqual([]);
  });

  it("gives every class a mark, or a shot", () => {
    const hit = { ...step, type: "hero.hit", skillId: null };
    const bare = (Object.keys(CANONICAL_HERO_CLASS_TIERS)).filter((classType) => {
      const hero = { ...source, contentKey: null, visualKey: `${classType}_Female_1` };
      return getSpellEffect(hit, hero) !== "shot" && !getDungeonContactProfile(hit, hero);
    });
    expect(bare).toEqual([]);
  });

  it("enlarges the weapon of a round of assault", () => {
    const record = createReviewRecord("armed", "barricade-colossus");
    const sizes = createEncounterSceneTimeline(record).steps.flatMap((entry, index) => {
      if (entry.type !== "enemy.hit") return [];
      const view = createDungeonCombatSceneView(sceneAt(index + 1, record));
      const contact = view.effects.find((effect) => effect.contact)!.contact!;
      return [[contact.style, view.actors.find((actor) => actor.active)!.assault ? "assault" : "usual", contact.size]];
    });
    expect(new Set(sizes.map((entry) => entry.join()))).toEqual(new Set(["blunt,usual,1.35", "blunt,assault,1.6875"]));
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
