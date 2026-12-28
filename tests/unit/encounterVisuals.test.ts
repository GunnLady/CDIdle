import { readFileSync } from "node:fs";
import { CDI156_ARTIFICER_COMBAT_IDLE_VARIANT_COUNT, getCdi156ArtificerCombatIdlePivotX } from "../../src/assets/artificerCdi156CombatPoses";
import { CDI155_DRUID_COMBAT_IDLE_VARIANT_COUNT, getCdi155DruidCombatIdlePivotX, getCdi155DruidCombatIdleScale } from "../../src/assets/druidCdi155CombatPoses";
import { CDI154_AEDE_COMBAT_IDLE_VARIANT_COUNT, getCdi154AedeCombatIdlePivotX, getCdi154AedeCombatIdleScale } from "../../src/assets/aedeCdi154CombatPoses";
import { describe, expect, it, vi } from "vitest";
import { CANONICAL_HERO_CLASSES } from "../../shared/domain/hero-classes";
import {
  HERO_PORTRAIT_VARIANT_COUNT,
  NOVICE_PORTRAIT_VARIANT_COUNT,
} from "../../shared/domain/hero-portrait-identity";
import { UNDERCITY_ZONES } from "../../shared/domain/undercity";
import {
  clearEncounterVisualAssetSession,
  ENCOUNTER_VISUAL_CACHE_LIMIT,
  ENCOUNTER_VISUAL_KEYS,
  getEncounterHeroVisualKeys,
  getEncounterVisualAssetCacheStats,
  getStaticEncounterVisualManifest,
  loadEncounterVisualAsset,
  resolveEncounterVisualDescriptor,
} from "../../src/assets/encounterVisuals";
import { createBoundedAsyncAssetCache } from "../../src/assets/visualAssetCache";
import { clearVisualAssetSession, registerVisualAssetSessionCleaner } from "../../src/assets/visualAssetSession";
import {
  CDI149_WARRIOR_COMBAT_IDLE_VARIANT_COUNT,
  getCdi149WarriorCombatIdlePivotX,
} from "../../src/assets/warriorCdi149CombatPoses";
import { CDI150_ROGUE_COMBAT_IDLE_VARIANT_COUNT } from "../../src/assets/rogueCdi150CombatPoses";
import { CDI151_ARCHER_COMBAT_IDLE_VARIANT_COUNT } from "../../src/assets/archerCdi151CombatPoses";
import { CDI152_MAGE_COMBAT_IDLE_VARIANT_COUNT } from "../../src/assets/mageCdi152CombatPoses";
import {
  CDI153_ACOLYTE_COMBAT_IDLE_VARIANT_COUNT,
  getCdi153AcolyteCombatIdleScale,
} from "../../src/assets/acolyteCdi153CombatPoses";
import {
  getUndercityEnemyVisualKey,
  UNDERCITY_ZONE_VISUAL_PACKS,
} from "../../src/assets/undercityVisualManifest";

