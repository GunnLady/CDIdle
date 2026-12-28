import type { CanonicalDungeonEncounterRecord } from "../../shared/contracts/authoritative";
import type { DungeonChallengeKind } from "../../shared/domain/dungeon-challenges";
import {
  actorVisualKey,
  createDungeonCombatSceneView,
  type DungeonCombatSceneView,
} from "./dungeonCombatScene";
import { getDungeonNonCombatSceneSlot } from "./dungeonSceneLayout";
import {
  revealedRewards,
  type EncounterSceneReward,
  type EncounterSceneState,
  type EncounterSceneTimeline,
} from "./encounterSceneProjection";

export const DUNGEON_CHALLENGE_KINDS = [
  "trap",
  "enigma",
  "ambush",
  "ritual",
  "obstacle",
  "negotiation",
] as const satisfies readonly DungeonChallengeKind[];

const challengeLabels: Readonly<Record<DungeonChallengeKind, string>> = {
  trap: "Piège",
  enigma: "Énigme",
  ambush: "Embuscade",
  ritual: "Rituel",
  obstacle: "Obstacle",
  negotiation: "Négociation",
};

export function isDungeonChallengeKind(value: string): value is DungeonChallengeKind {
  return (DUNGEON_CHALLENGE_KINDS as readonly string[]).includes(value);
}

function rewardText(reward: EncounterSceneReward): string {
  if (reward.kind === "gold") return `Or +${reward.amount}`;
  if (reward.kind === "gold-loss") return `Or −${reward.amount}`;
  if (reward.kind === "empty") return "Aucune récompense";
  const name = reward.name ?? reward.contentId ?? reward.kind;
  return reward.kind === "blueprint" ? `Plan · ${name}` : `${name} ×${reward.amount}`;
}

/** The announcement is too long to be read in the scene: only the quoted name is shown, the log keeps the rest (CDI-104). */
function announcedName(summary: string | undefined): string | null {
  return summary?.match(/« ([^»]+) »/)?.[1] ?? null;
}

function uniqueDetails(details: readonly string[]): string[] {
  return [...new Set(details.filter(Boolean))];
}

const ENIGMA_PHASES: Readonly<Record<string, DungeonCombatSceneView["enigmaPhase"]>> = {
  "challenge.attempted": "attempt",
  "challenge.succeeded": "solved",
  "challenge.failed": "failed",
  "challenge.enigma.resolved": "release",
  "challenge.enigma.consequence": "backlash",
};

const TRAP_PHASES: Readonly<Record<string, DungeonCombatSceneView["trapPhase"]>> = {
  "challenge.attempted": "attempt",
  "challenge.succeeded": "solved",
  "challenge.failed": "failed",
  "challenge.trap.resolved": "release",
  "challenge.trap.consequence": "strike",
};

const AMBUSH_PHASES: Readonly<Record<string, DungeonCombatSceneView["ambushPhase"]>> = {
  "challenge.attempted": "attempt",
  "challenge.succeeded": "solved",
  "challenge.failed": "failed",
  "challenge.ambush.resolved": "release",
  "challenge.ambush.consequence": "strike",
};

const RITUAL_PHASES: Readonly<Record<string, DungeonCombatSceneView["ritualPhase"]>> = {
  "challenge.attempted": "attempt",
  "challenge.succeeded": "solved",
  "challenge.failed": "failed",
  "challenge.ritual.resolved": "release",
  "challenge.ritual.consequence": "drain",
};

const OBSTACLE_PHASES: Readonly<Record<string, DungeonCombatSceneView["obstaclePhase"]>> = {
  "challenge.attempted": "attempt",
  "challenge.succeeded": "solved",
  "challenge.failed": "failed",
  "challenge.obstacle.resolved": "release",
  "challenge.obstacle.consequence": "strike",
};

const NEGOTIATION_PHASES: Readonly<Record<string, DungeonCombatSceneView["negotiationPhase"]>> = {
  "challenge.attempted": "attempt",
  "challenge.succeeded": "solved",
  "challenge.failed": "failed",
  "challenge.negotiation.resolved": "release",
  "challenge.negotiation.consequence": "strike",
};

const AMBUSH_CLAWS = { style: "claw", size: 1 } as const;

/** The device keeps its last state while the rewards are read. */
function devicePhase<Phase>(phases: Readonly<Record<string, Phase>>, steps: EncounterSceneTimeline["steps"]): Phase | undefined {
  return steps.reduce<Phase | undefined>((phase, step) => phases[step.type] ?? phase, undefined);
}

