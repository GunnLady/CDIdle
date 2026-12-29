---
id: CDI-164
title: Rendre la page Coffre facile à lire et à utiliser
status: Done
area: frontend
priority: P1
size: L
risk: medium
source: Demande utilisateur du 28 décembre 2026 - la page Coffre est difficile à lire et à utiliser
depends_on: []
blocks: []
github_issue: null
related_docs: ["src/components/storage/StoragePage.tsx","src/components/storage/StorageToolbar.tsx","src/components/storage/StorageItemList.tsx","src/components/storage/StorageItemDetail.tsx","src/domain/storagePresentation.ts","src/domain/heroEquipmentPresentation.ts","tests/browser/storagePage.responsive.browser.spec.ts"]
---

# CDI-164 — Rendre la page Coffre facile à lire et à utiliser

## Objectif

Répondre d'un coup d'œil à trois questions : qu'est-ce que j'ai, qu'est-ce qui améliore mes héros, de quoi puis-je me
débarrasser ?

## Resultat utilisateur

Le joueur voit ses objets dès l'ouverture, repère ceux qui améliorent un héros, équipe sans chercher le bouton et
recycle plusieurs objets à la fois.

## Contexte

Mesuré le 28 décembre 2026 sur la vraie page, dans le cadre du jeu, avec 57 objets et 4 héros :

| Constat | Mesure |
|---|---|
| Aucun objet entièrement visible à l'ouverture | première carte à 826 px sur 1080, à 754 px sur 768, à 1207 px sur 844 (mobile) |
| Liste trop longue | carte de 276 px ; 5 569 px à faire défiler en 1920, 7 781 px en 1366, 14 361 px sur mobile |
| Défilements imbriqués | la page, la réserve de forge et la liste défilent chacune de leur côté |
| Texte trop petit | 662 textes de l'inventaire sur 835 sont en 9 px |
| Réserve de forge coupée | 52 px visibles sur 239 : les quantités sont tronquées |
| Filtres illisibles | « Tous l », « Toute », « Crois » : les libellés sont coupés, même en 1920 |
| « Équiper » n'équipe pas | sur la carte, il sélectionne seulement ; le vrai bouton est à 1 610 px sur un écran de 1080 |
| Trop de boutons | 171 dans l'inventaire, dont « Équiper » et « Recycler » répétés sur chaque carte |
| Aucun repère de choix | rien n'indique si un objet est meilleur que l'équipement porté avant d'avoir choisi l'objet puis le héros |
| Rareté peu visible | même couleur dorée pour toutes les raretés |
| Libellés non traduits | certaines résistances s’affichent « windResistance » dans le détail d’un objet |
| Tri du ménage objet par objet | un recyclage et une confirmation par objet, aucun moyen de protéger un objet |

Sur mobile, le panneau des héros commence après toute la liste, à 15 616 px.

## Recherche

