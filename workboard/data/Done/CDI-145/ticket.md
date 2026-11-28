---
id: CDI-145
title: Refaire les bases Pugiliste selon l’étalon CDIdle
status: Done
area: ui
priority: P1
size: L
risk: medium
source: Validation utilisateur du 13 septembre 2026 - toutes les classes héros à refaire selon l’étalon CDIdle
depends_on: ["CDI-117","CDI-136"]
blocks: ["CDI-119","CDI-125","CDI-134","CDI-135","CDI-157"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-sprite-audit.md","docs/development/sessions/session-2026-09-18-cdi-145-pugilist-sprites-handoff.md","assets/design/hero-sprites/cdi-145/pugilist-identities-and-inspirations.md","assets/design/hero-sprites/cdi-145/handoff.md","assets/design/hero-sprites/human-tier1-class-spritesheets-v1.prompt.md","scripts/assets/prepare-cdi-145-pugilist-assets.ps1","src/assets/pugilistCdi145Portraits.ts","src/assets/heroSpriteSheets.ts","src/domain/heroPortrait.ts","src/assets/heroPortraitAssets.ts","AGENTS.md"]
---

# CDI-145 — Refaire les bases Pugiliste selon l’étalon CDIdle

## Objectif

Remplacer les deux planches Pugiliste par des bases de meilleure qualité et mieux proportionnées, cohérentes avec l’étalon humanoïde CDIdle confirmé.

## Resultat utilisateur

Les vingt identités Pugiliste, dix hommes et dix femmes, proposent des tenues, carnations, coupes, couleurs de cheveux et particularités variées, avec la qualité et la présence des références validées.

## Contexte

CDI-117 classe les dix classes historiques à refaire. Les bases Novice validées issues de CDI-136 s’ajoutent aux cinq références humanoïdes confirmées. Ce ticket reste borné à une classe : deux planches de dix variantes, réattribution stable des anciens index, détourage, intégration et validation. Il couvre uniquement les poses neutres ; les poses de combat et d’action ont leurs propres tickets.

Ressources historiques : `src/assets/images/hero-sprites/tier1/human-tier1-pugilist-male-v1.png` et `src/assets/images/hero-sprites/tier1/human-tier1-pugilist-female-v1.png`.

## Perimetre autorise

- Refaire les bases neutres masculine et féminine Pugiliste, dix variantes chacune.
- Préserver pour chaque case l’idée de tenue, la carnation, la coupe, la couleur de cheveux et les signes distinctifs ; adapter dessin, volumes, proportions, contours, matières et éclairage aux références.
- Conserver une diversité forte sur les vingt nouvelles identités. Les armes ou accessoires peuvent varier entre sprites d’une même classe, mais ne suivent jamais l’équipement réel.
- Produire sur fond monochrome éloigné des couleurs du personnage, détourer hors runtime et livrer un alpha propre avec cadrage, boîte visible, pieds et pivot homogènes.
- Intégrer les nouvelles bases dans les surfaces existantes et mesurer poids, taille visible et coût de chargement.

## Hors perimetre

- Rupture de compatibilité des anciennes clés ou réattribution instable d’une sauvegarde.
- Déclinaison selon l’arme réellement équipée.
- Cycle de marche, animation complexe ou poses de compétences ; celles-ci viennent après validation des bases et seulement si un mouvement simple ne suffit pas.
- Refonte d’une autre classe ou d’un monstre.
- Nouveau gameplay, déploiement ou refactor du système de portraits sans nécessité démontrée.

## Contrat d'implementation

- Utiliser comme références `chamberlain-blade-v3.png`, `deep-chamberlain-v3.png`, `deep-alchemist-v2.png`, `barricade-blade-v1.png` et `outcast-standard-bearer-v1.png`, puis les bases Novice validées de CDI-136.
- Commencer par une petite planche pilote d’identités contrastées ; obtenir le verdict utilisateur avant la production des vingt variantes.
- Maintenir une table de réattribution stable des index historiques 0–19 vers les nouvelles variantes 0–9 du même genre ; aucune correspondance visuelle individuelle avec les quarante anciennes identités n’est requise.
- Vérifier alpha réel sur fonds clair/sombre, faux fond, franges, transparence du personnage, armes/accessoires coupés et éléments isolés.
- Normaliser taille alpha visible, pieds et pivot afin d’éviter les sauts de taille et le flottement en scène.
- Réutiliser le chargement actuel si son coût reste raisonnable ; justifier et tester toute modification de pipeline.
- Garder les règles métier dans le domaine partagé ; aucune classe, arme équipée ou statistique ne se déduit de l’image.

## Dependances

- CDI-117 : étalon, verdict et inventaire.
- CDI-136 : bases Novice validées ajoutées aux références.

## Criteres d'acceptation

- [x] Une planche pilote d’identités contrastées est validée par l’utilisateur avant la série.
- [x] Dix hommes et dix femmes Pugiliste sont validés, avec une réattribution stable des index historiques 0–19 vers 0–9 pour le même genre.
- [x] Qualité, proportions, détail, contours, matières et lumière correspondent aux références sans uniformiser corps ou visages.
- [x] Les exports ont un alpha réel propre, une taille visible et des pivots cohérents ; aucun faux fond, frange, détail isolé ou personnage translucide.
- [x] Les vingt variantes se chargent par les clés compatibles dans les écrans concernés, sans refléter l’équipement réel.
- [x] Poids froid/cache et mémoire décodée sont mesurés ; le budget est respecté ou sa révision demandée avant généralisation.
- [x] L’utilisateur valide les bases en planche puis dans une scène PC représentative ; les poses d’action restent distinctes.

## Preuves de clôture — 18 septembre 2026

- Vingt sources validées et vingt exports alpha `341 × 692` archivés ; les
  planches homme et femme sur fonds clair/sombre ont été validées par
  l’utilisateur.
- Les anciennes clés `0–19` se replient de façon stable vers `0–9` pour le même
  genre ; les vingt Pugilistes chargent sur les cinq pages du vrai cinéma PC,
  validées par l’utilisateur.
- Les boîtes visibles mesurent `623 px` pour les hommes et `595–596 px` pour les
  femmes, se terminent à `y = 673` et restent centrées entre `x = 169,5` et
  `x = 170`.
- Le script de préparation reproduit les vingt exports bit pour bit : `20/20`
  SHA-256 identiques.
- `npm.cmd run check:dungeon-visuals` : succès ; poids total
  `5 407 431 octets`, quatre plus lourds `1 180 161 octets`, mémoire décodée
  `943 888 octets` par sprite et `3 775 552 octets` pour quatre.
- Tests portraits/visuels : `36/36` ; Playwright ciblé : `1/1` ; typecheck,
  lint, build et contrôle bundle réussis.
- Bundle JavaScript gzip : `258 773 octets` ; plus gros chunk
  `118 347 octets`, sous les plafonds configurés.

## Correction M06 — 29 septembre 2026

- Neutre corrigé validé par l’utilisateur : superposition de la chemise rouge
  et des pans ivoire, sans faux raccord entre les couches du torse.
- Source stable remplacée par `exec-402661b3-067b-4a1e-bb21-843f52f776e2.png` ;
  export M06 et trois planches masculines régénérés avec le script existant.
  Les 19 autres exports restent identiques par SHA-256.
- Format `341 × 692`, pieds et pivot contrôlés ; clés `Pugiliste_Male_5` et
  `Pugiliste_Male_15` conservées. Aucun code métier ni résolveur modifié.
- Contrôle d’assets et 48 tests portraits/visuels réussis. Total des vingt
  exports : `5 398 267 octets` ; quatre plus lourds : `1 180 161 octets`.
- Build réussi ; JavaScript gzip `262 098 / 262 144 octets`.
- La garde M06 reste à corriger et valider dans CDI-157.

## Tests

- Étendre les contrôles de manifeste/extraction sur les deux ressources, vingt variantes et la compatibilité des anciens index.
- Vérifier dimensions, alpha, boîte visible, pivots et correspondance stable des clés.
- Tests ciblés des portraits/visuels, puis `npm.cmd run check:dungeon-visuals`, `npm.cmd run typecheck`, `npm.cmd run lint -- --quiet`, `npm.cmd run build`, `npm.cmd run check:bundle` et `npm.cmd run board:validate`.
- Après validation de l’écran, exécuter la suite navigateur PC ciblée ; ne pas déclarer les poses ou autres classes couvertes.

## Validation manuelle

L’utilisateur a validé le pilote, les vingt bases, les deux planches complètes
sur fonds clair/sombre et les cinq pages du vrai cinéma PC le 18 septembre 2026.

## Preservation

- Conserver vingt identités diverses et la compatibilité déterministe des anciennes clés, sans promettre de préserver individuellement les quarante anciens visuels.
- Arme propre au sprite, variable dans une classe, sans relation avec l’équipement réel.
- Conserver compositions et placements validés hors ajustement nécessaire au nouveau pivot.
- Autorité serveur, RNG, progression, ressources et cadence inchangées.
- Autonomie technique/Git du chantier selon AGENTS.md ; validation visuelle par l’utilisateur. Zéro déploiement sans contre-ordre explicite.

## Risques

- Une production en série dérive les visages, tenues ou carnations malgré une qualité supérieure.
- Les nouvelles proportions changent l’échelle en scène ou décalent pieds, nom et jauges.
- Une planche lourde ou un détourage runtime augmente fortement chargement et mémoire.

## Handoff

Fournir références/prompts versionnés, table de réattribution 0–19 → 0–9, vingt sources/exports, poids et mesures, comparaisons, tests et verdicts utilisateur. Aucune pose de combat ou d’action n’est déclarée validée par ce lot.