export function createDungeonChallengeSceneView(
  record: CanonicalDungeonEncounterRecord,
  timeline: EncounterSceneTimeline,
  scene: EncounterSceneState,
): DungeonCombatSceneView | null {
  if (!isDungeonChallengeKind(record.kind)) return null;
  const visibleSteps = timeline.steps.slice(0, scene.visibleCount);
  const selectedStep = visibleSteps.find((step) => step.type === "challenge.hero_selected");
  const focusActorId = selectedStep?.sourceActorId ?? null;
  const base = createDungeonCombatSceneView({ ...scene, complete: false });
  const focus = focusActorId ? base.actors.find((actor) => actor.id === focusActorId) ?? null : null;
  // These rooms keep the place of the chosen hero from the start: nobody swaps places when the name is revealed.
  const placedId = timeline.steps.find((step) => step.type === "challenge.hero_selected")?.sourceActorId;
  const placed = base.actors.find((actor) => actor.id === placedId);
  const orderedActors = placed
    ? [placed, ...base.actors.filter((actor) => actor.id !== placed.id)]
    : base.actors;
  base.effects = base.effects.map((effect, index) => ({ ...effect, offset: index }));

  base.actors = orderedActors.map((actor, index) => {
    const standard = getDungeonNonCombatSceneSlot("challenge", index, "standard");
    const zoomed = getDungeonNonCombatSceneSlot("challenge", index, "zoomed");
    return {
      ...actor,
      active: actor.id === focusActorId,
      motion: "idle",
      ...(standard && zoomed ? { standard, zoomed } : {}),
    };
  });

  const enigmaPhase = record.kind === "enigma" ? devicePhase(ENIGMA_PHASES, visibleSteps) : undefined;
  const trapPhase = record.kind === "trap" ? devicePhase(TRAP_PHASES, visibleSteps) : undefined;
  const ambushPhase = record.kind === "ambush" ? devicePhase(AMBUSH_PHASES, visibleSteps) : undefined;
  const ritualPhase = record.kind === "ritual" ? devicePhase(RITUAL_PHASES, visibleSteps) : undefined;
  const obstaclePhase = record.kind === "obstacle" ? devicePhase(OBSTACLE_PHASES, visibleSteps) : undefined;
  const negotiationPhase = record.kind === "negotiation" ? devicePhase(NEGOTIATION_PHASES, visibleSteps) : undefined;
  // A finished room shows its outcome, it does not replay the answer of the device.
  if (enigmaPhase && !scene.complete) base.enigmaPhase = enigmaPhase;
  if (trapPhase) Object.assign(base, { trapPhase, trapSettled: scene.complete });
  if (ambushPhase && !scene.complete) base.ambushPhase = ambushPhase;
  if (ritualPhase) Object.assign(base, { ritualPhase, ritualSettled: scene.complete });
  if (obstaclePhase) Object.assign(base, { obstaclePhase, obstacleSettled: scene.complete });
  if (negotiationPhase) {
    Object.assign(base, { negotiationPhase, negotiationSettled: scene.complete, negotiationLoss: scene.rewards.some(({ kind }) => kind === "gold-loss") });
  }
  // What was hiding in the dark hits like the creatures with claws (CDI-120); nobody joins the scene.
  if (base.ambushPhase === "strike") {
    base.effects = base.effects.map((effect) => ({ ...effect, contact: { style: "claw" as const, creature: AMBUSH_CLAWS, delayMs: 0, reverse: false, pace: "normal" as const } }));
  }
  const hit = scene.activeStep?.type === `challenge.${record.kind}.consequence`;
  // A trap, an ambush or an obstacle hurts everybody at once: each number belongs to its own hero. So does the mana of a ritual.
  const everybody = record.kind === "trap" || record.kind === "ambush" || record.kind === "obstacle";
  if (record.kind !== "enigma") base.effects = base.effects.map((effect) => ({ ...effect, offset: 0 }));
  // Nobody fights a device: the group rests while the chosen hero walks up to it.
  base.actors = base.actors.map((actor) => {
    const source = scene.actors.find(({ id }) => id === actor.id);
    return {
      ...actor,
      visualPose: "neutral",
      visualKey: source ? actorVisualKey(source, "neutral") : actor.visualKey,
      standInVisualKey: undefined,
      ...(actor.active ? {
        standard: { ...actor.standard, xPercent: actor.standard.xPercent + 5 },
        zoomed: { ...actor.zoomed, xPercent: actor.zoomed.xPercent + 2 },
      } : {}),
      ...(actor.active || everybody ? { reaction: hit && record.kind !== "negotiation" ? "impact" as const : "none" as const } : {}),
    };
  });

  const outcome = scene.result === "victory"
    ? "Épreuve réussie"
    : scene.result === "defeat"
      ? "Épreuve échouée · progression maintenue"
      : null;
  const rewardDetails = revealedRewards(timeline, scene).map(rewardText);
  const waitingDetail = focus
    ? `${focus.name} relève l'épreuve`
    : announcedName(scene.activeStep?.summary) ?? (scene.activeStep?.summary || challengeLabels[record.kind]);
  const details = uniqueDetails([
    ...(outcome ? [outcome] : []),
    ...rewardDetails,
  ]);

  base.actionMode = scene.activeStep ? "neutral" : "entry";
  base.actionSummary = scene.activeStep?.summary || waitingDetail;
  base.environment = "challenge-chamber";
  base.result = null;
  base.nonCombat = record.kind;
  base.nonCombatOutcome = scene.result;
  base.nonCombatDetails = details.length > 0 ? details : [waitingDetail];
  return base;
}
