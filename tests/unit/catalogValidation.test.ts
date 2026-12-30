import { describe, expect, it } from "vitest";
import {
  BUILDINGS_LIST,
  BUILDING_UNLOCKS,
  createInitialBuildingLevels,
  getBuildingMaxLevel,
  getBuildingUpgradeCost,
} from "../../shared/data/buildings";
import { BOSSES_LIBRARY, MONSTERS_LIBRARY } from "../../shared/data/monsters";
import { CLASS_INFO_LIST, RACE_INFO_LIST } from "../../shared/data/heroes";
import {
  CHEST_LOOT_BANDS,
  ITEM_LIBRARY,
  LEGACY_ITEM_EVOLUTION_TARGETS,
  LEGACY_ITEM_LIBRARY,
  PROGRESSION_ITEM_BASES,
  validateItemCatalog,
  validateUniqueItemIds,
} from "../../shared/domain/items/items";
import { SKILLS_LIBRARY } from "../../shared/data/skills";
import { createModifier, createModifiers, flatModifier, percentModifier } from "../../shared/domain/items/modifierBuilder";
import { BOSS_LOOT_TABLES_REGISTRY } from "../../shared/domain/items/boss-loot-tables";
import { WEAPON_INFO_LIST } from "../../shared/domain/items/weapons";
import { ARMOR_INFO_LIST } from "../../shared/domain/items/armors";
import { ACCESSORY_INFO_LIST } from "../../shared/domain/items/accessories";
import { OFF_HAND_INFO_LIST } from "../../shared/domain/items/offhands";
import { createAccessory, createArmor, createOffhand, createWeapon } from "../../shared/domain/items/itemBuilders";
import { RAT_KING_SIGNATURE_IDS } from "../../shared/domain/items/items_rat_king";
import { buffEffect, damageEffect, debuffEffect, healEffect, lootModifierEffect, statModifierEffect } from "../../shared/data/skill-builders";
import { isHeroCombatModifierApplicable, isMonsterCombatModifierApplicable } from "../../shared/domain/combat-effects";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const unique = (values: string[]) => new Set(values).size === values.length;