- Une liste bien triée est plus rapide qu'une grille pour comparer ; afficher l'écart avec l'équipement porté et ne
  jamais laisser le joueur calculer ; quatre à six catégories au plus
  ([StraySpark](https://www.strayspark.studio/blog/inventory-crafting-system-players-enjoy)).
- Lignes avec statistiques alignées en colonnes, flèches vertes et rouges, tri et filtres utiles dès 30 à 40 objets,
  détail en bas de l'écran sur mobile ([Abratabia](https://abratabia.com/game-ui-design/inventory-ui.php)).
- Diablo 4 : des joueurs se plaignent que toutes les lignes aient la même taille, sans rien qui attire l'œil, et que les
  pertes soient cachées en bas
  ([forum Blizzard](https://us.forums.blizzard.com/en/d4/t/comparing-items-and-clearing-inventory-is-overwhelming/71184)).
- Diablo 4 : marquer des objets à jeter puis tout recycler d'un coup
  ([VideoGamer](https://www.videogamer.com/guides/diablo-4-how-to-salvage-gear/)) ; les favoris sont protégés
  ([Dot Esports](https://dotesports.com/diablo/news/how-to-favorite-items-in-diablo-4)).

Ce sont des avis de développeurs et de joueurs, pas des études.

## Solutions proposees

1. **Objets d'abord** : réserve de forge sur une seule ligne, titres et filtres regroupés dans une barre fine.
2. **Liste compacte** : une ligne par objet (nom coloré par rareté, type, niveau, statistique principale), exemplaires
   identiques regroupés, texte d'au moins 13 px.
3. **Choisir un héros en haut** : la liste montre ce qu'il peut porter, avec les gains et pertes face à son équipement
   (mieux, mitigé, moins bien). Le calcul existe déjà dans `heroEquipmentPresentation.ts`.
4. **Détail toujours visible** à côté de la liste, avec un seul bouton « Équiper » qui équipe vraiment ; sur mobile, le
   détail s'ouvre en bas de l'écran.
5. **Catégories en onglets** avec leur nombre d'objets ; recherche et tri à côté, le reste dans « Plus de filtres ».
6. **Recyclage groupé** : cocher plusieurs objets, voir ce qu'ils rapportent, confirmer une seule fois.
7. **Verrou** sur un objet, pour qu'il ne soit jamais recyclé par erreur.

## Perimetre autorise

- Page Coffre, sa présentation et ses tests ; commande serveur seulement si le recyclage groupé ou le verrou sont retenus.

## Hors perimetre

- Statistiques, butin, gains du recyclage, règles d'équipement, page Héros et Forge.

## Contrat d'implementation

- **Montrer une maquette à l'utilisateur, dans le cadre réel du jeu, et attendre son accord avant de coder.**
- Valider d'abord structure, actions et responsive ; l'habillage vient ensuite.
- Présentation préparée hors de React ; réutiliser les calculs et composants existants.
- Le menu principal et la barre du haut ne changent pas.

## Decisions

- Maquette montrée dans le cadre du jeu ; l'utilisateur a demandé de continuer, puis deux ajouts : le visage des héros
  en gros plan, et l'équipement porté affiché à droite quand un héros est choisi, avec le détail de chaque pièce au clic.
- Recyclage groupé et protection sont faits dans ce ticket, avec deux commandes serveur.

- Le cadenas se ferme et s'ouvre directement sur chaque ligne de la liste, à la demande de l'utilisateur ; il n'y a plus de
  bouton « Protéger » dans le détail.
- « Séparer » affiche une ligne par exemplaire d'un objet possédé en plusieurs fois, pour n'en protéger ou n'en recycler
  qu'un ; « Regrouper » les remet ensemble.
- Recyclage par groupe demandé ensuite par l'utilisateur : « Sans gain », « Inutilisables » ou une rareté. Chaque bouton
  coche les objets ; rien n'est recyclé sans la confirmation.
- « Sans gain » : l'objet n'améliore aucun héros, ou le coffre garde assez d'objets au moins aussi bons pour que chaque
  héros en ait un. Un objet dont un héros n'a pas encore le niveau n'en fait pas partie.
- « Inutilisables » : aucun héros ne peut porter l'objet pour l'instant.
- Une arme qui baisse les dégâts par seconde est « Moins bien », quels que soient ses autres bonus.

## Dependances

Aucune.

## Criteres d'acceptation

- [x] Maquette montrée avant de coder la page ; l'utilisateur a demandé de continuer.
- [x] À l'ouverture, au moins huit objets entièrement visibles en 1920 × 1080 et cinq en 1366 × 768.
- [x] Un seul défilement pour la liste ; aucun libellé ni quantité coupé, de 360 à 1920 px.
- [x] Aucun texte sous 13 px.
- [x] Pour un héros choisi, chaque objet montre s'il est meilleur, mitigé ou moins bon, sans l'ouvrir.
- [x] « Équiper » équipe vraiment et reste visible sans défiler.
- [x] Recycler dix objets demande une seule confirmation ; un objet protégé n'est jamais recyclé.
- [x] Page validée par l’utilisateur (« 164 is ok », 29 décembre 2026).

## Tests

Tests unitaires de la présentation (gains, regroupement, tri), `storagePage.responsive.browser.spec.ts` avec environ 60
objets, test serveur si une commande est ajoutée ; puis Vitest, types, lint et build.

## Validation manuelle

Coffre du jeu local avec un vrai inventaire : trouver une amélioration, l'équiper, recycler un lot.

## Preservation

- Recherche, filtres, tri, héros verrouillés en expédition, lecture seule et confirmation du recyclage.

## Risques

- Recyclage groupé irréversible : résumé clair avant confirmation, objets protégés exclus.
- Beaucoup d'objets et de héros : garder un calcul des gains rapide.

## Handoff

- Commandes ajoutées : `inventory.recycle_many` (tout ou rien) et `inventory.lock`. Champ facultatif `locked` sur un
  objet ; les sauvegardes existantes restent valides sans migration.
- Au déploiement, publier le serveur avant l'interface : l'ancien serveur ne connaît pas ces commandes.
- Seuls les objets identiques en tout point sont regroupés. Un objet masqué par un filtre n'est jamais recyclé.
- La fiche complète des caractéristiques d'un héros n'est plus sur cette page ; elle reste dans Aventuriers.
- Vérifié dans le vrai jeu local avec un compte jetable : équiper, protéger, recycler quatre objets, recharger.
- Sur un vrai coffre de 65 objets, « Sans gain » en coche 26 et garde la meilleure arme de chaque héros.
- Limite : en 1280 × 720, trois objets entiers sont visibles à l'ouverture.
