---
id: CDI-159
title: Produire les revues de combat avec le résolveur autoritaire
status: Done
area: testing
priority: P1
size: M
risk: medium
source: Demande utilisateur du 19 décembre 2026 - vérifier que les revues utilisent le résolveur autoritaire
depends_on: ["CDI-126"]
blocks: []
github_issue: null
related_docs: ["tests/browser/fixtures/intentRecord.ts","tests/browser/fixtures/serverStatusEffectsRecord.ts","tests/browser/fixtures/dungeonHarness.tsx","shared/domain/authoritative-dungeon.ts","docs/development/dungeon-2d-combat-effects.md"]
---

# CDI-159 — Produire les revues de combat avec le résolveur autoritaire

## Objectif

Remplacer les combats écrits à la main des revues par des combats produits par
le résolveur du jeu, et empêcher qu'une revue contredise ses règles.

## Resultat utilisateur

Aucun effet joueur direct : ce que l'utilisateur valide dans une revue est ce
que le jeu joue réellement (qui agit, quand, combien de fois).

## Contexte

Audit du 19 décembre 2026. Seules les revues `intents` et `server`, et le test
de Double entaille létale, utilisent le résolveur. Écarts mesurés ailleurs, en
plus de l'absence générale des événements `enemy.intent` :

| Revue | Écart |
| --- | --- |
| `elementalRecord` | ennemis absents du round 1, ordre des héros faux |
| `deviceRecord` | ennemis qui n'attaquent jamais, ordre des héros faux |
| `sacredNatureRecord` | un acteur agit deux fois par round, tours manquants |
| `shotRecord` | ordre des héros faux |
| `supportRecipesRecord` | troisième rat absent, tours manquants |
| `creatureRecord` | héros inactifs, créatures qui agissent deux fois, maître du molosse absent |
| `contactFamiliesRecord`, `pugilistPilotRecord` | rôles des rats faux ; un héros agit après les ennemis (contact) |
| `crewRecord` | un seul round où les héros agissent plusieurs fois |

Les combats généraux écrits dans `dungeonHarness.tsx` sont aussi faits à la
main. Trésor, repos et épreuves n'ont pas été comparés au résolveur.

Faisabilité mesurée : le résolveur produit les 30 formations et toutes les
compétences actives. Les dégâts et soins y gardent leur rendu ; celui des buffs
et debuffs reste à vérifier. Trois compétences exigent une équipe adaptée :
`provocation` (allié sur le point de mourir), `holy_mark` et `static_trap`
(alliés qui profitent de la vulnérabilité).

## Perimetre autorise

- Un constructeur commun de combats réels (étage, salle, graine, équipe), tiré
  de `intentRecord.ts` et `serverStatusEffectsRecord.ts`.
- Remplacement des revues du tableau et adaptation de leurs tests.
- Un test qui vérifie sur chaque revue de combat : intentions annoncées,
  formation réelle, ordre des tours, une action par acteur et par round.
- Comparaison des scènes trésor, repos et épreuves avec le résolveur.

## Hors perimetre

- Règles du combat, tactique des héros, RNG et rendu des effets.
- Petits cas écrits à la main des tests unitaires (traces anciennes,
  incomplètes ou limites), volontairement hors règles.

## Contrat d'implementation

- Le résolveur est appelé tel quel ; aucune trace n'est retouchée après coup.
- Graine, étage et équipe fixes ; un combat qui ne montre plus l'action
  attendue fait échouer un test.
- Supprimer les fixtures manuelles devenues inutiles après recherche d'usages.

## Dependances

- CDI-126 : premier lot de revues réelles.

## Criteres d'acceptation

- [x] Chaque revue de combat du tableau vient du résolveur.
- [x] Chaque effet validé (CDI-118 à CDI-125) reste visible dans une revue.
- [x] Le test des règles de tour échoue sur une trace qui contredit le résolveur.
- [x] Les écarts éventuels de trésor, repos et épreuves sont consignés.

## Tests

`npm.cmd test -- --run`, `npm.cmd run typecheck`, `npm.cmd run lint -- --quiet`,
`npm.cmd run test:layout-browser -- dungeonCombat dungeonContact`,
`npm.cmd run board:validate`.

## Validation manuelle

L'utilisateur relit les effets dans les combats réels, au rythme du jeu.

## Preservation

- Rendus déjà validés inchangés.
- Couverture conservée : critiques, esquives, coups létaux, multi-cibles.

## Risques

- Combats réels plus longs : garder des tests navigateur courts.
- Un réglage d'équilibrage peut changer un combat : l'échec doit nommer la
  revue et l'action manquante.

## Handoff

Liste des revues converties, graines retenues, fixtures supprimées et verdict
de l'utilisateur.

### Clôture au 19 décembre 2026

- Les revues `contact`, `pugilist`, `shots`, `elements`, `devices`, `sacred`, `support`, `creatures` et
  `intents` sont 27 combats du résolveur (`reviewFights.ts`). Sept fixtures écrites à la main sont supprimées.
- `turnRules.ts` et `reviewFights.test.ts` vérifient formation, intentions, ordre des tours et effets annoncés.
- `contactFamiliesRecord`, `pugilistPilotRecord` et `crewRecord` restent écrits à la main comme bancs de
  mesure ou d'affichage, et le disent en tête de fichier : leurs tests lisent des délais d'animation exacts.
- Hors combat, comparé au résolveur (`dungeonHarness.tsx`, non corrigé) :
  - repos : conforme (20 % des PV et PM, relèvement) ;
  - trésor : annonce un objet mais donne de l'or sans objet ; le jeu donne l'un ou l'autre, plus un matériau ;
  - épreuves : un échec affiche 4 + 18 pour une difficulté de 20, qui serait une réussite ; pertes de PV fixes
    (3) au lieu de 5 % ou 3 % des PV actuels ; réussite d'énigme ou de rituel à +4 PM au lieu d'au moins +15.
    À traiter avec CDI-129 à CDI-134.
- L'utilisateur n'a pas souhaité de relecture visuelle supplémentaire : clôture sur les contrôles automatiques.
  Les rendus déjà validés n'ont pas changé ; aucun code applicatif n'est modifié.

Contrôles : typecheck, lint, déterminisme, secrets, journaux, migrations, visuels du donjon, workboard, build et bundle
sans erreur ; 1 272 tests unitaires et seuils de couverture atteints ; 155 tests navigateur de mise en page réussis, y
compris les quatre en échec à la clôture de CDI-126, sans correction de leur part : ils restent instables (CDI-158).
Le test navigateur avec Supabase local réussit.
