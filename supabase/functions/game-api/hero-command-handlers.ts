import { synchronizeUndercityParty } from "../../../shared/domain/undercity-progression.ts";
import type {
  CanonicalHero as Hero,
  CanonicalStoredItemInstance as StoredItemInstance,
} from "../../../shared/contracts/authoritative.ts";
import { applyClassTransition } from "../../../shared/domain/class-transition.ts";
import { describeTier1EquipmentReward } from "../../../shared/domain/tier1-class-equipment-reward.ts";
import type { CanonicalHeroClass as ClassType } from "../../../shared/domain/hero-classes.ts";
import {
  ACTIVE_HERO_LIMIT,
  recruitmentEligibility,
  type HeroEligibilityError,
} from "../../../shared/domain/hero.ts";
import { refreshHeroProgressionThreshold } from "../../../shared/domain/hero-xp.ts";
import {
  decideDungeonHeroMutation,
  type DungeonHeroMutation,
} from "../../../shared/domain/dungeon-segment.ts";
import { nextNovicePortraitVariant } from "../../../shared/domain/hero-portrait-identity.ts";
import { spendRecruitReroll } from "../../../shared/domain/recruit-rerolls.ts";
import { generateAuthoritativeNovice } from "./novice-authority.ts";
import { TownCommandError, type TownCommandContext, type TownCommandHandler } from "./command-handler.ts";

function throwRecruitmentError(error: HeroEligibilityError): never {
  if (error === "GUILD_REQUIRED") throw new TownCommandError(error, "guild building is required");
  if (error === "CAPACITY_REACHED") throw new TownCommandError(error, "hero capacity reached");
  throw new TownCommandError("INSUFFICIENT_RESOURCES", "insufficient gold");
}

function requireHeroMutation(
  town: Parameters<typeof decideDungeonHeroMutation>[0],
  heroId: string,
  mutation: DungeonHeroMutation,
): void {
  const decision = decideDungeonHeroMutation(town, heroId, mutation);
  if (decision.allowed === false) {
    throw new TownCommandError(decision.code, "hero is locked in the current dungeon segment");
  }
}

export const chooseHeroVocation: TownCommandHandler<"hero.choose_vocation"> = (context, command) => {
  const town = context.town;
  requireHeroMutation(town, command.heroId, "choose_vocation");
  const heroes = town.heroes ?? [];
  const pending = town.pendingClassTransitions.find((entry) => entry.heroId === command.heroId);
  if (!pending) throw new TownCommandError("VOCATION_NOT_PENDING", "hero has no pending vocation");
  if (!pending.candidates.some((candidate) => candidate.classType === command.classType)) {
    throw new TownCommandError("INVALID_VOCATION", "chosen vocation was not offered");
  }
  const heroIndex = heroes.findIndex((entry) => entry.id === command.heroId);
  if (heroIndex < 0) throw new TownCommandError("HERO_NOT_FOUND", "hero not found");
  const hero = heroes[heroIndex] as unknown as Hero;
  if (hero.classType !== pending.fromClass || hero.level < pending.originLevel) {
    throw new TownCommandError("INVALID_VOCATION_STATE", "hero no longer matches the pending vocation");
  }
  const activeOthers = heroes.filter((entry) => entry.id !== hero.id && entry.isActive).length;
  const restoreActive = pending.wasActive && activeOthers < ACTIVE_HERO_LIMIT && hero.currentHp > 0;
  const transition = {
    fromClass: pending.fromClass,
    toClass: command.classType as ClassType,
    fromTier: pending.fromTier,
    toTier: pending.toTier,
    reason: pending.reason,
  };
  const applied = applyClassTransition(
    { ...hero, isActive: restoreActive, status: restoreActive ? pending.previousStatus : "resting" },
    transition,
    context.forkRng(),
    (town.storedItems ?? []) as unknown as StoredItemInstance[],
  );
  const nextHeroes = [...heroes];
  nextHeroes[heroIndex] = refreshHeroProgressionThreshold(applied.hero);
  return context.withRng({
    state: {
      ...town,
      heroes: nextHeroes,
      storedItems: applied.storedItems,
      pendingClassTransitions: town.pendingClassTransitions.filter((entry) => entry.heroId !== command.heroId),
    },
    events: [{
      type: "hero.vocation_chosen",
      heroId: command.heroId,
      previousClass: pending.fromClass,
      classType: command.classType,
      previousTier: pending.fromTier,
      classTier: pending.toTier,
      equipmentReward: applied.equipmentReward,
      ...(applied.equipmentReward ? describeTier1EquipmentReward(applied.equipmentReward) : {}),
    }],
  });
};

