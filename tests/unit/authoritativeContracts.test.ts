import { describe, expect, it } from "vitest";
import { CANONICAL_COMMAND_TYPES, CURRENT_CANONICAL_STATE_VERSION, validateCanonicalCommandEnvelope, validateCanonicalGameState } from "../../shared/contracts/authoritative";
import { validateAuthoritativeHero } from "../../shared/domain/authoritative-hero-validation";
import { makeHero } from "../fixtures/game";
import { initialTownState } from "../../supabase/functions/game-api/town-authority";
import { createUndercityProgress } from "../../shared/domain/undercity-progression";

const validEnvelope = {
  commandId: "11111111-1111-4111-8111-111111111111",
  idempotencyKey: "22222222-2222-4222-8222-222222222222",
  clientVersion: "cdi-052",
  expectedRevision: 0,
  command: { type: "building.upgrade", buildingId: "habitation" },
};

describe("authoritative shared contracts", () => {
  it("accepts the canonical command envelope", () => {
    expect(validateCanonicalCommandEnvelope(validEnvelope)).toEqual([]);
  });

  it("rejects missing metadata and renamed fields", () => {
    const errors = validateCanonicalCommandEnvelope({
      commandId: validEnvelope.commandId,
      idempotencyKey: validEnvelope.idempotencyKey,
      expectedRevision: 0,
      command: { type: "building.upgrade", building: "habitation" },
    });
    expect(errors).toEqual(expect.arrayContaining(["clientVersion is required"]));
  });

  it("rejects unsupported command types", () => {
    expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command: { type: "building.upgrade_local" } })).toContain("unsupported command type");
    expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command: { type: "inventory.add", itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "legendary", count: 1 } })).toContain("unsupported command type");
    expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command: { type: "inventory.remove", itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "common", count: 1 } })).toContain("unsupported command type");
  });

  it("validates the bounded automatic dungeon advance payload", () => {
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.auto_advance", floor: 1 },
    })).toEqual([]);
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.auto_advance", floor: 0 },
    })).toContain("command.floor must be an integer >= 1");
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.auto_advance", floor: 1, rooms: 2 },
    } as never)).toContain("command contains unsupported fields");
  });

  it("validates explicit UnderCity resume and farm selection payloads", () => {
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.resume", dungeonId: "undercity" },
    })).toEqual([]);
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.select_farm_zone", dungeonId: "undercity", zoneId: "sewers" },
    })).toEqual([]);
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.select_farm_zone", dungeonId: "undercity", zoneId: "" },
    })).toContain("command.zoneId is required");
  });

  it("validates explicit checkpoint decisions", () => {
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.checkpoint_decide", decision: "continue" },
    })).toEqual([]);
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.checkpoint_decide", decision: "return_to_town" },
    })).toEqual([]);
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "dungeon.checkpoint_decide", decision: "replace_party" },
    })).toContain("command.decision is invalid");
  });

  it("bounds condensed building upgrades", () => {
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "building.upgrade", buildingId: "ferme", levels: 5 },
    })).toEqual([]);
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "building.upgrade", buildingId: "ferme", levels: 6 },
    })).toContain("command.levels must be an integer between 1 and 5");
  });

  it("strictly validates forge and inventory payloads", () => {
    expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command: { type: "inventory.recycle", itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "mythic" } })).toEqual(expect.arrayContaining(["command contains unsupported fields", "command.instanceId is required"]));
    expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command: { type: "inventory.recycle", instanceId: "item-1" } })).toEqual([]);
    for (const [command, valid] of [
      [{ type: "inventory.recycle_many", instanceIds: ["a", "b"] }, true],
      [{ type: "inventory.lock", instanceIds: ["a"], locked: false }, true],
      [{ type: "inventory.recycle_many", instanceIds: [] }, false],
      [{ type: "inventory.recycle_many", instanceIds: ["a", "a"] }, false],
      [{ type: "inventory.recycle_many", instanceIds: Array.from({ length: 501 }, (_, index) => `item-${index}`) }, false],
      [{ type: "inventory.recycle_many", instanceIds: ["a"], locked: true }, false],
      [{ type: "inventory.lock", instanceIds: ["a"] }, false],
    ] as const) {
      expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command }).length === 0, JSON.stringify(command).slice(0, 80)).toBe(valid);
    }
    expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command: { type: "hero.equip", heroId: "hero-1", instanceId: "item-1" } })).toEqual([]);
    expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command: { type: "forge.finalize", previewId: "preview", accepted: false } })).toContain("command contains unsupported fields");
    expect(validateCanonicalCommandEnvelope({ ...validEnvelope, command: { type: "forge.finalize", previewId: "preview", acceptUpgrade: true } })).toContain("command.chosenModifierStat is required for an upgrade");
  });

  it("keeps the authoritative command registry unique and complete", () => {
    expect(new Set(CANONICAL_COMMAND_TYPES).size).toBe(CANONICAL_COMMAND_TYPES.length);
    expect(CANONICAL_COMMAND_TYPES).toEqual(expect.arrayContaining([
      "onboarding.offer", "onboarding.start",
      "hero.recruit_offer",
      "forge.finalize",
      "dungeon.select_floor",
      "cheat.grant_resources",
    ]));
  });

  it("requires canonical state fields and names", () => {
    const errors = validateCanonicalGameState({ totalCitizens: 3, unlockedDistricts: {} });
    expect(errors).toEqual(expect.arrayContaining(["stateVersion is required", "totalCitizensCount is required", "districts is required", "forgeMaterials is required", "itemBlueprints is required", "encounterHistory is required", "rngState is required"]));
  });

  it("keeps runtime resources, hero options and active encounters aligned with TypeScript", () => {
    const errors = validateCanonicalGameState({
      stateVersion: CURRENT_CANONICAL_STATE_VERSION,
      heroProgressionModelId: "harmonized-level-bands-v2",
      ...initialTownState(42),
      resources: { gold: 1, food: 1, wood: 1, stone: 1, gems: 1 },
      heroes: [{
        ...makeHero(),
        gender: "Unknown",
        spriteIndex: -1,
        isElite: "yes",
        equipment: {
          mainHand: {
            instanceId: "invalid-modifier",
            itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1",
            rarity: "common",
            modifiers: [{ stat: "physicalDamage", value: 1 }],
          },
          relic: null,
        },
      }],
      currentEncounter: {
        encounterId: "invalid-encounter",
        kind: "fight",
        status: "finished",
        floor: 1,
        room: 1,
      },
    });

    expect(errors).toEqual(expect.arrayContaining([
      "resources contains unsupported fields",
      "resources.ore is required",
      "heroes[0].gender is invalid",
      "heroes[0].spriteIndex must be an integer >= 0",
      "heroes[0].isElite must be a boolean",
      "heroes[0].equipment contains unsupported slots",
      "heroes[0].equipment.mainHand.modifiers[0].type is invalid",
      "currentEncounter.kind must be pending",
      "currentEncounter.status must be active",
    ]));
  });

  it("requires active encounter participants to be non-empty existing hero ids", () => {
    const hero = makeHero({ id: "known-hero" });
    const base = {
      ...initialTownState(42),
      heroes: [hero],
      dungeonProgress: createUndercityProgress([hero.id]),
    };
    const encounter = {
      encounterId: "encounter-contract",
      kind: "pending" as const,
      status: "active" as const,
      dungeonId: "undercity",
      floor: 1,
      room: 1,
    };

    expect(validateCanonicalGameState({
      ...base,
      currentEncounter: { ...encounter, participantHeroIds: [] },
    })).toContain("currentEncounter.participantHeroIds must contain at least one unique hero id");
    expect(validateCanonicalGameState({
      ...base,
      currentEncounter: { ...encounter, participantHeroIds: ["missing-hero"] },
    })).toContain("currentEncounter.participantHeroIds must reference existing heroes");
  });

  it("validates dungeon segment phase invariants", () => {
    const hero = makeHero({ id: "segment-contract-hero" });
    const base = {
      ...initialTownState(42),
      heroes: [hero],
      dungeonProgress: createUndercityProgress([hero.id]),
    };
    const running = structuredClone(base);
    running.dungeonProgress.expedition = {
      ...running.dungeonProgress.expedition,
      phase: "running",
      segmentHeroIds: [hero.id],
    };
    expect(validateCanonicalGameState(running)).toEqual([]);

    const invalidKo = structuredClone(running);
    invalidKo.dungeonProgress.expedition.knockedOutHeroIds = ["missing-hero"];
    expect(validateCanonicalGameState(invalidKo)).toContain(
      "dungeonProgress.expedition.knockedOutHeroIds must be a subset of segmentHeroIds",
    );

    const invalidCheckpoint = structuredClone(running);
    invalidCheckpoint.dungeonProgress.expedition.phase = "checkpoint_decision";
    invalidCheckpoint.dungeonProgress.expedition.checkpointFloor = 6;
    expect(validateCanonicalGameState(invalidCheckpoint)).toEqual(expect.arrayContaining([
      "dungeonProgress.expedition.checkpointFloor is invalid",
    ]));

    const knockedOutParticipant = structuredClone(running);
    knockedOutParticipant.heroes[0] = makeHero({
      id: hero.id,
      currentHp: 0,
      isActive: false,
      status: "resting",
    });
    knockedOutParticipant.dungeonProgress.expedition.knockedOutHeroIds = [hero.id];
    knockedOutParticipant.currentEncounter = {
      encounterId: "invalid-ko-participant",
      kind: "pending",
      status: "active",
      dungeonId: "undercity",
      floor: 1,
      room: 1,
      participantHeroIds: [hero.id],
    };
    expect(validateCanonicalGameState(knockedOutParticipant)).toContain(
      "currentEncounter.participantHeroIds must be operational and not knocked out",
    );

    const checkpoint = structuredClone(running);
    checkpoint.currentEncounter = null;
    checkpoint.autoExplore = false;
    checkpoint.activeDungeonFloor = 6;
    checkpoint.activeDungeonRoom = 1;
    checkpoint.dungeonProgress.expedition = {
      ...checkpoint.dungeonProgress.expedition,
      phase: "checkpoint_decision",
      floor: 6,
      room: 1,
      checkpointFloor: 5,
      autoExploreBeforeCheckpoint: true,
    };
    expect(validateCanonicalGameState(checkpoint)).toEqual([]);

    expect(validateCanonicalGameState({ ...checkpoint, autoExplore: true })).toContain(
      "checkpoint decision requires autoExplore to be false",
    );
    expect(validateCanonicalGameState({ ...checkpoint, activeDungeonFloor: 5 })).toContain(
      "activeDungeonFloor must match dungeonProgress.expedition.floor",
    );
    const misplacedCheckpoint = structuredClone(checkpoint);
    misplacedCheckpoint.dungeonProgress.expedition.floor = 5;
    misplacedCheckpoint.activeDungeonFloor = 5;
    expect(validateCanonicalGameState(misplacedCheckpoint)).toContain(
      "checkpoint decision position must follow the completed checkpoint",
    );
  });

  it("validates encounter history unions and transcript fields", () => {
    const errors = validateCanonicalGameState({
      stateVersion: CURRENT_CANONICAL_STATE_VERSION,
      heroProgressionModelId: "harmonized-level-bands-v2",
      ...initialTownState(42),
      encounterHistory: [{
        encounterId: "invalid-history",
        dungeonId: "",
        kind: "unknown",
        floor: 1,
        room: 1,
        outcome: "escaped",
        roundCount: 1,
        enemy: { hp: "ten", maxHp: 10, isBoss: "yes" },
        enemies: [
          { id: "duplicate", name: "", hp: 11, maxHp: 10, role: "unknown", effects: [1] },
          { id: "duplicate", name: "Second", hp: 1, maxHp: 1 },
        ],
        transcript: [{
          sequence: -1,
          type: "",
          category: "debug",
          damage: Number.NaN,
          sourceMana: [10, 11, 10],
          targets: ["e", 0, 0],
          treasureOutcome: "unknown",
          hitResults: [{ hit: 0, critical: "yes", damage: Number.NaN }],
        }],
        rewards: { gold: 0, loot: [] },
      }],
    });

    expect(errors).toEqual(expect.arrayContaining([
      "encounterHistory[0].kind is invalid",
      "encounterHistory[0].dungeonId is invalid",
      "encounterHistory[0].outcome is invalid",
      "encounterHistory[0].enemy.hp must be a finite number",
      "encounterHistory[0].enemy.isBoss must be a boolean",
      "encounterHistory[0].enemies[0].name is required",
      "encounterHistory[0].enemies[0].hp exceeds maxHp",
      "encounterHistory[0].enemies[0].role is invalid",
      "encounterHistory[0].enemies[0].effects must be an array of strings",
      "encounterHistory[0].enemies[1].id must be unique",
      "encounterHistory[0].transcript[0].sequence must be an integer >= 0",
      "encounterHistory[0].transcript[0].type is required",
      "encounterHistory[0].transcript[0].category is invalid",
      "encounterHistory[0].transcript[0].damage must be a finite number",
      "encounterHistory[0].transcript[0].sourceMana must be a valid before/after/maximum tuple",
      "encounterHistory[0].transcript[0].targets must identify unique actor slots",
      "encounterHistory[0].transcript[0].treasureOutcome is invalid",
      "encounterHistory[0].transcript[0].hitResults[0].hit must be an integer >= 1",
      "encounterHistory[0].transcript[0].hitResults[0].critical must be a boolean",
      "encounterHistory[0].transcript[0].hitResults[0].damage must be a finite non-negative number",
    ]));
  });

  it("accepts legacy encounter records and validates the optional initial actor contract", () => {
    const legacyEncounter = {
      encounterId: "legacy-history",
      dungeonId: "undercity",
      kind: "rest" as const,
      floor: 1,
      room: 2,
      outcome: "victory" as const,
      roundCount: 0,
      enemy: null,
      transcript: [],
      rewards: { gold: 0, loot: [] },
    };
    const heroActor = ["actor-hero", "Novice_Female_7", 12, 20, 4, 10, 0] as const;
    const currentState = {
      ...initialTownState(42),
      heroes: [makeHero({ id: heroActor[0], name: "Ariane" })],
      encounterHistory: [
        legacyEncounter,
        {
          ...legacyEncounter,
          encounterId: "current-history",
          initialActors: { v: 1 as const, h: [heroActor], e: [] },
        },
      ],
    };

    expect(validateCanonicalGameState(currentState)).toEqual([]);

    const invalidState = structuredClone(currentState) as unknown as Record<string, unknown>;
    const history = invalidState.encounterHistory as Array<Record<string, unknown>>;
    history[1].initialActors = {
      v: 2,
      h: [["actor-hero", "unknown", 0, 20, 11, 10, 0]],
      e: [["wrong", 4, 3]],
    };
    expect(validateCanonicalGameState(invalidState)).toEqual(expect.arrayContaining([
      "encounterHistory[1].initialActors.v must be 1",
      "encounterHistory[1].initialActors.h[0][1] visual key is invalid",
      "encounterHistory[1].initialActors.h[0][4] current mana exceeds maximum",
      "encounterHistory[1].initialActors.h[0][6] knocked-out flag must be 1 when current hp is 0",
      "encounterHistory[1].initialActors.e must be empty outside fights",
      "encounterHistory[1].initialActors.e[0][1] current hp exceeds maximum",
    ]));

    const mismatchedFight = structuredClone(currentState) as unknown as Record<string, unknown>;
    const fightHistory = mismatchedFight.encounterHistory as Array<Record<string, unknown>>;
    fightHistory[1] = {
      ...fightHistory[1],
      kind: "fight",
      enemy: { id: "enemy-0", name: "Rat", hp: 0, maxHp: 10 },
      enemies: [{ id: "enemy-0", name: "Rat", hp: 0, maxHp: 10 }],
      initialActors: { v: 1, h: [heroActor], b: "rat-pack", e: [["a", 10, 10], ["b", 10, 10]] },
    };
    expect(validateCanonicalGameState(mismatchedFight)).toContain(
      "encounterHistory[1].initialActors.e must align with enemies",
    );
  });

  it("validates persisted item, material, blueprint and forge preview shapes", () => {
    const errors = validateCanonicalGameState({
      stateVersion: CURRENT_CANONICAL_STATE_VERSION,
      heroProgressionModelId: "harmonized-level-bands-v2",
      resources: {}, buildings: {}, citizens: {}, districts: {}, heroes: [], encounterHistory: [],
      storedItems: [{ itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "mythic", count: 0, modifiers: [{ stat: "speed", value: Number.NaN }] }],
      forgeMaterials: [{ materialId: "metal_scrap", rarity: "common", count: -1 }],
      itemBlueprints: [{ itemId: "starter_sword", unlocked: "yes" }],
      pendingForge: { previewId: "preview", recipeId: "starter_sword", itemId: "starter_sword", itemType: "trinket", offeredRarity: "forced" },
      totalCitizensCount: 3, activeDungeonFloor: 1, activeDungeonRoom: 1,
      highestFloorReached: 1, citizenGrowthProgress: 0, autoExplore: false,
      currentEncounter: null,
      rngState: { algorithm: "xorshift32", version: 1, seed: 42, state: 42, draws: 0 },
    });
    expect(errors).toEqual(expect.arrayContaining([
      "storedItems[0] contains unsupported fields",
      "storedItems[0].instanceId is required",
      "storedItems[0].rarity is invalid",
      "storedItems[0].modifiers[0].value must be finite",
      "forgeMaterials[0].count must be a positive integer",
      "itemBlueprints[0].unlocked must be a boolean",
      "pendingForge.itemType is invalid",
      "pendingForge.offeredRarity is invalid",
    ]));
  });

  it("rejects duplicate item instances across storage and hero equipment", () => {
    const hero = makeHero({
      equipment: {
        mainHand: { instanceId: "item-duplicate", itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "common" },
        offHand: null,
        armor: null,
        accessory: null,
      },
    });
    const errors = validateCanonicalGameState({
      resources: {}, buildings: {}, citizens: {}, districts: {}, heroes: [hero],
      storedItems: [{ instanceId: "item-duplicate", itemId: "starter_sword", itemLevel: 1, powerModelId: "legacy-fixed-v1", rarity: "common" }],
      forgeMaterials: [], itemBlueprints: [], encounterHistory: [],
      totalCitizensCount: 3, activeDungeonFloor: 1, activeDungeonRoom: 1,
      highestFloorReached: 1, citizenGrowthProgress: 0, autoExplore: false,
      currentEncounter: null,
      rngState: { algorithm: "xorshift32", version: 1, seed: 42, state: 42, draws: 0 },
    });
    expect(errors).toContain("heroes[0].equipment.mainHand.instanceId duplicates storedItems[0]");
  });

  it("validates the versioned canonical RNG state", () => {
    const errors = validateCanonicalGameState({
      resources: { gold: 0, food: 0, wood: 0, stone: 0, ore: 0 }, buildings: {}, citizens: { farmers: 0, woodcutters: 0, quarrymen: 0, miners: 0, unassigned: 3 }, districts: {}, heroes: [],
      storedItems: [], forgeMaterials: [], itemBlueprints: [], encounterHistory: [],
      totalCitizensCount: 3, activeDungeonFloor: 1, activeDungeonRoom: 1,
      highestFloorReached: 1, citizenGrowthProgress: 0, autoExplore: false,
      currentEncounter: null,
      rngState: { algorithm: "other", version: 2, seed: -1, state: 1.5, draws: "0" },
    });
    expect(errors).toEqual(expect.arrayContaining([
      "rngState.algorithm must be xorshift32",
      "rngState.version must be 1",
      "rngState.seed must be a non-zero unsigned 32-bit integer",
      "rngState.state must be a non-zero unsigned 32-bit integer",
      "rngState.draws must be a non-negative safe integer",
    ]));
  });

  it("rejects incomplete or inconsistent canonical heroes", () => {
    const validHero = makeHero();
    const errors = validateCanonicalGameState({
      resources: {}, buildings: {}, citizens: {}, districts: {},
      heroes: [
        { ...validHero, calculatedStats: undefined },
        {
          ...validHero,
          id: "broken-ranges",
          currentHp: 21,
          currentMana: -1,
          cooldowns: { heavy_blow: -1 },
        },
      ],
      storedItems: [], forgeMaterials: [], itemBlueprints: [], encounterHistory: [],
      totalCitizensCount: 3, activeDungeonFloor: 1, activeDungeonRoom: 1,
      highestFloorReached: 1, citizenGrowthProgress: 0, autoExplore: false,
      currentEncounter: null,
      rngState: { algorithm: "xorshift32", version: 1, seed: 42, state: 42, draws: 0 },
    });

    expect(errors).toEqual(expect.arrayContaining([
      "heroes[0].calculatedStats must be an object",
      "heroes[1].currentMana must be a number >= 0",
      "heroes[1].currentHp must not exceed calculatedStats.maxHp",
      "heroes[1].cooldowns.heavy_blow must be an integer >= 0",
    ]));
  });

  it("rejects unknown races, classes and incomplete secondary resistances", () => {
    const validHero = makeHero();
    const errors = validateCanonicalGameState({
      resources: {}, buildings: {}, citizens: {}, districts: {},
      heroes: [
        { ...validHero, race: "Dragon" },
        { ...validHero, id: "bad-class", classType: "Paladin" },
        {
          ...validHero,
          id: "bad-resistances",
          calculatedStats: {
            ...validHero.calculatedStats,
            resistances: {
              ...validHero.calculatedStats.resistances,
              arcane: undefined,
            },
          },
        },
      ],
      storedItems: [], forgeMaterials: [], itemBlueprints: [], encounterHistory: [],
      totalCitizensCount: 3, activeDungeonFloor: 1, activeDungeonRoom: 1,
      highestFloorReached: 1, citizenGrowthProgress: 0, autoExplore: false,
      currentEncounter: null,
      rngState: { algorithm: "xorshift32", version: 1, seed: 42, state: 42, draws: 0 },
    });

    expect(errors).toEqual(expect.arrayContaining([
      "heroes[0].race must be a known canonical race",
      "heroes[1].classType must be Novice or a known Tier 1 class",
      "heroes[2].calculatedStats.resistances.arcane must be a finite number",
    ]));
  });

  it("rejects unknown skills and skills stored under the wrong kind", () => {
    expect(validateAuthoritativeHero(makeHero({
      activeSkills: ["missing_active"],
    }))).toContain("hero.activeSkills contains unknown skill missing_active");
    expect(validateAuthoritativeHero(makeHero({
      activeSkills: ["survival_instinct"],
    }))).toContain("hero.activeSkills contains non-active skill survival_instinct");
    expect(validateAuthoritativeHero(makeHero({
      passiveSkills: ["heavy_blow"],
    }))).toContain("hero.passiveSkills contains non-passive skill heavy_blow");
  });

  it("rejects progression thresholds inconsistent with level and class", () => {
    expect(validateAuthoritativeHero(makeHero({ xpNeeded: 120 }))).toContain(
      "hero.xpNeeded must equal 100 for level 1 Novice",
    );
    expect(validateAuthoritativeHero(makeHero({ xp: 100, xpNeeded: 100 }))).toContain(
      "hero.xp must be lower than xpNeeded after canonical progression",
    );
  });

  it("uses the same inclusive safe-integer draw boundary as the RNG runtime", () => {
    const errors = validateCanonicalGameState({
      stateVersion: CURRENT_CANONICAL_STATE_VERSION,
      recruitRerolls: { available: 5, progressSeconds: 0 },
      heroProgressionModelId: "harmonized-level-bands-v2",
      resources: { gold: 0, food: 0, wood: 0, stone: 0, ore: 0 }, buildings: {}, citizens: { farmers: 0, woodcutters: 0, quarrymen: 0, miners: 0, unassigned: 3 }, districts: {}, heroes: [],
      storedItems: [], forgeMaterials: [], itemBlueprints: [], encounterHistory: [],
      totalCitizensCount: 3, activeDungeonFloor: 1, activeDungeonRoom: 1,
      highestFloorReached: 1, citizenGrowthProgress: 0, autoExplore: false,
      currentEncounter: null, pendingClassTransitions: [],
      dungeonProgress: createUndercityProgress(),
      rngState: {
        algorithm: "xorshift32",
        version: 1,
        seed: 42,
        state: 42,
        draws: Number.MAX_SAFE_INTEGER,
      },
    });
    expect(errors).toEqual([]);
  });

  it("validates canonical vocation choices and pending transitions", () => {
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "hero.choose_vocation", heroId: "hero-1", classType: "Mage" },
    })).toEqual([]);
    expect(validateCanonicalCommandEnvelope({
      ...validEnvelope,
      command: { type: "hero.choose_vocation", heroId: "hero-1", classType: "Novice" },
    })).toContain("command.classType must be a known non-Novice class");

    const errors = validateCanonicalGameState({
      stateVersion: CURRENT_CANONICAL_STATE_VERSION,
      recruitRerolls: { available: 5, progressSeconds: 0 },
      heroProgressionModelId: "harmonized-level-bands-v2",
      resources: { gold: 0, food: 0, wood: 0, stone: 0, ore: 0 }, buildings: {}, citizens: { farmers: 0, woodcutters: 0, quarrymen: 0, miners: 0, unassigned: 3 }, districts: {}, heroes: [],
      storedItems: [], forgeMaterials: [], itemBlueprints: [], encounterHistory: [],
      totalCitizensCount: 3, activeDungeonFloor: 1, activeDungeonRoom: 1,
      highestFloorReached: 1, citizenGrowthProgress: 0, autoExplore: false,
      currentEncounter: null,
      dungeonProgress: createUndercityProgress(),
      pendingClassTransitions: [{
        heroId: "hero-1",
        fromClass: "Novice",
        fromTier: 0,
        toTier: 1,
        originLevel: 10,
        wasActive: true,
        previousStatus: "idle",
        reason: "Prière",
        candidates: [{ classType: "Mage", affinity: 0.9 }],
      }],
      rngState: { algorithm: "xorshift32", version: 1, seed: 42, state: 42, draws: 0 },
    });
    expect(errors).toEqual([]);

    const invalidTier = validateCanonicalGameState({
      resources: {}, buildings: {}, citizens: {}, districts: {}, heroes: [],
      storedItems: [], forgeMaterials: [], itemBlueprints: [], encounterHistory: [],
      totalCitizensCount: 3, activeDungeonFloor: 1, activeDungeonRoom: 1,
      highestFloorReached: 1, citizenGrowthProgress: 0, autoExplore: false,
      currentEncounter: null,
      pendingClassTransitions: [{
        heroId: "hero-2",
        fromClass: "Guerrier",
        fromTier: 0,
        toTier: 1,
        originLevel: 20,
        wasActive: false,
        previousStatus: "resting",
        reason: "future transition",
        candidates: [{ classType: "Mage", affinity: 0.8 }],
      }],
      rngState: { algorithm: "xorshift32", version: 1, seed: 42, state: 42, draws: 0 },
    });
    expect(invalidTier).toContain("pendingClassTransitions[0].fromTier must match fromClass");
  });
});
