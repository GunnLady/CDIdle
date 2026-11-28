export function canMutateCanonicalState(options: {
  online: boolean;
  authoritativeReady: boolean;
  automationLeader: boolean;
}): boolean {
  return options.online && options.authoritativeReady && options.automationLeader;
}

export function canUseAccountDangerActions(options: {
  browserOnline: boolean;
  transportOnline: boolean;
  authoritativeReady: boolean;
  automationLeader: boolean;
  canonicalStateFailed: boolean;
}): boolean {
  if (!options.browserOnline || !options.authoritativeReady) return false;
  if (options.canonicalStateFailed) return true;
  return options.transportOnline && options.automationLeader;
}

export function describeMutationBlockReason(options: {
  canonicalStateFailed: boolean;
  transportOnline: boolean;
  authoritativeReady: boolean;
  automationLeader: boolean;
}): string | undefined {
  if (options.canonicalStateFailed) return "Sauvegarde incompatible : les mutations de jeu sont verrouillées.";
  if (!options.transportOnline) return "Service indisponible : les actions canoniques sont verrouillées.";
  if (!options.authoritativeReady) return "Chargement de l’état canonique en cours.";
  if (!options.automationLeader) return "Mode observateur : prenez le contrôle pour agir.";
  return undefined;
}

export function describeAccountDangerActionBlockReason(options: {
  available: boolean;
  browserOnline: boolean;
  transportOnline: boolean;
  authoritativeReady: boolean;
  automationLeader: boolean;
}): string | undefined {
  if (options.available) return undefined;
  if (!options.browserOnline || !options.transportOnline) {
    return "Service indisponible : les actions de récupération sont verrouillées.";
  }
  if (!options.authoritativeReady) return "Chargement de la session en cours.";
  if (!options.automationLeader) return "Mode observateur : prenez le contrôle pour gérer le royaume.";
  return undefined;
}
