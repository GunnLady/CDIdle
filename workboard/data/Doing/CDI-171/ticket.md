---
id: CDI-171
title: Amener le mode normal du donjon au niveau 23-25
status: Doing
area: gameplay
priority: P1
size: M
risk: medium
source: Demande utilisateur du 29 décembre 2026 - le mode normal doit s'arrêter entre les niveaux 20 et 25, avant un mode difficile et un nouveau donjon
depends_on: []
blocks: ["CDI-172", "CDI-173"]
github_issue: null
related_docs: ["shared/domain/dungeon-progression.ts", "shared/domain/dungeon-challenges.ts", "docs/architecture/dungeon-progression.md", "docs/development/hero-xp-progression-simulation.md"]
---

# CDI-171 — Amener le mode normal du donjon au niveau 23-25

## Objectif

Le Roi des Rats tombe vers le niveau 24, en une dizaine d'heures, au lieu du niveau 34.

## Resultat utilisateur

Le mode normal est une première aventure complète ; les niveaux suivants restent à gagner ailleurs.

## Contexte

La simulation de CDI-169 montre le niveau 25 dès l'étage 30 et le niveau 34 au Roi. Baisser l'XP seule ne suffit pas : les groupes refont des étages jusqu'à être assez forts.

## Perimetre autorise

Monstres, boss, XP, défis, butin des coffres et étages de Forge du mode normal ; tests, combats de revue et documentation liés.

## Hors perimetre

- Le mode difficile (CDI-172) et le nouveau donjon (CDI-173).
- L'or, les seuils de niveau et le nombre de salles.
- Les héros et objets déjà gagnés : ils sont conservés.

## Contrat d'implementation

Seules les tables partagées changent. L'équipement du Roi se porte dès le niveau 25 et se fabrique à la Forge 5 ; le niveau enregistré des exemplaires ne change pas, donc aucune migration.

## Dependances

CDI-169 pour mesurer, CDI-170 pour qu'aucun groupe ne reste bloqué.

## Criteres d'acceptation

- [x] Le Roi des Rats est battu vers le niveau 23 à 25 par les deux joueurs types.
- [x] L'XP augmente à chaque étage.
- [x] Les défis réussissent environ deux fois sur trois.
- [x] La Forge 5 est accessible ; les Forges 6 à 8 annoncent le mode difficile.
- [x] L'équipement du Roi est portable quand le Roi tombe.
- [ ] L'utilisateur valide la difficulté en jeu.

## Tests

Tests unitaires, simulations, `test:xp-tier1`, `test:forge-progression`, types, lint, build.

## Validation manuelle

Jouer quelques étages après le 10 avec un groupe récent.

## Preservation

Les étages 1 à 10 gardent monstres, XP et butin ; seuls leurs défis montent un peu.

## Risques

Un groupe déjà haut niveau trouve le mode normal facile. Après le Roi, il reste peu à gagner tant que CDI-172 n'existe pas.

## Handoff

- 48 parties complètes : Roi des Rats battu au niveau 24 en médiane, en 10,1 h (optimisé) et 10,7 h (moyen).
- `test:xp-tier1` passe ; `test:forge-progression` échoue encore sur la fabrication, trop tardive pour être utile. À trancher à part.
- Reste la validation en jeu par l'utilisateur.
