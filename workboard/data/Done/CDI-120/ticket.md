---
id: CDI-120
title: Donner aux créatures des attaques adaptées à leur corps
status: Done
area: ui
priority: P1
size: M
risk: medium
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-113"]
blocks: ["CDI-135","CDI-160"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","shared/data/skills.ts","src/domain/dungeonCombatScene.ts","docs/development/dungeon-2d-combat-effects.md"]
---

# CDI-120 — Donner aux créatures des attaques adaptées à leur corps

## Objectif

Distinguer morsure, pince et attaque de slime sans faire glisser toutes les créatures comme des épéistes.

## Resultat utilisateur

Distinguer morsure, pince et attaque de slime sans faire glisser toutes les créatures comme des épéistes.

## Contexte

Lot C3 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Aucun résultat visuel n’est encore validé pour ce lot.

## Perimetre autorise

Pilotes nommés : rat-pack, crabe des vannes (water-parasites/valve-sentinel), pipe-slime. Compression/extension modérée et mouvement d’appui ; exceptions de morphologie inscrites au manifeste, déclinaison par écran via A2.

## Hors perimetre

- Pas de régénération du bestiaire entier ni de copie d’une animation humaine sur toutes les espèces.
- Nouveau gameplay, refactor collatéral, déploiement ou modification de l’équipement affiché en fonction de l’inventaire.

## Contrat d'implementation

- Avant de dessiner un effet : suivre « Concevoir un effet : règle et méthode » dans `docs/development/dungeon-2d-combat-effects.md`, et montrer références et idée à l’utilisateur.
- Domaine partagé pour les règles ; projection/chronologie et modèles hors React ; rendu limité à la présentation.
- Utiliser identifiants structurés et clés visuelles historiques, pas les messages traduits, l’arme actuellement équipée ou le seul damageType/rôle ennemi.
- Réutiliser lecteur, composants et effets existants ; aucune abstraction ou dépendance nouvelle sans bénéfice direct.
- Une information par bulle, une ligne hors visage ; PV rouges, PM bleus, départs 600 ms et vie 1 000 ms comme référence validée ; chevauchement lisible et borné.
- Garder le pas logique de 400 ms, 16 effets temporaires, nettoyage hors vue, ancienne trace honnête et mode sans animation complet.
- Si une retouche/pose est indispensable, créer son ticket A1/A2 sur des clés nommées et le relier comme prérequis du consommateur, de CDI-135 et de CDI-134 si héros. Aucun ticket artistique ne dépend du consommateur qu’il bloque.
- Alpha réel, boîte visible/pivot, arme entière, éclairage et cohérence de visage contrôlés sur les seules images modifiées ; pas de détourage runtime.

## Dependances

- CDI-113.

## Criteres d'acceptation

- [x] Rat et crabe n’émettent pas un slash d’arme humaine ; geste et impact restent lisibles avec le sprite réutilisé.
- [x] Le slime conserve silhouette/visage validés, appui et ombre ; aucun redessin de skin imposé.
- [x] Les images partagées sont contrôlées sur leurs autres écrans (aucune image modifiée) ; chaque exception actuelle reçoit un ticket bloquant CDI-135.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Mapping des clés de contenu, morphologies petite/grande, ancrage au sol, KO et attente après action.

- Contrôles structurels ciblés et fixtures déterministes du périmètre.
- Après validation visuelle de l’écran : `npm.cmd test -- --run <fichiers ciblés>`, `npm.cmd run typecheck`, `npm.cmd run lint -- --quiet` ; tests navigateur ciblés via `npm.cmd run test:layout-browser -- <spec>` si scène concernée.
- `npm.cmd run build`, `npm.cmd run check:bundle` ; `npm.cmd run check:dungeon-visuals` si assets/catalogue modifiés ; `npm.cmd run board:validate`.
- Les commandes avec paramètres entre chevrons sont à préciser dans le handoff d’implémentation, pas à exécuter telles quelles. Aucune réussite de test applicatif n’est déclarée par la création de ce ticket.

## Validation manuelle

Présenter le scénario intégré et rejouable à l’utilisateur, au rythme réel, avec les variantes propres au lot. Il valide le visuel ; Codex assure les contrôles techniques. PC 1024/1280/1440 et zoom 200 % selon le risque. Ne pas attribuer à tout le catalogue la validation d’un seul écran.

## Preservation

- PC uniquement ; compositions, identités, diversité et DA CDIdle conservées.
- Arme propre au sprite, variable dans une classe mais indépendante de l’équipement réel.
- Réutilisation d’abord ; les poses d’action restent ciblées après les gardes validées. Pas de cycles complets ni de série automatique pour 200 identités visuelles.
- Autorité serveur, RNG, résultats, XP/loot, révisions, idempotence et cadence conservés ; aucune commande depuis une animation.
- Commits et push après confirmation explicite de l’utilisateur, selon AGENTS.md ; validation visuelle par l’utilisateur écran par écran. Zéro déploiement sans contre-ordre explicite.

## Risques

- Ajouter des effets ou poses coûteux sans améliorer la lecture ; masquer une action absente par un fallback.
- Un changement de taille/pivot ou de durée désynchronise l’action et son résultat.

## Handoff

Fournir clés/actions couvertes, ressources conservées ou modifiées, références, scénario exact, preuves datées et verdict utilisateur. Mettre à jour le plan et les dépendances avant clôture ; toute lacune réelle bloque le ticket ou son propriétaire explicite, jamais une déclaration de couverture complète.

### Clôture au 19 décembre 2026

- Trois versions par attaque présentées côte à côte. Choix de l'utilisateur : morsure à quatre crocs, pince articulée,
  bulle de slime, trois entailles de griffes, anneaux de dents pour la succion.
- Périmètre élargi à sa demande, au-delà des pilotes : griffes (`vermin-mother:a`, `court-vermin:b`) et succion
  (`water-parasites:a`, `cistern-leeches:a/b`). Toutes les bêtes du bestiaire ont une attaque.
- Rendus validés par l'utilisateur le 19 décembre 2026. Détail : « Attaques de créatures » dans
  `docs/development/dungeon-2d-combat-effects.md`.
- Exceptions : la forme monstrueuse du Roi reste à CDI-127. Les ennemis armés sans profil de contact (gobelins,
  gardes, Veilleur noyé…) gardent le déplacement simple ; ils n'ont pas de ticket dédié et relèvent de la couverture CDI-135.
- Aucune image ajoutée ni modifiée, aucun ticket artistique, aucun déploiement.
- Revue : `status-effects=creatures`.

Contrôles : typecheck, lint, déterminisme, secrets, journaux, migrations, visuels du donjon, workboard, build et bundle
sans erreur ; 1 232 tests unitaires et seuils de couverture atteints ; 149 tests navigateur de mise en page réussis.
Trois échouent : « loads all available UnderCity packs » (1024, 1280, 1440 px) dépassent la limite de 20 s du test.
Lancés seuls avec 70 s, ils se bloquent encore, pas toujours sur la même page : ce n’est donc pas une simple lenteur.
Ils échouaient déjà avant CDI-121 ; cause à établir à part.
Le test navigateur avec Supabase local (`npm run test:browser`) réussit.
