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

export const DUNGEON_CHALLENGE_DIFFICULTY_MODEL_ID = "undercity-normal-mode-v4" as const;
export const DUNGEON_CHALLENGE_GLOBAL_DIFFICULTY_OFFSET = 1;
export const DUNGEON_CHALLENGE_FARM_LEVEL_BASELINE = 20;
export const DUNGEON_CHALLENGE_FARM_DIFFICULTY_PER_LEVEL = 2;

export const DUNGEON_CHALLENGE_FAILURE_PARAMETERS = {
  trapCurrentHpFraction: 0.05,
  ambushCurrentHpFraction: 0.05,
  obstacleCurrentHpFraction: 0.03,
  selectedHeroCurrentManaFraction: 0.10,
  negotiationCurrentGoldFraction: 0.03,
  negotiationRegularFightCap: 3,
} as const;

type DungeonChallengeDifficultyAnchor = { floor: number; difficulty: number };

export const DUNGEON_CHALLENGE_DIFFICULTY_ANCHORS: Readonly<
  Record<DungeonChallengeKind, readonly DungeonChallengeDifficultyAnchor[]>
> = {
  trap: [{ floor: 1, difficulty: 12 }, { floor: 10, difficulty: 34 }, { floor: 15, difficulty: 46 }, { floor: 20, difficulty: 55 }, { floor: 30, difficulty: 69 }, { floor: 40, difficulty: 77 }, { floor: 50, difficulty: 87 }],
  enigma: [{ floor: 1, difficulty: 11 }, { floor: 10, difficulty: 34 }, { floor: 15, difficulty: 46 }, { floor: 20, difficulty: 53 }, { floor: 30, difficulty: 64 }, { floor: 40, difficulty: 71 }, { floor: 50, difficulty: 86 }],
  ambush: [{ floor: 1, difficulty: 12 }, { floor: 10, difficulty: 34 }, { floor: 15, difficulty: 40 }, { floor: 20, difficulty: 45 }, { floor: 30, difficulty: 57 }, { floor: 40, difficulty: 65 }, { floor: 50, difficulty: 77 }],
  ritual: [{ floor: 1, difficulty: 11 }, { floor: 10, difficulty: 32 }, { floor: 15, difficulty: 50 }, { floor: 20, difficulty: 62 }, { floor: 30, difficulty: 78 }, { floor: 40, difficulty: 88 }, { floor: 50, difficulty: 108 }],
  obstacle: [{ floor: 1, difficulty: 12 }, { floor: 10, difficulty: 36 }, { floor: 15, difficulty: 46 }, { floor: 20, difficulty: 58 }, { floor: 30, difficulty: 69 }, { floor: 40, difficulty: 75 }, { floor: 50, difficulty: 92 }],
  negotiation: [{ floor: 1, difficulty: 11 }, { floor: 10, difficulty: 34 }, { floor: 15, difficulty: 45 }, { floor: 20, difficulty: 48 }, { floor: 30, difficulty: 55 }, { floor: 40, difficulty: 60 }, { floor: 50, difficulty: 72 }],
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
  luck: number;
  successProbability: number;
};

export function getDungeonChallengeSuccessProbability(
  score: number,
  luck: number,
  difficulty: number,
): number {
  const safeLuck = Math.max(1, Math.floor(Number.isFinite(luck) ? luck : 1));
  const minimumSuccessfulRoll = Math.ceil(difficulty - score);
  if (minimumSuccessfulRoll <= 1) return 1;
  if (minimumSuccessfulRoll > safeLuck) return 0;
  return (safeLuck - minimumSuccessfulRoll + 1) / safeLuck;
}

export function evaluateDungeonChallengeCandidate<THero extends { baseStats: CanonicalHeroBaseStats }>(
  hero: THero,
  statA: DungeonChallengeStat,
  statB: DungeonChallengeStat,
  difficulty: number,
): DungeonChallengeCandidate<THero> {
  const score = hero.baseStats[statA] + hero.baseStats[statB];
  const luck = Math.max(1, hero.baseStats.luk);
  return {
    hero,
    score,
    luck,
    successProbability: getDungeonChallengeSuccessProbability(score, luck, difficulty),
  };
}

export function selectBestDungeonChallengeCandidate<THero extends { baseStats: CanonicalHeroBaseStats }>(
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

export function rollDungeonChallenge(
  candidate: Pick<DungeonChallengeCandidate<unknown>, "score" | "luck">,
  difficulty: number,
  rng: { nextInt(maxExclusive: number): number },
): { luckRoll: number; success: boolean } {
  const luckRoll = rng.nextInt(candidate.luck) + 1;
  return {
    luckRoll,
    success: luckRoll + candidate.score >= difficulty,
  };
}