describe("catalogue invariants", () => {
  it("refuses a category as the name of an item", () => {
    const lute = ITEM_LIBRARY.find((item) => item.id === "progression_lute")!;
    expect(lute.name).toBe("Luth évolutif");
    for (const name of ["Instrument", "Instrument évolutif", "Instruments évolutifs", "Armes", "Équipement"]) {
      expect(validateItemCatalog([{ ...lute, name }])).toEqual(["progression_lute:CATEGORY_USED_AS_NAME"]);
    }
    for (const name of ["Luth", "Harpe résonante", "Armure de cuir évolutive"]) expect(validateItemCatalog([{ ...lute, name }])).toEqual([]);
  });

  it("keeps every item in the frozen SQL v3 backfill snapshot resolvable", () => {
    const migration = readFileSync(
      resolve("supabase/migrations/20260904010000_item_level_progression_v3.sql"),
      "utf8",
    );
    const synchronizedRegion = migration.match(
      /-- ITEM_CATALOG_SYNC_START([\s\S]*?)-- ITEM_CATALOG_SYNC_END/,
    )?.[1];
    expect(synchronizedRegion, "missing SQL catalog synchronization markers").toBeTruthy();

    const sqlLiterals = [...(synchronizedRegion ?? "").matchAll(/'([^']+)'/g)]
      .map((match) => match[1])
      .filter((value) => ![
        "itemLevel", "powerModelId", "legacy-fixed-v1", "level-bands-v1",
      ].includes(value));
    const catalogIds = new Set(ITEM_LIBRARY.map((item) => item.id));

    expect(sqlLiterals).toHaveLength(179);
    expect(new Set(sqlLiterals).size).toBe(sqlLiterals.length);
    expect(sqlLiterals.every((itemId) => catalogIds.has(itemId))).toBe(true);
  });

  it("keeps the SQL v4 legacy-plan mapping identical to the shared catalog", () => {
    for (const migrationPath of [
      "supabase/migrations/20260904020000_forge_progression_v4.sql",
      "supabase/migrations/20260904030000_legacy_blueprint_evolution_catalog.sql",
    ]) {
      const migration = readFileSync(resolve(migrationPath), "utf8");
      const synchronizedRegion = migration.match(
        /-- LEGACY_BLUEPRINT_EVOLUTION_SYNC_START([\s\S]*?)-- LEGACY_BLUEPRINT_EVOLUTION_SYNC_END/,
      )?.[1];
      expect(synchronizedRegion, `missing SQL legacy blueprint synchronization markers in ${migrationPath}`).toBeTruthy();
      const sqlMapping = Object.fromEntries(
        [...(synchronizedRegion ?? "").matchAll(/\('([^']+)', '([^']+)'\)/g)]
          .map((match) => [match[1], match[2]]),
      );
      expect(sqlMapping).toEqual(LEGACY_ITEM_EVOLUTION_TARGETS);
    }
  });

  it("keeps buildings unique, bounded and referenced consistently", () => {
    const ids = BUILDINGS_LIST.map((building) => building.id);
    expect(unique(ids)).toBe(true);
    expect(ids.every((id) => getBuildingMaxLevel(id) >= 1)).toBe(true);
    expect(Object.keys(BUILDING_UNLOCKS).every((id) => ids.includes(id))).toBe(true);

    for (const building of BUILDINGS_LIST) {
      const cost = getBuildingUpgradeCost(building.id, 0);
      expect(Object.values(cost).every((value) => Number.isFinite(value) && value >= 0)).toBe(true);
    }

    expect(Object.keys(createInitialBuildingLevels()).sort()).toEqual([...ids].sort());
    expect(BUILDINGS_LIST.find((building) => building.id === "guilde")?.bonusPerLevel).toBe(1);
  });

  it("keeps item, race, class, skill and monster registries unique and valid", () => {
    expect(validateUniqueItemIds(ITEM_LIBRARY)).toEqual([]);
    expect(validateItemCatalog()).toEqual([]);
    expect(LEGACY_ITEM_LIBRARY).toHaveLength(131);
    expect(PROGRESSION_ITEM_BASES).toHaveLength(48);
    expect(ITEM_LIBRARY).toHaveLength(182);
    expect(Object.keys(LEGACY_ITEM_EVOLUTION_TARGETS)).toHaveLength(LEGACY_ITEM_LIBRARY.length);
    expect(Object.values(LEGACY_ITEM_EVOLUTION_TARGETS).every((itemId) => (
      PROGRESSION_ITEM_BASES.some((item) => item.id === itemId)
    ))).toBe(true);
    expect(ITEM_LIBRARY.filter((item) => !RAT_KING_SIGNATURE_IDS.includes(item.id as typeof RAT_KING_SIGNATURE_IDS[number])).every((item) => item.provenances.includes("chest") && item.provenances.includes("boss"))).toBe(true);
    expect(RAT_KING_SIGNATURE_IDS.every((itemId) => ITEM_LIBRARY.find((item) => item.id === itemId)?.provenances.includes("forge"))).toBe(true);
    for (const band of CHEST_LOOT_BANDS) {
      expect(Object.values(band.weights).reduce((sum, weight) => sum + weight, 0)).toBe(100);
    }
    expect(unique(RACE_INFO_LIST.map((race) => race.id))).toBe(true);
    expect(unique(CLASS_INFO_LIST.map((entry) => entry.type))).toBe(true);
    expect(unique(SKILLS_LIBRARY.map((skill) => skill.id))).toBe(true);
    const skillsById = new Map(SKILLS_LIBRARY.map((skill) => [skill.id, skill]));
    for (const classInfo of CLASS_INFO_LIST) {
      expect(classInfo.activeSkills.every((id) => skillsById.get(id)?.type === "active")).toBe(true);
      expect(classInfo.passiveSkills.every((id) => skillsById.get(id)?.type === "passive")).toBe(true);
      if (classInfo.tier === 1) {
        expect(classInfo.mainStats.length).toBeGreaterThan(0);
        expect(classInfo.jobChangeBuildingId).toBeTruthy();
        expect(BUILDINGS_LIST.some((building) => building.id === classInfo.jobChangeBuildingId)).toBe(true);
      }
    }
    const mage = CLASS_INFO_LIST.find((entry) => entry.type === "Mage");
    expect(mage?.activeSkills).toHaveLength(6);
    expect(mage?.activeSkills.every((id) => {
      const skill = skillsById.get(id);
      return skill?.effect.type === "damage" && skill.effect.damageType !== "physical";
    })).toBe(true);
    const acolyte = CLASS_INFO_LIST.find((entry) => entry.type === "Acolyte");
    expect(acolyte?.activeSkills).not.toContain("minor_heal");
    expect(skillsById.get("minor_heal")?.type).toBe("active");
    expect(Object.fromEntries(
      CLASS_INFO_LIST.filter((entry) => entry.tier === 1)
        .map((entry) => [entry.type, entry.jobChangeBuildingId]),
    )).toEqual({
      Guerrier: "caserne",
      Voleur: "lair",
      Archer: "poste_chasse",
      Mage: "academie",
      Acolyte: "temple",
      "Aède": "academie",
      Druide: "cercle",
      Artificier: "forge",
      Pugiliste: "caserne",
    });
    for (const monster of [...MONSTERS_LIBRARY, ...BOSSES_LIBRARY]) {
      expect(monster.name).toBeTruthy();
      expect(monster.atk).toBeGreaterThanOrEqual(0);
      expect(monster.def).toBeGreaterThanOrEqual(0);
      expect(monster.magicDef).toBeGreaterThanOrEqual(0);
      expect(monster.xpYield).toBeGreaterThanOrEqual(0);
      expect(monster.goldYield).toBeGreaterThanOrEqual(0);
    }
  });

  it("makes each named boss hit harder and last longer than the one before (CDI-175)", () => {
    for (let index = 1; index < BOSSES_LIBRARY.length; index += 1) {
      expect(BOSSES_LIBRARY[index].atk).toBeGreaterThan(BOSSES_LIBRARY[index - 1].atk);
      expect(BOSSES_LIBRARY[index].maxHp).toBeGreaterThan(BOSSES_LIBRARY[index - 1].maxHp);
    }
  });

  it("keeps every skill effect connected to an authoritative consumer", () => {
    const calculatedStats = new Set([
      "maxHp", "maxMana", "physicalDamage", "magicDamage", "criticalChance",
      "dodgeChance", "speed", "physicalDefense", "magicDefense",
    ]);

    for (const skill of SKILLS_LIBRARY) {
      const effect = skill.effect;
      if (skill.type === "active") {
        expect(skill.target, skill.id).toBeTruthy();
        expect(skill.manaCost, skill.id).toBeGreaterThanOrEqual(0);
        expect(skill.cooldownRounds, skill.id).toBeGreaterThanOrEqual(0);
      }
      if (effect.type === "damage") {
        expect(calculatedStats.has(effect.scalingStat), skill.id).toBe(true);
        expect(effect.hitCount, skill.id).toBeGreaterThan(0);
      } else if (effect.type === "heal") {
        expect(calculatedStats.has(effect.scalingStat), skill.id).toBe(true);
        expect(["single_ally", "all_allies"], skill.id).toContain(skill.target);
      } else if (effect.type === "buff") {
        expect(effect.modifiers.every(isHeroCombatModifierApplicable), skill.id).toBe(true);
      } else if (effect.type === "debuff") {
        expect(effect.modifiers.every(isMonsterCombatModifierApplicable), skill.id).toBe(true);
      } else if (effect.type === "stat_modifier") {
        expect(effect.modifiers.every((modifier) => (
          calculatedStats.has(modifier.stat) || modifier.stat === "healingPower"
        )), skill.id).toBe(true);
      } else if (effect.type === "loot_modifier") {
        expect(effect.modifiers.every((modifier) => modifier.stat === "goldGain"), skill.id).toBe(true);
      }
    }
  });

  it("creates modifiers with stable defaults and explicit types", () => {
    expect(createModifier("physicalDamage", 2)).toEqual({ stat: "physicalDamage", type: "flat", value: 2 });
    expect(createModifiers([{ stat: "criticalChance", value: 5, type: "percent" }])).toEqual([{ stat: "criticalChance", type: "percent", value: 5 }]);
    expect(flatModifier("goldFind", 3).type).toBe("flat");
    expect(percentModifier("goldFind", 10).type).toBe("percent");
  });

  it("validates equipment registries and boss loot ranges", () => {
    for (const registry of [WEAPON_INFO_LIST, ARMOR_INFO_LIST, ACCESSORY_INFO_LIST, OFF_HAND_INFO_LIST]) {
      expect(unique(registry.map((entry) => entry.id))).toBe(true);
      expect(registry.every((entry) => entry.name && entry.description)).toBe(true);
    }

    for (const [key, table] of Object.entries(BOSS_LOOT_TABLES_REGISTRY)) {
      expect(table.bossName).toBe(key);
      expect(table.goldRange?.[1]).toBeGreaterThanOrEqual(table.goldRange?.[0] ?? 0);
      for (const reward of table.materials) {
        expect(reward.chance).toBeGreaterThanOrEqual(0);
        expect(reward.chance).toBeLessThanOrEqual(1);
        expect(reward.minCount).toBeGreaterThan(0);
        expect(reward.maxCount).toBeGreaterThanOrEqual(reward.minCount);
      }
      for (const reward of [...table.items, ...table.blueprints]) {
        expect(reward.chance).toBeGreaterThanOrEqual(0);
        expect(reward.chance).toBeLessThanOrEqual(1);
        expect(reward.levelMax).toBeGreaterThanOrEqual(reward.levelMin ?? 0);
      }
    }
  });

  it("keeps item and skill builders structurally valid", () => {
    const weapon = createWeapon("test_weapon", "Test", "sword", "common", 1, "Test", 1, 2, 1, []);
    const offhand = createOffhand("test_offhand", "Test", "shield", "common", 1, "Test", []);
    const armor = createArmor("test_armor", "Test", "cloth_armor", "common", 1, "Test", []);
    const accessory = createAccessory("test_accessory", "Test", "ring", "common", 1, "Test", []);
    expect([weapon, offhand, armor, accessory].map((item) => item.itemType)).toEqual(["weapon", "offhand", "armor", "accessory"]);
    expect(damageEffect("physical", "str", 2).type).toBe("damage");
    expect(buffEffect(2, []).type).toBe("buff");
    expect(debuffEffect(2, []).type).toBe("debuff");
    expect(healEffect("wiz", 2).type).toBe("heal");
    expect(statModifierEffect([]).type).toBe("stat_modifier");
    expect(lootModifierEffect([]).type).toBe("loot_modifier");
  });
});
