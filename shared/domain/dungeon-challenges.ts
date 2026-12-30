import type { CanonicalHeroBaseStats } from "./hero-stats.ts";

export type DungeonChallengeStat = keyof CanonicalHeroBaseStats;

export type DungeonChallengeKind =
  | "trap"
  | "enigma"
  | "ambush"
  | "ritual"
  | "obstacle"
  | "negotiation";

export type DungeonChallengeDifficultyResolver = (
  floor: number,
  kind: DungeonChallengeKind,
  context?: { farm: boolean; partyLevel: number },
) => number;

export const DUNGEON_CHALLENGE_DIFFICULTY_MODEL_ID = "undercity-normal-mode-v5" as const;
export const DUNGEON_CHALLENGE_GLOBAL_DIFFICULTY_OFFSET = 2;
export const DUNGEON_CHALLENGE_FARM_LEVEL_BASELINE = 20;
export const DUNGEON_CHALLENGE_FARM_DIFFICULTY_PER_LEVEL = 2;

/** No challenge is ever lost or won in advance. */
export const DUNGEON_CHALLENGE_MIN_SUCCESS = 0.25;
export const DUNGEON_CHALLENGE_MAX_SUCCESS = 0.9;
/** Item levels worn for one more point of score: about 1 at floor 10 and 6 at floor 50. */
export const DUNGEON_CHALLENGE_ITEM_LEVELS_PER_POINT = 12;

/** A failure wears the whole party down before the boss, and never knocks a hero out. */
export const DUNGEON_CHALLENGE_FAILURE_PARAMETERS = {
  trapMaxHpFraction: 0.10,
  ambushMaxHpFraction: 0.10,
  obstacleMaxHpFraction: 0.07,
  /** A hero already this low loses nothing more. */
  protectedMaxHpFraction: 0.10,
  partyMaxManaFraction: 0.20,
  negotiationCurrentGoldFraction: 0.03,
  negotiationRegularFightCap: 3,
} as const;

type DungeonChallengeDifficultyAnchor = { floor: number; difficulty: number };

export const DUNGEON_CHALLENGE_DIFFICULTY_ANCHORS: Readonly<
  Record<DungeonChallengeKind, readonly DungeonChallengeDifficultyAnchor[]>
> = {
  trap: [{ floor: 1, difficulty: 18 }, { floor: 5, difficulty: 26 }, { floor: 10, difficulty: 37 }, { floor: 15, difficulty: 48 }, { floor: 20, difficulty: 56 }, { floor: 30, difficulty: 67 }, { floor: 40, difficulty: 79 }, { floor: 50, difficulty: 86 }],
  enigma: [{ floor: 1, difficulty: 19 }, { floor: 5, difficulty: 26 }, { floor: 10, difficulty: 39 }, { floor: 15, difficulty: 49 }, { floor: 20, difficulty: 57 }, { floor: 30, difficulty: 70 }, { floor: 40, difficulty: 80 }, { floor: 50, difficulty: 88 }],
  ambush: [{ floor: 1, difficulty: 21 }, { floor: 5, difficulty: 27 }, { floor: 10, difficulty: 38 }, { floor: 15, difficulty: 44 }, { floor: 20, difficulty: 48 }, { floor: 30, difficulty: 52 }, { floor: 40, difficulty: 56 }, { floor: 50, difficulty: 57 }],
  ritual: [{ floor: 1, difficulty: 18 }, { floor: 5, difficulty: 25 }, { floor: 10, difficulty: 37 }, { floor: 15, difficulty: 47 }, { floor: 20, difficulty: 53 }, { floor: 30, difficulty: 68 }, { floor: 40, difficulty: 77 }, { floor: 50, difficulty: 87 }],
  obstacle: [{ floor: 1, difficulty: 18 }, { floor: 5, difficulty: 24 }, { floor: 10, difficulty: 35 }, { floor: 15, difficulty: 42 }, { floor: 20, difficulty: 48 }, { floor: 30, difficulty: 55 }, { floor: 40, difficulty: 62 }, { floor: 50, difficulty: 62 }],
  negotiation: [{ floor: 1, difficulty: 20 }, { floor: 5, difficulty: 27 }, { floor: 10, difficulty: 37 }, { floor: 15, difficulty: 42 }, { floor: 20, difficulty: 47 }, { floor: 30, difficulty: 55 }, { floor: 40, difficulty: 56 }, { floor: 50, difficulty: 60 }],
};

export const getCanonicalDungeonChallengeDifficulty: DungeonChallengeDifficultyResolver = (floor, kind, context) => {
  const safeFloor = Math.max(1, Math.floor(Number.isFinite(floor) ? floor : 1));
  const anchors = DUNGEON_CHALLENGE_DIFFICULTY_ANCHORS[kind];
  const upperIndex = anchors.findIndex((anchor) => safeFloor <= anchor.floor);
  let difficulty: number;
  if (upperIndex === 0) difficulty = anchors[0].difficulty;
  else if (upperIndex < 0) {
    const lower = anchors.at(-2)!;
    const upper = anchors.at(-1)!;
    const slope = (upper.difficulty - lower.difficulty) / (upper.floor - lower.floor);
    difficulty = Math.round(upper.difficulty + (safeFloor - upper.floor) * slope);
  } else {
    const lower = anchors[upperIndex - 1];
    const upper = anchors[upperIndex];
    const ratio = (safeFloor - lower.floor) / (upper.floor - lower.floor);
    difficulty = Math.round(lower.difficulty + (upper.difficulty - lower.difficulty) * ratio);
  }
  difficulty += DUNGEON_CHALLENGE_GLOBAL_DIFFICULTY_OFFSET;
  if (!context?.farm) return difficulty;
  const extraLevels = Math.max(0, Math.floor(context.partyLevel) - DUNGEON_CHALLENGE_FARM_LEVEL_BASELINE);
  return Math.round(difficulty + extraLevels * DUNGEON_CHALLENGE_FARM_DIFFICULTY_PER_LEVEL);
};

