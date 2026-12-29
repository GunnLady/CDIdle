---
id: CDI-170
title: Ne plus bloquer l'expédition quand un héros est tombé avant la dernière salle
status: Done
area: gameplay
priority: P1
size: S
risk: medium
source: Demande utilisateur du 29 décembre 2026 - bug trouvé par la simulation de partie complète
depends_on: []
blocks: []
github_issue: null
related_docs: ["shared/domain/undercity-progression.ts","supabase/functions/game-api/dungeon-authority.ts","docs/development/dungeon-segment-ko-milestone-plan.md","tests/simulation/dungeonSegmentHarness.test.ts"]
---

# CDI-170 — Ne plus bloquer l'expédition quand un héros est tombé avant la dernière salle

## Objectif

L'équipe continue à l'étage suivant même si un héros est à terre.

## Resultat utilisateur

Plus de retraite forcée ni d'étages perdus après un étage pourtant gagné.

## Contexte

Un héros tombé avant la dernière salle n'a pas l'étage. Le serveur refusait alors l'étage suivant à toute l'équipe : seule la retraite en sortait. Sur 36 parties simulées, 18 ont été bloquées au moins une fois.

## Perimetre autorise

Limite d'étage du serveur et crédit d'étage personnel.

## Hors perimetre

Équilibrage, récompenses et choix de jalon.

## Contrat d'implementation

La progression personnelle limite l'étage de départ, jamais un segment en cours. Un héros en retard reçoit l'étage dont il gagne la dernière salle.

## Dependances

Aucune.

## Criteres d'acceptation

- [x] L'expédition continue après un étage gagné avec un héros à terre.
- [x] Le héros rattrape son retard à la prochaine dernière salle gagnée avec lui.
- [x] L'état sauvegardé reste valide et la limite de départ ne change pas.

## Tests

Scénario ajouté à `dungeonSegmentHarness.test.ts`, qui échoue sans la correction ; parties complètes simulées.

## Validation manuelle

L'utilisateur juge en jeu.

## Preservation

Règles du plan `dungeon-segment-ko-milestone-plan.md`, dont l'absence de crédit pour un étage manqué.

## Risques

Un héros peut sauter la récompense personnelle d'un palier manqué ; il peut rejouer cet étage pour l'obtenir.

## Handoff

Correction dans `undercity-progression.ts` et `dungeon-authority.ts`. Aucune migration. Une expédition déjà bloquée repart sans rien faire.
