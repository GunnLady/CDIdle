import { describe, expect, it } from "vitest";
import {
  DUNGEON_CHALLENGE_DEFINITIONS,
  DUNGEON_CHALLENGE_DIFFICULTY_ANCHORS,
  DUNGEON_CHALLENGE_FARM_DIFFICULTY_PER_LEVEL,
  DUNGEON_CHALLENGE_FARM_LEVEL_BASELINE,
  DUNGEON_CHALLENGE_GLOBAL_DIFFICULTY_OFFSET,
  DUNGEON_CHALLENGE_DIFFICULTY_MODEL_ID,
  getCanonicalDungeonChallengeDifficulty,
  getDungeonChallengeGearBonus,
  getDungeonChallengeSuccessProbability,
  rollDungeonChallenge,
  selectBestDungeonChallengeCandidate,
  type DungeonChallengeKind,
} from "../../shared/domain/dungeon-challenges";

const baseStats = {
  str: 1,
  agi: 1,
  end: 1,
  int: 1,
  wiz: 1,
  dex: 1,
  luk: 1,
};

describe("dungeon challenge rules", () => {
  it("defines the six approved stat pairs", () => {
    expect(Object.fromEntries(Object.entries(DUNGEON_CHALLENGE_DEFINITIONS).map(([kind, definition]) => [
      kind,
      [definition.statA, definition.statB],
    ]))).toEqual({
      trap: ["agi", "dex"],
      enigma: ["int", "wiz"],
      ambush: ["agi", "luk"],
      ritual: ["dex", "wiz"],
      obstacle: ["str", "agi"],
      negotiation: ["wiz", "luk"],
    });
  });

  it("applies the canonical party-of-four calibration anchors", () => {
    expect(DUNGEON_CHALLENGE_DIFFICULTY_MODEL_ID).toBe("undercity-normal-mode-v5");
    expect(DUNGEON_CHALLENGE_DIFFICULTY_ANCHORS.trap).toEqual([
      { floor: 1, difficulty: 18 }, { floor: 5, difficulty: 26 }, { floor: 10, difficulty: 37 },
      { floor: 15, difficulty: 48 }, { floor: 20, difficulty: 56 }, { floor: 30, difficulty: 67 },
      { floor: 40, difficulty: 79 }, { floor: 50, difficulty: 86 },
    ]);
    expect([1, 10, 15, 20, 30, 40, 50].map((floor) => (
      getCanonicalDungeonChallengeDifficulty(floor, "ritual")
    ))).toEqual([20, 39, 49, 55, 70, 79, 89]);
    expect([1, 10, 15, 20, 30, 40, 50].map((floor) => (
      getCanonicalDungeonChallengeDifficulty(floor, "negotiation")
    ))).toEqual([22, 39, 44, 49, 57, 58, 62]);
    expect(DUNGEON_CHALLENGE_FARM_LEVEL_BASELINE).toBe(20);
    expect(DUNGEON_CHALLENGE_FARM_DIFFICULTY_PER_LEVEL).toBe(2);
    expect(DUNGEON_CHALLENGE_GLOBAL_DIFFICULTY_OFFSET).toBe(2);
    expect(getCanonicalDungeonChallengeDifficulty(50, "trap", { farm: false, partyLevel: 40 })).toBe(88);
    expect(getCanonicalDungeonChallengeDifficulty(50, "trap", { farm: true, partyLevel: 40 })).toBe(128);
  });

  it("keeps every calibrated challenge curve monotonic through and beyond level 99", () => {
    for (const kind of Object.keys(DUNGEON_CHALLENGE_DEFINITIONS) as DungeonChallengeKind[]) {
      let previous = 0;
      for (let floor = 1; floor <= 120; floor += 1) {
        const difficulty = getCanonicalDungeonChallengeDifficulty(floor, kind);
        expect(difficulty).toBeGreaterThanOrEqual(previous);
        previous = difficulty;
      }
    }
  });

  it("keeps LUK in both the score and the die for LUK encounters", () => {
    const hero = { id: "lucky", baseStats: { ...baseStats, agi: 8, luk: 6 } };
    const candidate = selectBestDungeonChallengeCandidate([hero], "agi", "luk", 18);

    expect(candidate).toMatchObject({ score: 14, luck: 6 });
    expect(candidate?.successProbability).toBeCloseTo(3 / 6);
  });

  it("selects the highest probability and preserves party order on a complete tie", () => {
    const rawScore = { id: "raw", baseStats: { ...baseStats, str: 10, dex: 0, luk: 2 } };
    const probable = { id: "probable", baseStats: { ...baseStats, str: 9, dex: 0, luk: 7 } };
    expect(selectBestDungeonChallengeCandidate([rawScore, probable], "str", "dex", 12)?.hero.id)
      .toBe("probable");

    const tied = { id: "tied", baseStats: { ...rawScore.baseStats } };
    expect(selectBestDungeonChallengeCandidate([rawScore, tied], "str", "dex", 12)?.hero.id)
      .toBe("raw");
  });

  it("counts the levels of the items worn in the score", () => {
    const item = (itemLevel?: number) => ({ itemId: "progression_ring", rarity: "common" as const, itemLevel });
    const hero = { baseStats, equipment: { mainHand: item(10), armor: item(13), accessory1: item(), offHand: null } };
    expect(getDungeonChallengeGearBonus({})).toBe(0);
    expect(getDungeonChallengeGearBonus(hero)).toBe(2);
    expect(selectBestDungeonChallengeCandidate([hero], "str", "dex", 5)).toMatchObject({ gearBonus: 2, score: 4 });
  });

  it("consumes exactly one roll out of 100 and resolves both threshold sides", () => {
    const sizes: number[] = [];
    const rolling = (roll: number) => ({ nextInt: (maxExclusive: number) => { sizes.push(maxExclusive); return roll - 1; } });
    expect(rollDungeonChallenge({ requiredRoll: 34 }, rolling(34))).toEqual({ roll: 34, success: true });
    expect(rollDungeonChallenge({ requiredRoll: 34 }, rolling(33))).toEqual({ roll: 33, success: false });
    expect(sizes).toEqual([100, 100]);
  });

  it.each([1, 2, 3, 7, 50])("never makes a challenge certain or hopeless with %s luck", (luk) => {
    const hero = { baseStats: { ...baseStats, luk } };
    expect(getDungeonChallengeSuccessProbability(0, luk, 10_000)).toBe(0.25);
    expect(getDungeonChallengeSuccessProbability(10_000, luk, 1)).toBe(0.9);
    expect(selectBestDungeonChallengeCandidate([hero], "str", "dex", 10_000)?.requiredRoll).toBe(76);
    expect(selectBestDungeonChallengeCandidate([hero], "str", "dex", 1)?.requiredRoll).toBe(11);
  });
});
