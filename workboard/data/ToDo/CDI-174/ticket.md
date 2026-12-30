---
id: CDI-174
title: Rendre la fabrication de la Forge utile assez tôt
status: ToDo
area: gameplay
priority: P2
size: M
risk: medium
source: Demande utilisateur du 29 décembre 2026 - la fabrication donne rarement un objet utile à temps
depends_on: []
blocks: []
github_issue: null
related_docs: ["shared/data/forge-progression.ts", "tests/helpers/forgeProgressionCandidate.ts", "tests/helpers/simulatedPlayer.ts", "scripts/run-forge-progression-shards.mjs", "docs/architecture/forge-domain.md"]
---

# CDI-174 — Rendre la fabrication de la Forge utile assez tôt

## Objectif

Fabriquer un objet qui améliore l'équipe dès le début de chaque tranche de niveaux.

## Resultat utilisateur

La Forge vaut son prix : ce qu'elle fabrique sert tout de suite.

## Contexte

Mesure de `test:forge-progression` après CDI-171, sur 12 parties complètes :

| Niveaux | Forge achetée (exploration médiane) | Objet utile assez tôt | Cible |
|---|---:|---:|---:|
| 1–5 | 481 | 8 % | 80 % |
| 6–10 | 677 | 50 % | 90 % |
| 11–15 | 927 | 33 % | 90 % |
| 16–20 | 1 427 | 42 % | 90 % |
| 21–25 | 2 427 | 67 % | 90 % |

La première Forge arrive vers la fin de l'étage 10, donc après les niveaux 1 à 5. On ne sait pas encore si le défaut existait avant CDI-171, ni s'il vient du jeu ou de la stratégie du joueur simulé.

## Perimetre autorise

Accès, coûts et recettes de la Forge ; stratégie de fabrication du joueur simulé ; cibles du contrôle ; documentation liée.

## Hors perimetre

- Les Forges 6 à 8 (CDI-172).
- L'équilibrage des monstres, de l'XP et des défis.
- L'apparence de la page Forge.

## Contrat d'implementation

Mesurer d'abord la version d'avant CDI-171 (commit `eec57af`) avec les mêmes parties, puis trouver la cause : accès tardif, plans, matériaux, puissance des objets ou stratégie simulée. Présenter le constat avant de changer le jeu. Ne pas baisser une cible seulement pour faire passer le contrôle.

## Dependances

Aucune.

## Criteres d'acceptation

- [ ] On sait si le défaut date d'avant CDI-171 et d'où il vient.
- [ ] `test:forge-progression` passe avec des cibles justifiées.
- [ ] Le Roi des Rats tombe toujours vers le niveau 23 à 25.

## Tests

`test:forge-progression`, `test:xp-tier1`, tests de la Forge, types, lint.

## Validation manuelle

L'utilisateur fabrique un objet avec une équipe récente et juge s'il est utile.

## Preservation

Objets, plans, matériaux et niveaux de Forge déjà acquis.

## Risques

Une Forge trop généreuse rendrait les coffres inutiles.

## Handoff

Commencer par la mesure de comparaison.
