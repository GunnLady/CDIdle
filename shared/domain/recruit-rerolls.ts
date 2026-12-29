/** Pulls that replace the candidate of a recruitment offer. */
export interface RecruitRerolls {
  available: number;
  /** Seconds already spent towards the next pull; 0 while the reserve is full. */
  progressSeconds: number;
}

export const RECRUIT_REROLL_LIMIT = 10;
export const RECRUIT_REROLL_START = 5;
export const RECRUIT_REROLL_SECONDS = 12 * 60;

export const createRecruitRerolls = (): RecruitRerolls => ({ available: RECRUIT_REROLL_START, progressSeconds: 0 });

/** Pulls regained over the seconds counted by the server, never above the limit. */
export function advanceRecruitRerolls(rerolls: RecruitRerolls, elapsedSeconds: number): RecruitRerolls {
  const progress = rerolls.progressSeconds + Math.max(0, Math.floor(elapsedSeconds));
  const available = rerolls.available + Math.floor(progress / RECRUIT_REROLL_SECONDS);
  return available >= RECRUIT_REROLL_LIMIT
    ? { available: RECRUIT_REROLL_LIMIT, progressSeconds: 0 }
    : { available, progressSeconds: progress % RECRUIT_REROLL_SECONDS };
}

/** Null when there is nothing left to spend. */
export function spendRecruitReroll(rerolls: RecruitRerolls): RecruitRerolls | null {
  return rerolls.available > 0 ? { ...rerolls, available: rerolls.available - 1 } : null;
}

export function validateRecruitRerolls(value: unknown): string[] {
  const { available, progressSeconds } = (value ?? {}) as Partial<RecruitRerolls>;
  const within = (entry: unknown, max: number) => Number.isInteger(entry) && Number(entry) >= 0 && Number(entry) <= max;
  return [
    ...(within(available, RECRUIT_REROLL_LIMIT) ? [] : [`recruitRerolls.available must be an integer between 0 and ${RECRUIT_REROLL_LIMIT}`]),
    ...(within(progressSeconds, RECRUIT_REROLL_SECONDS - 1) ? [] : [`recruitRerolls.progressSeconds must be an integer between 0 and ${RECRUIT_REROLL_SECONDS - 1}`]),
  ];
}
