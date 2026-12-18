import { describe, expect, it } from "vitest";
import { skillStatusEffectCategory, statusEffectCategory } from "../../src/domain/statusEffectCategory";

// CDI-125: every buff and debuff of the catalogue finds its category from its modifiers.
describe("status effect categories", () => {
  it("classifies the fifteen catalogue buffs and debuffs", () => {
    const skills = [
      "inspiring_song", "benediction", "overcharged_core", "battle_focus",
      "guard_stance", "sacred_barrier", "barkskin",
      "provocation",
      "weakening_shout", "blinding_dust", "discordant_chord", "thorn_grasp",
      "holy_mark", "crippling_shot", "static_trap",
    ];
    expect(Object.fromEntries(skills.map((skillId) => [skillId, skillStatusEffectCategory(skillId)]))).toEqual({
      inspiring_song: "power",
      benediction: "power",
      overcharged_core: "power",
      battle_focus: "power",
      guard_stance: "protection",
      sacred_barrier: "protection",
      barkskin: "protection",
      provocation: "taunt",
      weakening_shout: "weakness",
      blinding_dust: "weakness",
      discordant_chord: "weakness",
      thorn_grasp: "weakness",
      holy_mark: "vulnerability",
      crippling_shot: "vulnerability",
      static_trap: "vulnerability",
    });
  });

  it("lets the strongest modifier decide a mixed effect", () => {
    expect(statusEffectCategory([
      { stat: "physicalDamage", type: "percent", value: 10 },
      { stat: "physicalDefense", type: "percent", value: 30 },
    ])).toBe("protection");
    expect(statusEffectCategory([
      { stat: "magicDamage", type: "percent", value: -30 },
      { stat: "magicDefense", type: "percent", value: -10 },
    ])).toBe("weakness");
  });

  it("returns no category for unknown skills, heals or unknown stats", () => {
    expect(skillStatusEffectCategory("future_buff")).toBeNull();
    expect(skillStatusEffectCategory("soothing_song")).toBeNull();
    expect(skillStatusEffectCategory(null)).toBeNull();
    expect(statusEffectCategory([{ stat: "goldGain", type: "percent", value: 5 }])).toBeNull();
  });
});
