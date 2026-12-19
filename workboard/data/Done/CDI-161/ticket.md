---
id: CDI-161
title: Montrer le gain de niveau après un combat
status: Done
area: frontend
priority: P2
size: S
risk: low
source: Retour utilisateur du 20 décembre 2026 sur le combat complet de CDI-135 - le halo ne ressemble pas à un gain de niveau
depends_on: ["CDI-127"]
blocks: ["CDI-135"]
github_issue: null
related_docs: ["src/components/dungeon/LevelUp.tsx","docs/development/dungeon-2d-combat-effects.md","tests/unit/combatCoverage.test.ts"]
---

# CDI-161 — Montrer le gain de niveau après un combat

## Objectif

Reconnaître un gain de niveau au premier regard, à la fin du combat.

## Resultat utilisateur

Le héros qui gagne un niveau est mis en avant, avec son nouveau niveau au-dessus de la tête.

## Contexte

Le gain de niveau reprenait par accident le contour doré du personnage actif, moins d'une demi-seconde et sans texte.
CDI-135 interdit d'implémenter une famille oubliée dans son propre périmètre.

## Perimetre autorise

Projection du niveau atteint, durée de cette étape, rendu dans la scène, tests et documentation.

## Hors perimetre

- Règles de progression, XP, statistiques et changement de classe.

## Contrat d'implementation

- Niveau lu dans le champ structuré de l'événement ; rendu limité à la présentation.

## Dependances

- CDI-127.

## Criteres d'acceptation

- [x] Un héros à la fois, 2 000 ms chacun, devant le voile du résultat.
- [x] Niveau exact du résolveur ; rien pour une ancienne trace qui ne le donne pas.
- [x] Texte conservé sans animation.
- [x] Trois versions comparées dans la vraie scène ; version B choisie par l'utilisateur.

## Tests

`tests/unit/combatCoverage.test.ts`, `tests/components/DungeonCombatScene.test.tsx` et tests navigateur de mise en page.

## Validation manuelle

Revue `status-effects=full` du harness de donjon, après « Victoire ».

## Preservation

- Cadence du combat, récompenses et journal inchangés.

## Risques

- Quatre gains de niveau à la suite allongent la fin du combat d'environ cinq secondes.

## Handoff

- Versions écartées : traits de lumière montants (A) et colonne de lumière (C).
- L'utilisateur a choisi B, l'éclat derrière le héros.