describe("encounter visual catalog", () => {
  it("resolves all 400 canonical hero identities without changing their variant", () => {
    const keys = getEncounterHeroVisualKeys();
    expect(keys).toHaveLength(CANONICAL_HERO_CLASSES.length * 2 * HERO_PORTRAIT_VARIANT_COUNT);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      const descriptor = resolveEncounterVisualDescriptor(key);
      expect(descriptor).toMatchObject({ key, kind: "hero", fallback: false, anchor: { x: 0.5, y: 0.93 } });
      expect(descriptor.load).toBeTypeOf("function");
    }
    expect(resolveEncounterVisualDescriptor("Mage_Female_7").key).toBe("Mage_Female_7");
  });

  it("loads all twenty CDI-148 Novice combat-idle identities", async () => {
    const noviceIdentities = (["Male", "Female"] as const).flatMap((gender) => (
      Array.from({ length: NOVICE_PORTRAIT_VARIANT_COUNT }, (_, variant) => ({ gender, variant }))
    ));
    const noviceAssets = await Promise.all(noviceIdentities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`Novice_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of noviceAssets.entries()) {
      const { gender, variant } = noviceIdentities[index];
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: { provenance: "CDI-148 validated Novice combat-idle alpha sprites" },
      });
      expect(asset.url).toContain(
        `novice-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v1`,
      );
    }

    const wrappedNovice = await loadEncounterVisualAsset("Novice_Male_10@combat_idle");
    expect(wrappedNovice.url).toContain("novice-male-01-combat-idle-v1");
  });

  it("loads all twenty CDI-149 Warrior combat-idle identities without weapon-based downscaling", async () => {
    const warriorIdentities = (["Male", "Female"] as const).flatMap((gender) => (
      Array.from({ length: CDI149_WARRIOR_COMBAT_IDLE_VARIANT_COUNT }, (_, variant) => ({ gender, variant }))
    ));
    const warriorAssets = await Promise.all(warriorIdentities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`Guerrier_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of warriorAssets.entries()) {
      const { gender, variant } = warriorIdentities[index];
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: {
          provenance: "CDI-149 validated Warrior combat-idle alpha sprites",
          anchor: { x: 0.5, y: 900 / 920 },
          pivotX: getCdi149WarriorCombatIdlePivotX(gender, variant),
          scale: 920 / 692,
          fit: "height",
        },
      });
      expect(asset.url).toContain(
        `warrior-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v1`,
      );
    }

    const wrappedWarrior = await loadEncounterVisualAsset("Guerrier_Female_19@combat_idle");
    expect(wrappedWarrior.url).toContain("warrior-female-10-combat-idle-v1");
    expect(wrappedWarrior.descriptor.pivotX).toBe(314.5 / 776);

  });

  it("loads all twenty CDI-150 Rogue combat-idle identities with their neutral variant", async () => {
    const identities = (["Male", "Female"] as const).flatMap((gender) => (
      Array.from({ length: CDI150_ROGUE_COMBAT_IDLE_VARIANT_COUNT }, (_, variant) => ({ gender, variant }))
    ));
    const assets = await Promise.all(identities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`Voleur_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of assets.entries()) {
      const { gender, variant } = identities[index];
      const rogueScale = gender === "Female"
        ? ({ 1: 1.05, 3: 0.90, 5: 1.04, 6: 1.03, 9: 1.05 } as Record<number, number>)[variant] ?? 1
        : ({ 2: 1.03, 3: 1.03, 8: 1.05, 9: 1.05 } as Record<number, number>)[variant] ?? 1;
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: {
          provenance: "CDI-150 validated Rogue combat-idle alpha sprites",
          anchor: { x: 0.5, y: 900 / 920 },
          pivotX: 0.5,
          scale: 920 / 692 * rogueScale,
          fit: "height",
        },
      });
      expect(asset.url).toContain(
        `rogue-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v1`,
      );
      expect(resolveEncounterVisualDescriptor(`Voleur_${gender}_${variant}`)).toMatchObject({
        provenance: "CDI-138 validated Rogue alpha sprites",
        anchor: { x: 0.5, y: 0.93 },
        scale: 1,
      });
    }
    const wrapped = await loadEncounterVisualAsset("Voleur_Female_19@combat_idle");
    expect(wrapped.url).toContain("rogue-female-10-combat-idle-v1");
  });

  it("loads all twenty CDI-151 Archer combat-idle identities with their neutral variant", async () => {
    const expectedScaleAdjustments: Record<string, number> = {
      Male_0: 1.05,
      Female_1: 1.03,
      Male_1: 1.03,
      Female_3: 1.05,
      Male_3: 1.05,
      Female_4: 1.08,
      Female_5: 1.05,
      Male_5: 1.08,
      Female_6: 1.03,
      Male_6: 1.05,
      Female_7: 1.08,
      Female_8: 1.07,
      Female_9: 1.15,
    };
    const identities = (["Male", "Female"] as const).flatMap((gender) => (
      Array.from({ length: CDI151_ARCHER_COMBAT_IDLE_VARIANT_COUNT }, (_, variant) => ({ gender, variant }))
    ));
    const assets = await Promise.all(identities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`Archer_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of assets.entries()) {
      const { gender, variant } = identities[index];
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: {
          provenance: "CDI-151 validated Archer combat-idle alpha sprites",
          anchor: { x: 0.5, y: 900 / 920 },
          pivotX: 0.5,
          scale: 920 / 692 * (expectedScaleAdjustments[`${gender}_${variant}`] ?? 1),
          fit: "height",
        },
      });
      expect(asset.url).toContain(
        `archer-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v1`,
      );
      expect(resolveEncounterVisualDescriptor(`Archer_${gender}_${variant}`)).toMatchObject({
        provenance: "CDI-139 validated Archer alpha sprites",
        anchor: { x: 0.5, y: 0.93 },
        scale: 1,
      });
    }
    const wrapped = await loadEncounterVisualAsset("Archer_Female_19@combat_idle");
    expect(wrapped.url).toContain("archer-female-10-combat-idle-v1");
  });

  it("loads all twenty CDI-152 Mage combat-idle identities with their neutral variant", async () => {
    const expectedScaleAdjustments: Record<string, number> = {
      Female_0: 0.65,
      Male_0: 0.65,
      Female_1: 0.72,
      Male_1: 0.8,
      Female_2: 0.68,
      Male_2: 0.68,
      Female_3: 0.7,
      Male_3: 0.9,
      Female_4: 0.7,
      Male_4: 0.75,
      Female_5: 0.7,
      Male_5: 0.83,
      Female_6: 0.75,
      Male_6: 0.75,
      Female_7: 0.75,
      Male_7: 0.75,
      Female_8: 0.7,
      Male_8: 0.75,
      Female_9: 0.7,
      Male_9: 0.75,
    };
    const identities = (["Male", "Female"] as const).flatMap((gender) => (
      Array.from({ length: CDI152_MAGE_COMBAT_IDLE_VARIANT_COUNT }, (_, variant) => ({ gender, variant }))
    ));
    const assets = await Promise.all(identities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`Mage_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of assets.entries()) {
      const { gender, variant } = identities[index];
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: {
          provenance: "CDI-152 validated Mage combat-idle alpha sprites",
          anchor: { x: 0.5, y: 900 / 920 },
          pivotX: 0.5,
          scale: 920 / 692 * (expectedScaleAdjustments[`${gender}_${variant}`] ?? 1),
          fit: "height",
        },
      });
      expect(asset.url).toContain(
        `mage-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v1`,
      );
      expect(resolveEncounterVisualDescriptor(`Mage_${gender}_${variant}`)).toMatchObject({
        provenance: "CDI-140 validated Mage alpha sprites",
        anchor: { x: 0.5, y: 0.93 },
        scale: 1,
      });
    }
    const wrapped = await loadEncounterVisualAsset("Mage_Female_19@combat_idle");
    expect(wrapped.url).toContain("mage-female-10-combat-idle-v1");
  });

  it("loads all twenty CDI-153 Acolyte combat-idle identities and keeps neutral portraits separate", async () => {
    const identities = (["Male", "Female"] as const).flatMap((gender) => (
      Array.from({ length: CDI153_ACOLYTE_COMBAT_IDLE_VARIANT_COUNT }, (_, variant) => ({ gender, variant }))
    ));
    const assets = await Promise.all(identities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`Acolyte_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of assets.entries()) {
      const { gender, variant } = identities[index];
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: {
          provenance: "CDI-153 validated Acolyte combat-idle alpha sprites",
          anchor: { x: 0.5, y: 900 / 920 },
          pivotX: 0.5,
          scale: 920 / 692 * getCdi153AcolyteCombatIdleScale(gender, variant),
          fit: "height",
        },
      });
      expect(asset.url).toContain(
        `acolyte-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v1`,
      );
      expect(resolveEncounterVisualDescriptor(`Acolyte_${gender}_${variant}`)).toMatchObject({
        provenance: "CDI-141 validated Acolyte alpha sprites",
        anchor: { x: 0.5, y: 0.93 },
        scale: 1,
      });
    }
    const wrapped = await loadEncounterVisualAsset("Acolyte_Female_19@combat_idle");
    expect(wrapped.url).toContain("acolyte-female-10-combat-idle-v1");
  });

  it("loads all twenty CDI-154 Aede combat-idle identities and keeps neutral portraits separate", async () => {
    const identities = (["Male", "Female"] as const).flatMap((gender) => (
      Array.from({ length: CDI154_AEDE_COMBAT_IDLE_VARIANT_COUNT }, (_, variant) => ({ gender, variant }))
    ));
    const assets = await Promise.all(identities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`A\u00e8de_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of assets.entries()) {
      const { gender, variant } = identities[index];
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: {
          provenance: "CDI-154 validated Aede combat-idle alpha sprites",
          anchor: { x: 0.5, y: 900 / 920 },
          pivotX: getCdi154AedeCombatIdlePivotX(gender, variant),
          scale: 920 / 692 * getCdi154AedeCombatIdleScale(gender, variant),
          fit: "height",
        },
      });
      expect(asset.url).toContain(
        `aede-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v1`,
      );
      const neutral = await loadEncounterVisualAsset(`A\u00e8de_${gender}_${variant}`);
      expect(neutral.url).toContain(`aede-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-v1.webp`);
      expect(resolveEncounterVisualDescriptor(`A\u00e8de_${gender}_${variant}`)).toMatchObject({
        provenance: "CDI-142 validated Aede alpha sprites",
        anchor: { x: 0.5, y: 0.93 },
        scale: 1,
      });
    }
    const wrapped = await loadEncounterVisualAsset("A\u00e8de_Female_19@combat_idle");
    expect(wrapped.url).toContain("aede-female-10-combat-idle-v1");
  });

  it("loads all twenty CDI-155 Druid combat-idle identities and keeps neutral portraits separate", async () => {
    const identities = (["Male", "Female"] as const).flatMap((gender) => (
      Array.from({ length: CDI155_DRUID_COMBAT_IDLE_VARIANT_COUNT }, (_, variant) => ({ gender, variant }))
    ));
    const assets = await Promise.all(identities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`Druide_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of assets.entries()) {
      const { gender, variant } = identities[index];
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: {
          provenance: "CDI-155 validated Druid combat-idle alpha sprites",
          anchor: { x: 0.5, y: 900 / 920 },
          pivotX: getCdi155DruidCombatIdlePivotX(gender, variant),
          scale: 920 / 692 * getCdi155DruidCombatIdleScale(gender, variant),
          fit: "height",
        },
      });
      expect(asset.url).toContain(
        `druid-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v${gender === "Male" && variant === 2 ? 2 : 1}`,
      );
      const neutral = await loadEncounterVisualAsset(`Druide_${gender}_${variant}`);
      expect(neutral.url).toContain(`druid-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-v1.webp`);
      expect(resolveEncounterVisualDescriptor(`Druide_${gender}_${variant}`)).toMatchObject({
        provenance: "CDI-143 validated Druid alpha sprites",
        anchor: { x: 0.5, y: 0.93 },
        scale: 1,
      });
    }
    const wrapped = await loadEncounterVisualAsset("Druide_Female_19@combat_idle");
    expect(wrapped.url).toContain("druid-female-10-combat-idle-v1");
  });

  it("loads all twenty CDI-156 Artificer combat-idle identities and keeps neutral portraits separate", async () => {
    const calibration = JSON.parse(readFileSync(
      "assets/design/hero-sprites/cdi-156/face-calibration.json", "utf8",
    )) as { entries: { gender: "male" | "female"; variant: number; scale: number }[] };
    expect(CDI156_ARTIFICER_COMBAT_IDLE_VARIANT_COUNT).toBe(10);
    expect(calibration.entries).toHaveLength(20);
    const identities = calibration.entries.map((entry) => ({
      gender: entry.gender === "female" ? "Female" as const : "Male" as const,
      variant: entry.variant,
      approvedScale: entry.scale,
    }));
    const assets = await Promise.all(identities.map(({ gender, variant }) => (
      loadEncounterVisualAsset(`Artificier_${gender}_${variant}@combat_idle`)
    )));
    for (const [index, asset] of assets.entries()) {
      const { gender, variant, approvedScale } = identities[index];
      expect(asset).toMatchObject({
        status: "ready",
        descriptor: {
          provenance: "CDI-156 validated Artificer combat-idle alpha sprites",
          anchor: { x: 0.5, y: 900 / 920 },
          pivotX: getCdi156ArtificerCombatIdlePivotX(gender, variant),
          scale: 920 / 692 * approvedScale,
          fit: "height",
        },
      });
      expect(asset.url).toContain(
        `artificer-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-combat-idle-v1`,
      );
      const neutral = await loadEncounterVisualAsset(`Artificier_${gender}_${variant}`);
      expect(neutral.url).toContain(`artificer-${gender.toLowerCase()}-${String(variant + 1).padStart(2, "0")}-v1.webp`);
      expect(resolveEncounterVisualDescriptor(`Artificier_${gender}_${variant}`)).toMatchObject({
        provenance: "CDI-144 validated Artificer alpha sprites",
        anchor: { x: 0.5, y: 0.93 },
        scale: 1,
      });
    }
    const wrapped = await loadEncounterVisualAsset("Artificier_Female_19@combat_idle");
    expect(wrapped.url).toContain("artificer-female-10-combat-idle-v1");
  });

  it("loads only the twenty approved CDI-157 guards, preserving their exact neutral identity", async () => {
    const manifest = JSON.parse(readFileSync("assets/design/hero-sprites/cdi-157/manifest.json", "utf8")) as {
      entries: { key: string; runtime: string; neutral: string; calibration: { scale: number; pivotX: number } }[];
    };
    expect(manifest.entries).toHaveLength(20);
    const urls = new Set<string>();
    for (const entry of manifest.entries) {
      const asset = await loadEncounterVisualAsset(entry.key);
      expect(asset).toMatchObject({ status: "ready", descriptor: {
        provenance: "CDI-157 validated Pugilist combat-idle alpha sprites",
        anchor: { x: 0.5, y: 900 / 920 }, fit: "height",
        scale: 920 / 692 * entry.calibration.scale, pivotX: entry.calibration.pivotX,
      } });
      expect(asset.url).toContain(entry.runtime);
      urls.add(asset.url!);
      const neutral = await loadEncounterVisualAsset(entry.key.replace("@combat_idle", ""));
      // The manifest pins the PNG master; the client serves its runtime WebP.
      expect(neutral.url).toContain(entry.neutral
        .replace("/normalized-alpha-v1/", "/runtime-webp-v1/")
        .replace(/\.png$/, ".webp"));
      expect(neutral.descriptor).toMatchObject({ scale: 1, anchor: { x: 0.5, y: 0.93 } });
    }
    expect(urls.size).toBe(20);
    const wrapped = await loadEncounterVisualAsset("Pugiliste_Male_10@combat_idle");
    expect(wrapped.url).toContain("pugilist-male-01-combat-idle-v2.webp");
    const last = await loadEncounterVisualAsset("Pugiliste_Female_19@combat_idle");
    expect(last.url).toContain("pugilist-female-10-combat-idle-v1.webp");
  });

  it("loads CDI-137 Warrior neutral sprites through stable legacy identity keys", async () => {
    const first = await loadEncounterVisualAsset("Guerrier_Male_0");
    const wrapped = await loadEncounterVisualAsset("Guerrier_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-137 validated Warrior alpha sprites" },
    });
    expect(first.url).toContain("warrior-male-01-v1");
    expect(wrapped.url).toContain("warrior-female-10-v1");
  });

  it("loads CDI-138 Rogue neutral sprites through stable legacy identity keys", async () => {
    const first = await loadEncounterVisualAsset("Voleur_Male_0");
    const wrapped = await loadEncounterVisualAsset("Voleur_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-138 validated Rogue alpha sprites" },
    });
    expect(first.url).toContain("rogue-male-01-v1");
    expect(wrapped.url).toContain("rogue-female-10-v1");
  });

  it("loads CDI-139 Archer neutral sprites through stable legacy identity keys", async () => {
    const first = await loadEncounterVisualAsset("Archer_Male_0");
    const wrapped = await loadEncounterVisualAsset("Archer_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-139 validated Archer alpha sprites" },
    });
    expect(first.url).toContain("archer-male-01-v1");
    expect(wrapped.url).toContain("archer-female-10-v1");
  });

  it("loads CDI-140 Mage neutral sprites through stable legacy identity keys", async () => {
    const first = await loadEncounterVisualAsset("Mage_Male_0");
    const wrapped = await loadEncounterVisualAsset("Mage_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-140 validated Mage alpha sprites" },
    });
    expect(first.url).toContain("mage-male-01-v1");
    expect(wrapped.url).toContain("mage-female-10-v1");
  });

  it("loads CDI-141 Acolyte neutral sprites through stable legacy identity keys", async () => {
    const first = await loadEncounterVisualAsset("Acolyte_Male_0");
    const wrapped = await loadEncounterVisualAsset("Acolyte_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-141 validated Acolyte alpha sprites" },
    });
    expect(first.url).toContain("acolyte-male-01-v1");
    expect(wrapped.url).toContain("acolyte-female-10-v1");
  });

  it("loads CDI-142 Aede neutral sprites through stable legacy identity keys", async () => {
    const first = await loadEncounterVisualAsset("A\u00e8de_Male_0");
    const wrapped = await loadEncounterVisualAsset("A\u00e8de_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-142 validated Aede alpha sprites" },
    });
    expect(first.url).toContain("aede-male-01-v1");
    expect(wrapped.url).toContain("aede-female-10-v1");
  });

  it("loads CDI-143 Druid neutral sprites through stable legacy identity keys", async () => {
    const first = await loadEncounterVisualAsset("Druide_Male_0");
    const wrapped = await loadEncounterVisualAsset("Druide_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-143 validated Druid alpha sprites" },
    });
    expect(first.url).toContain("druid-male-01-v1");
    expect(wrapped.url).toContain("druid-female-10-v1");
  });

  it("loads CDI-144 Artificer neutral sprites through stable legacy identity keys", async () => {
    const first = await loadEncounterVisualAsset("Artificier_Male_0");
    const wrapped = await loadEncounterVisualAsset("Artificier_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-144 validated Artificer alpha sprites" },
    });
    expect(first.url).toContain("artificer-male-01-v1");
    expect(wrapped.url).toContain("artificer-female-10-v1");
  });

  it("loads CDI-145 Pugilist neutral sprites through stable legacy identity keys", async () => {
    for (const gender of ["Male", "Female"] as const) {
      for (let variant = 0; variant < 20; variant += 1) {
        const asset = await loadEncounterVisualAsset(`Pugiliste_${gender}_${variant}`);
        expect(asset.status).toBe("ready");
        expect(asset.url).toContain(`pugilist-${gender.toLowerCase()}-${String(variant % 10 + 1).padStart(2, "0")}-v1.webp`);
      }
    }
    const first = await loadEncounterVisualAsset("Pugiliste_Male_0");
    const wrapped = await loadEncounterVisualAsset("Pugiliste_Female_19");

    expect(first).toMatchObject({
      status: "ready",
      descriptor: { provenance: "CDI-145 validated Pugilist alpha sprites" },
    });
    expect(first.url).toContain("pugilist-male-01-v1");
    expect(wrapped.url).toContain("pugilist-female-10-v1");
  });

  it("aligns available UnderCity packs with immutable blueprint member keys", () => {
    for (const pack of UNDERCITY_ZONE_VISUAL_PACKS) {
      const zone = UNDERCITY_ZONES.find((candidate) => candidate.id === pack.zoneId);
      expect(zone).toBeDefined();
      if (!zone) throw new Error(`Canonical ${pack.zoneId} zone missing`);
      const blueprints = [...zone.encounters, zone.elite, zone.boss];
      const canonicalKeys = blueprints.flatMap((blueprint) => (
        blueprint.members.map((member) => getUndercityEnemyVisualKey(blueprint.id, member.key))
      ));
      const manifestKeys = pack.enemies.map((visual) => (
        getUndercityEnemyVisualKey(visual.blueprintId, visual.memberKey)
      ));
      expect(manifestKeys).toEqual(canonicalKeys);
      expect(new Set(manifestKeys).size).toBe(canonicalKeys.length);
    }
    expect(Object.entries(ENCOUNTER_VISUAL_KEYS.sewers.ratPack)).toEqual([
      ["a", "undercity:rat-pack:a"],
      ["b", "undercity:rat-pack:b"],
      ["c", "undercity:rat-pack:c"],
    ]);
    for (const pack of UNDERCITY_ZONE_VISUAL_PACKS) {
      for (const visual of pack.enemies) {
        expect(resolveEncounterVisualDescriptor(getUndercityEnemyVisualKey(visual.blueprintId, visual.memberKey))).toMatchObject({
          kind: "enemy",
          fallback: false,
          version: 1,
          provenance: visual.provenance,
          anchor: visual.anchor,
          scale: visual.scale,
        });
      }
      for (const visual of pack.variants) {
        expect(resolveEncounterVisualDescriptor(
          getUndercityEnemyVisualKey(visual.blueprintId, visual.memberKey, visual.variantKey),
        )).toMatchObject({
          kind: "enemy",
          fallback: false,
          version: 1,
          provenance: visual.provenance,
          anchor: visual.anchor,
          scale: visual.scale,
        });
      }
    }
  });

  it("keeps the registered manifest lazy and uses useful neutral fallbacks", async () => {
    clearEncounterVisualAssetSession();
    expect(getEncounterVisualAssetCacheStats()).toEqual({ size: 0, limit: ENCOUNTER_VISUAL_CACHE_LIMIT });
    const manifest = getStaticEncounterVisualManifest();
    const undercityEntryCount = UNDERCITY_ZONE_VISUAL_PACKS.reduce(
      (total, pack) => total + 1 + pack.enemies.length + pack.variants.length,
      0,
    );
    expect(manifest).toHaveLength(undercityEntryCount + 12);
    expect(manifest.filter((entry) => entry.load)).toHaveLength(undercityEntryCount + 11);

    const [first, duplicate] = await Promise.all([
      loadEncounterVisualAsset(ENCOUNTER_VISUAL_KEYS.sewers.ratPack.a),
      loadEncounterVisualAsset(ENCOUNTER_VISUAL_KEYS.sewers.ratPack.a),
    ]);
    expect(first).toEqual(duplicate);
    expect(first.status).toBe("ready");
    expect(first.url).toContain("rat-pack-canal-rat-v1");
    expect(getEncounterVisualAssetCacheStats().size).toBe(1);

    const missing = await loadEncounterVisualAsset("undercity:missing:enemy");
    expect(missing).toMatchObject({ status: "fallback", url: null, descriptor: { fallback: true, fallbackGlyph: "?" } });
    clearEncounterVisualAssetSession();
    expect(getEncounterVisualAssetCacheStats().size).toBe(0);
  });

  it("registers the zero-download combat effect profiles with explicit provenance", () => {
    for (const key of Object.values(ENCOUNTER_VISUAL_KEYS.effects)) {
      expect(resolveEncounterVisualDescriptor(key)).toMatchObject({
        key,
        kind: "effect",
        fallback: false,
        version: 1,
      });
      expect(resolveEncounterVisualDescriptor(key).provenance).toMatch(/CSS/);
      expect(resolveEncounterVisualDescriptor(key).load).toBeUndefined();
    }
  });

  it("keeps a second chest, with coins, for the rooms that give gold", async () => {
    const chest = await loadEncounterVisualAsset(ENCOUNTER_VISUAL_KEYS.encounters.treasure.propWithGold);
    expect([chest.status, chest.url]).toEqual(["ready", expect.stringContaining("treasure-chest-gold-v1")]);
  });

  it("registers dedicated props and the shared challenge chamber without duplicate downloads", async () => {
    for (const [kind, keys] of Object.entries(ENCOUNTER_VISUAL_KEYS.encounters)) {
      // The enemies of an ambush hide in the dark: this room has no prop (CDI-130).
      if (!("prop" in keys)) {
        expect(kind).toBe("ambush");
        continue;
      }
      expect(resolveEncounterVisualDescriptor(keys.prop)).toMatchObject({
        key: keys.prop,
        kind: "prop",
        version: 1,
        fallback: false,
      });
      expect(resolveEncounterVisualDescriptor(keys.background)).toMatchObject({
        key: keys.background,
        kind: "background",
        version: 1,
        fallback: false,
      });
      const [prop, background] = await Promise.all([
        loadEncounterVisualAsset(keys.prop),
        loadEncounterVisualAsset(keys.background),
      ]);
      expect(prop.status).toBe("ready");
      expect(prop.url).toContain(kind === "treasure"
        ? "treasure-chest-open-v4"
        : kind === "rest"
          ? "rest-camp-v2"
          : `challenge-${kind}-v${kind === "negotiation" ? 2 : 1}`);
      expect(background.status).toBe("ready");
      expect(background.url).toContain(kind === "treasure"
        ? "treasure-vault-background-v2"
        : "rest-chamber-background-v1");
    }
  });
});

