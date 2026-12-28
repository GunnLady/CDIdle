import type { CanonicalDungeonEncounterRecord } from "../../shared/contracts/authoritative";
import { createDungeonChallengeSceneView } from "./dungeonChallengeScene";
import { actorVisualKey, createDungeonCombatSceneView, type DungeonCombatSceneView } from "./dungeonCombatScene";
import { getDungeonNonCombatSceneSlot } from "./dungeonSceneLayout";
import type { EncounterSceneReward, EncounterSceneState, EncounterSceneTimeline } from "./encounterSceneProjection";

function rewardText(reward: EncounterSceneReward): string {
  if (reward.kind === "empty") return "Coffre vide";
  if (reward.kind === "gold") return `+${reward.amount} or`;
  const name = reward.name ?? reward.contentId ?? reward.kind;
  return reward.kind === "blueprint" ? `Plan · ${name}` : `${name} ×${reward.amount}`;
}

export function createDungeonNonCombatSceneView(
  record: CanonicalDungeonEncounterRecord,
  timeline: EncounterSceneTimeline,
  scene: EncounterSceneState,
): DungeonCombatSceneView | null {
  const challenge = createDungeonChallengeSceneView(record, timeline, scene);
  if (challenge) return challenge;
  const kind = record.kind;
  if (kind !== "treasure" && kind !== "rest") return null;
  const activeStep = kind === "rest"
    ? timeline.steps.slice(0, scene.visibleCount).find((step) => step.type === "party.restored") ?? scene.activeStep
    : scene.activeStep;
  const base = createDungeonCombatSceneView({ ...scene, activeStep, complete: false });
  const details = kind === "treasure" ? scene.rewards.map(rewardText) : [];
  const recoveryDetails = base.actors.flatMap((actor) => {
    const effects = base.effects.filter((effect) => effect.targetActorId === actor.id);
    return effects.length > 0 ? [`${actor.name} : ${effects.map((effect) => effect.label).join(", ")}`] : [];
  });
  const actionSummary = kind === "treasure"
    ? details.join(" • ") || "Trésor"
    : recoveryDetails.length > 0 ? `Repos terminé. ${recoveryDetails.join(" ; ")}.` : "Repos";

  base.actionSummary = actionSummary;
  base.environment = record.dungeonId !== "undercity"
    ? "fallback"
    : kind === "treasure" ? "treasure-vault" : "rest-chamber";
  // Nobody is on guard around a chest or a fire (CDI-134).
  base.actors = base.actors.map((guarded, index) => {
    const source = scene.actors.find(({ id }) => id === guarded.id);
    const actor = {
      ...guarded,
      visualPose: "neutral" as const,
      visualKey: source ? actorVisualKey(source, "neutral") : guarded.visualKey,
      standInVisualKey: undefined,
    };
    const standard = getDungeonNonCombatSceneSlot(kind, index, "standard");
    const zoomed = getDungeonNonCombatSceneSlot(kind, index, "zoomed");
    return standard && zoomed ? { ...actor, standard, zoomed } : actor;
  });
  base.nonCombat = kind;
  if (kind === "treasure") base.treasureGold = record.transcript.some((event) => event.type === "reward.gold" && Number(event.gold) > 0);
  base.nonCombatDetails = kind === "treasure"
    ? details.length ? details : [actionSummary]
    : [base.effects.length > 0 ? "Repos terminé" : "Repos"];
  return base;
}