const drawCandidate = (context: TownCommandContext, commandId: string | undefined): Hero => generateAuthoritativeNovice(
  context.nextSeedKey("recruit"),
  `candidate-${commandId ?? "offer"}`,
  "Humain",
);

export const createRecruitOffer: TownCommandHandler<"hero.recruit_offer"> = (context, command) => {
  const town = context.town;
  const heroes = town.heroes ?? [];
  if (town.pendingRecruit) throw new TownCommandError("RECRUIT_PENDING", "a recruit offer is already pending");
  const guildLevel = town.buildings.guilde ?? 0;
  const eligibility = recruitmentEligibility(heroes.length, town.resources.gold, guildLevel);
  if (eligibility.ok === false) throwRecruitmentError(eligibility.error);
  // Declining and asking again must not be a free way to change the candidate.
  const candidate = town.declinedRecruit ?? drawCandidate(context, command.commandId);
  return context.withRng({
    state: { ...town, pendingRecruit: candidate, declinedRecruit: null },
    events: [{ type: "hero.recruit_offer_created", heroId: candidate.id }],
  });
};

export const cancelRecruitOffer: TownCommandHandler<"hero.recruit_cancel"> = (context) => {
  if (!context.town.pendingRecruit) throw new TownCommandError("RECRUIT_NOT_FOUND", "recruit offer not found");
  return {
    state: { ...context.town, pendingRecruit: null, declinedRecruit: context.town.pendingRecruit },
    events: [{ type: "hero.recruit_offer_cancelled" }],
  };
};

export const rerollRecruitOffer: TownCommandHandler<"hero.recruit_reroll"> = (context, command) => {
  const town = context.town;
  if (!town.pendingRecruit) throw new TownCommandError("RECRUIT_NOT_FOUND", "recruit offer not found");
  const recruitRerolls = spendRecruitReroll(town.recruitRerolls);
  if (!recruitRerolls) throw new TownCommandError("RECRUIT_REROLL_EMPTY", "no recruit reroll left");
  const candidate = drawCandidate(context, command.commandId);
  return context.withRng({
    state: { ...town, pendingRecruit: candidate, recruitRerolls },
    events: [{ type: "hero.recruit_rerolled", heroId: candidate.id, rerollsLeft: recruitRerolls.available }],
  });
};

/** Free: only the picture changes, never the hero behind it. */
export const changeRecruitLook: TownCommandHandler<"hero.recruit_change_look"> = ({ town }) => {
  const pending = town.pendingRecruit;
  if (!pending) throw new TownCommandError("RECRUIT_NOT_FOUND", "recruit offer not found");
  const spriteIndex = nextNovicePortraitVariant(pending.spriteIndex ?? 0);
  return {
    state: { ...town, pendingRecruit: { ...pending, spriteIndex } },
    events: [{ type: "hero.recruit_look_changed", heroId: pending.id, spriteIndex }],
  };
};