describe("bounded async visual cache", () => {
  it("purges registered caches when the application session changes", () => {
    const cleaner = vi.fn();
    const unregister = registerVisualAssetSessionCleaner(cleaner);
    clearVisualAssetSession();
    expect(cleaner).toHaveBeenCalledTimes(1);
    unregister();
    clearVisualAssetSession();
    expect(cleaner).toHaveBeenCalledTimes(1);
  });

  it("deduplicates slow loads, stays bounded and releases the session", async () => {
    const cache = createBoundedAsyncAssetCache<string>(2);
    let release!: (value: string) => void;
    const slowLoader = vi.fn(() => new Promise<string>((resolve) => { release = resolve; }));
    const first = cache.load("slow", slowLoader);
    const duplicate = cache.load("slow", slowLoader);
    expect(first).toBe(duplicate);
    await Promise.resolve();
    expect(slowLoader).toHaveBeenCalledTimes(1);
    expect(cache.peek("slow")).toBeUndefined();
    release("loaded");
    await expect(first).resolves.toBe("loaded");
    expect(cache.peek("slow")).toBe("loaded");

    await cache.load("second", async () => "second");
    await cache.load("third", async () => "third");
    expect(cache.size).toBe(2);
    expect(cache.peek("slow")).toBeUndefined();
    cache.clear();
    expect(cache.peek("third")).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it("does not retain a failed asset and permits a retry", async () => {
    const cache = createBoundedAsyncAssetCache<string>(2);
    let attempts = 0;
    const loader = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("asset missing");
      return "fallback-recovered";
    };
    await expect(cache.load("missing", loader)).rejects.toThrow("asset missing");
    expect(cache.size).toBe(0);
    await expect(cache.load("missing", loader)).resolves.toBe("fallback-recovered");
    expect(attempts).toBe(2);
  });
});
