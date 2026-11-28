import { describe, expect, it } from "vitest";
import {
  describeAccountDangerActionBlockReason,
  describeMutationBlockReason,
} from "../../src/lib/canonicalMutationAccess";

const ready = { canonicalStateFailed: false, transportOnline: true, authoritativeReady: true, automationLeader: true };

describe("mutation block reason", () => {
  it("allows mutations when every condition holds", () => {
    expect(describeMutationBlockReason(ready)).toBeUndefined();
  });

  it("reports the most blocking condition first", () => {
    expect(describeMutationBlockReason({ ...ready, canonicalStateFailed: true, transportOnline: false }))
      .toBe("Sauvegarde incompatible : les mutations de jeu sont verrouillées.");
    expect(describeMutationBlockReason({ ...ready, transportOnline: false, authoritativeReady: false }))
      .toBe("Service indisponible : les actions canoniques sont verrouillées.");
    expect(describeMutationBlockReason({ ...ready, authoritativeReady: false, automationLeader: false }))
      .toBe("Chargement de l’état canonique en cours.");
    expect(describeMutationBlockReason({ ...ready, automationLeader: false }))
      .toBe("Mode observateur : prenez le contrôle pour agir.");
  });
});

describe("account danger action block reason", () => {
  const blocked = { available: false, browserOnline: true, transportOnline: true, authoritativeReady: true, automationLeader: true };

  it("has no reason when the actions are available", () => {
    expect(describeAccountDangerActionBlockReason({ ...blocked, available: true, browserOnline: false })).toBeUndefined();
  });

  it("reports the most blocking condition first", () => {
    expect(describeAccountDangerActionBlockReason({ ...blocked, browserOnline: false }))
      .toBe("Service indisponible : les actions de récupération sont verrouillées.");
    expect(describeAccountDangerActionBlockReason({ ...blocked, transportOnline: false, authoritativeReady: false }))
      .toBe("Service indisponible : les actions de récupération sont verrouillées.");
    expect(describeAccountDangerActionBlockReason({ ...blocked, authoritativeReady: false }))
      .toBe("Chargement de la session en cours.");
    expect(describeAccountDangerActionBlockReason({ ...blocked, automationLeader: false }))
      .toBe("Mode observateur : prenez le contrôle pour gérer le royaume.");
  });
});