export type DungeonChallengeDefinition = {
  statA: DungeonChallengeStat;
  statB: DungeonChallengeStat;
  name: string;
  description: string;
};

export const DUNGEON_CHALLENGE_DEFINITIONS: Readonly<Record<DungeonChallengeKind, DungeonChallengeDefinition>> = {
  trap: {
    statA: "agi",
    statB: "dex",
    name: "Salle Piégée",
    description: "La pièce est truffée de plaques de pression, de fléchettes dissimulées et de dalles instables.",
  },
  enigma: {
    statA: "int",
    statB: "wiz",
    name: "Chambre des Énigmes",
    description: "Une porte scellée par un ancien mécanisme d'inscription runique magique bloque la voie.",
  },
  ambush: {
    statA: "agi",
    statB: "luk",
    name: "Embuscade Impromptue",
    description: "Des créatures rôdent dans l'ombre et s'apprêtent à surprendre l'escouade.",
  },
  ritual: {
    statA: "dex",
    statB: "wiz",
    name: "Autel de Rituel",
    description: "Un cercle runique et un cristal de mana instable vibrent d'une énergie occulte.",
  },
  obstacle: {
    statA: "str",
    statB: "agi",
    name: "Obstacle de Taille",
    description: "Un éboulement de pierres massives et une grille en fer rouillé bloquent le passage.",
  },
  negotiation: {
    statA: "wiz",
    statB: "luk",
    name: "Négociation Mystique",
    description: "Un esprit errant et un marchand suspect proposent un pacte mystérieux.",
  },
};

export type DungeonChallengeCandidate<THero> = {
  hero: THero;
  score: number;
  /** The part of the score that comes from the items worn. */
  gearBonus: number;
  luck: number;
  /** The roll out of 100 must reach this. */
  requiredRoll: number;
  successProbability: number;
};

type ChallengeHero = {
  baseStats: CanonicalHeroBaseStats;
  equipment?: Partial<Record<string, { itemLevel?: number } | null>>;
};

/** Luck widens the chance; the result is a whole percentage kept between the two success limits. */
export function getDungeonChallengeSuccessProbability(
  score: number,
  luck: number,
  difficulty: number,
): number {
  const safeLuck = Math.max(1, Math.floor(Number.isFinite(luck) ? luck : 1));
  const winningFaces = safeLuck - Math.ceil(difficulty - score) + 1;
  const chance = Math.min(
    DUNGEON_CHALLENGE_MAX_SUCCESS,
    Math.max(DUNGEON_CHALLENGE_MIN_SUCCESS, winningFaces / safeLuck),
  );
  return Math.round(chance * 100) / 100;
}

export function getDungeonChallengeGearBonus(hero: Pick<ChallengeHero, "equipment">): number {
  const itemLevels = Object.values(hero.equipment ?? {})
    .reduce((sum, item) => sum + (item ? item.itemLevel ?? 1 : 0), 0);
  return Math.floor(itemLevels / DUNGEON_CHALLENGE_ITEM_LEVELS_PER_POINT);
}

export function evaluateDungeonChallengeCandidate<THero extends ChallengeHero>(
  hero: THero,
  statA: DungeonChallengeStat,
  statB: DungeonChallengeStat,
  difficulty: number,
): DungeonChallengeCandidate<THero> {
  const gearBonus = getDungeonChallengeGearBonus(hero);
  const score = hero.baseStats[statA] + hero.baseStats[statB] + gearBonus;
  const luck = Math.max(1, Math.floor(hero.baseStats.luk));
  const successProbability = getDungeonChallengeSuccessProbability(score, luck, difficulty);
  return {
    hero,
    score,
    gearBonus,
    luck,
    requiredRoll: 101 - Math.round(successProbability * 100),
    successProbability,
  };
}

export function selectBestDungeonChallengeCandidate<THero extends ChallengeHero>(
  heroes: readonly THero[],
  statA: DungeonChallengeStat,
  statB: DungeonChallengeStat,
  difficulty: number,
): DungeonChallengeCandidate<THero> | null {
  let best: DungeonChallengeCandidate<THero> | null = null;
  for (const hero of heroes) {
    const candidate = evaluateDungeonChallengeCandidate(hero, statA, statB, difficulty);
    if (
      best === null
      || candidate.successProbability > best.successProbability
      || (
        candidate.successProbability === best.successProbability
        && candidate.score > best.score
      )
      || (
        candidate.successProbability === best.successProbability
        && candidate.score === best.score
        && candidate.luck > best.luck
      )
    ) {
      best = candidate;
    }
  }
  return best;
}

/** One roll out of 100: the higher, the better. */
export function rollDungeonChallenge(
  candidate: Pick<DungeonChallengeCandidate<unknown>, "requiredRoll">,
  rng: { nextInt(maxExclusive: number): number },
): { roll: number; success: boolean } {
  const roll = rng.nextInt(100) + 1;
  return { roll, success: roll >= candidate.requiredRoll };
}