export const confirmRecruit: TownCommandHandler<"hero.recruit_confirm"> = (context, command) => {
  const town = context.town;
  const heroes = town.heroes ?? [];
  const pending = town.pendingRecruit;
  if (!pending) throw new TownCommandError("RECRUIT_NOT_FOUND", "recruit offer not found");
  const guildLevel = town.buildings.guilde ?? 0;
  const eligibility = recruitmentEligibility(heroes.length, town.resources.gold, guildLevel);
  if (eligibility.ok === false) throwRecruitmentError(eligibility.error);
  const { cost } = eligibility;
  const name = command.name?.trim();
  const hero = { ...pending, ...(name ? { name: name.slice(0, 40) } : {}), id: String(pending.id).replace("candidate-", "hero-") };
  return {
    state: {
      ...town,
      resources: { ...town.resources, gold: town.resources.gold - cost },
      heroes: [...heroes, hero],
      pendingRecruit: null,
    },
    events: [{ type: "hero.recruited", heroId: hero.id, cost }],
  };
};

export const recruitHero: TownCommandHandler<"hero.recruit"> = (context, command) => {
  const town = context.town;
  const heroes = town.heroes ?? [];
  const guildLevel = town.buildings.guilde ?? 0;
  const eligibility = recruitmentEligibility(heroes.length, town.resources.gold, guildLevel);
  if (eligibility.ok === false) throwRecruitmentError(eligibility.error);
  const { cost } = eligibility;
  const id = `hero-${command.commandId ?? `slot-${heroes.length}`}`;
  const hero = generateAuthoritativeNovice(context.nextSeedKey("recruit"), id);
  return context.withRng({
    state: { ...town, resources: { ...town.resources, gold: town.resources.gold - cost }, heroes: [...heroes, hero] },
    events: [{ type: "hero.recruited", heroId: id, cost }],
  });
};

export const dismissHero: TownCommandHandler<"hero.dismiss"> = (context, command) => {
  const town = context.town;
  const dismissed = town.heroes.find((hero) => hero.id === command.heroId);
  if (!dismissed) throw new TownCommandError("HERO_NOT_FOUND", "hero not found");
  requireHeroMutation(town, command.heroId, "dismiss");
  const returnedItems = Object.values(dismissed.equipment ?? {})
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  return {
    state: {
      ...town,
      heroes: town.heroes.filter((hero) => hero.id !== command.heroId),
      storedItems: [...town.storedItems, ...returnedItems],
      pendingClassTransitions: town.pendingClassTransitions.filter((entry) => entry.heroId !== command.heroId),
    },
    events: [{
      type: "hero.dismissed",
      heroId: command.heroId,
      returnedInstanceIds: returnedItems.map((item) => item.instanceId),
    }],
  };
};

export const changeHeroActivity: TownCommandHandler<"hero.activity"> = (context, command) => {
  const town = context.town;
  const hero = town.heroes.find((entry) => entry.id === command.heroId);
  if (!hero) throw new TownCommandError("HERO_NOT_FOUND", "hero not found");
  requireHeroMutation(town, command.heroId, command.active ? "join_party" : "leave_party");
  if (command.active && Number(hero.currentHp ?? 0) <= 0) throw new TownCommandError("INVALID_HEALTH", "hero has no health");
  const occupiedSlots = town.heroes.filter((entry) => entry.isActive).length;
  if (command.active && !hero.isActive && occupiedSlots >= ACTIVE_HERO_LIMIT) {
    throw new TownCommandError("ACTIVE_LIMIT", "active hero limit reached");
  }
  const heroes = town.heroes.map((entry) => entry.id === command.heroId
    ? { ...entry, isActive: command.active, status: command.active ? "idle" as const : "resting" as const }
    : entry);
  const activeHeroIds = heroes.filter((entry) => entry.isActive && entry.currentHp > 0).map((entry) => entry.id);
  const dungeonProgress = synchronizeUndercityParty(town.dungeonProgress, activeHeroIds);
  return {
    state: {
      ...town,
      heroes,
      dungeonProgress,
      activeDungeonFloor: dungeonProgress.expedition.floor,
      activeDungeonRoom: dungeonProgress.expedition.room,
      autoExplore: false,
    },
    events: [{ type: "hero.activity_changed", heroId: command.heroId, active: command.active }],
  };
};
