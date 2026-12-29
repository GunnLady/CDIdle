import type { Hero } from "../../shared/contracts/game";
import { recruitmentCost } from "../../shared/domain/hero";
import { RECRUIT_REROLL_LIMIT, RECRUIT_REROLL_SECONDS, advanceRecruitRerolls, type RecruitRerolls } from "../../shared/domain/recruit-rerolls";
import { createHeroCandidateSummary, type HeroCandidateSummaryView } from "./heroCandidatePresentation";

export interface RecruitmentOfferView extends HeroCandidateSummaryView {
  cost: number;
  genderText: string;
}

export interface RecruitRerollView {
  available: number;
  countLabel: string;
  nextLabel: string;
}

/** Pulls as they stand now, from the state last sent by the server. */
export function createRecruitRerollView(rerolls: RecruitRerolls, elapsedSeconds: number): RecruitRerollView {
  const { available, progressSeconds } = advanceRecruitRerolls(rerolls, elapsedSeconds);
  return {
    available,
    countLabel: available === 0 ? "Aucun tirage" : `${available} tirage${available > 1 ? "s" : ""} sur ${RECRUIT_REROLL_LIMIT}`,
    nextLabel: available >= RECRUIT_REROLL_LIMIT ? "Réserve pleine" : `Prochain dans ${Math.ceil((RECRUIT_REROLL_SECONDS - progressSeconds) / 60)} min`,
  };
}

export function createRecruitmentOfferView(candidate: Hero, heroCount: number, editedName = candidate.name): RecruitmentOfferView {
  const summary = createHeroCandidateSummary(candidate, editedName);
  return {
    ...summary,
    maxMana: summary.maxMana || 20,
    cost: recruitmentCost(heroCount),
    genderText: `${summary.genderSymbol} ${summary.genderLabel}`,
  };
}
