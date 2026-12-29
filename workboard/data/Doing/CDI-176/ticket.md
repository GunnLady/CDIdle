---
id: CDI-176
title: Laisser le joueur choisir la vocation qu'on lui a proposée
status: Doing
area: gameplay
priority: P1
size: S
risk: medium
source: Demande utilisateur du 30 décembre 2026 - bug trouvé par la simulation de partie complète
depends_on: []
blocks: []
github_issue: null
related_docs: ["shared/domain/hero-progression.ts", "shared/domain/authoritative-dungeon.ts", "supabase/functions/game-api/state-migrations.ts", "docs/architecture/hero-domain.md", "docs/development/canonical-state-migrations.md"]
---

# CDI-176 — Laisser le joueur choisir la vocation qu'on lui a proposée

## Objectif

Une vocation proposée au joueur attend toujours sa réponse.

## Resultat utilisateur

Le choix reste au joueur, et la fenêtre de vocation ne revient plus avec une réponse impossible.

## Contexte

Un Novice de niveau 10 hésite entre deux vocations : le jeu pose la question pour le retour en ville. S'il gagne un niveau avant de rentrer et qu'une seule vocation ressort, le jeu la donnait sans demander et laissait la question. Le serveur refusait ensuite toute réponse.

## Perimetre autorise

Progression des héros en donjon, lecture des sauvegardes, tests et documentation liés.

## Hors perimetre

- Le calcul des affinités et la fenêtre de 1 %.
- La vocation automatique quand une seule ressort dès le départ.
- L'apparence de la fenêtre.

## Contrat d'implementation

Un héros qui a déjà une question en attente gagne ses niveaux sans changer de classe. À la lecture d'une sauvegarde, une question dont le héros a déjà changé de classe est retirée.

## Dependances

Aucune.

## Criteres d'acceptation

- [x] Un héros en attente reste Novice quand il gagne un niveau, avec les mêmes propositions.
- [x] Le choix est accepté au retour en ville.
- [x] Une sauvegarde avec une question restée en trop est réparée à la lecture.
- [x] La vocation automatique sans hésitation ne change pas.

## Tests

`utils.test.ts`, `stateMigrations.test.ts`, `authoritativeDungeonGolden.test.ts` ; parties simulées qui échouaient.

## Validation manuelle

L'utilisateur juge en jeu.

## Preservation

Niveaux, équipement, classe déjà acquise et version de l'état sauvegardé.

## Risques

Un héros déjà changé sans demander garde sa classe : son choix perdu n'est pas rendu.

## Handoff

Règle dans `applyHeroProgression` (`awaitingVocation`) ; réparation dans `migrateCanonicalState`, sans nouvelle version d'état.
