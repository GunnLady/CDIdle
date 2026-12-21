---
id: CDI-130
title: Mettre en scène l’alerte d’embuscade
status: Done
area: ui
priority: P1
size: M
risk: medium
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-115","CDI-117"]
blocks: ["CDI-116"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","docs/development/dungeon-2d-challenges.md","src/domain/dungeonNonCombatScene.ts"]
---

# CDI-130 — Mettre en scène l’alerte d’embuscade

## Objectif

Lire une alerte et un évitement ou une surprise sans lancer un nouveau combat.

## Resultat utilisateur

Lire une alerte et un évitement ou une surprise sans lancer un nouveau combat.

## Contexte

Lot N2 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Aucun résultat visuel n’est encore validé pour ce lot.

## Perimetre autorise

ambush ; héros choisi, accessoire d’alerte existant, mouvement bref d’attention/esquive ou recul, résultat autoritaire.

## Hors perimetre

- Pas de combat supplémentaire, de nouveau PNJ ni de nouvelle règle d’embuscade.
- Nouveau gameplay, refactor collatéral, déploiement ou modification de l’équipement affiché en fonction de l’inventaire.

## Contrat d'implementation

- Domaine partagé pour les règles ; projection/chronologie et modèles hors React ; rendu limité à la présentation.
- Utiliser identifiants structurés et clés visuelles historiques, pas les messages traduits, l’arme actuellement équipée ou le seul damageType/rôle ennemi.
- Réutiliser lecteur, composants et effets existants ; aucune abstraction ou dépendance nouvelle sans bénéfice direct.
- Une information par bulle, une ligne hors visage ; PV rouges, PM bleus, départs 600 ms et vie 1 000 ms comme référence validée ; chevauchement lisible et borné.
- Garder le pas logique de 400 ms, 16 effets temporaires, nettoyage hors vue, ancienne trace honnête et mode sans animation complet.
- Si une retouche/pose est indispensable, créer son ticket A1/A2 sur des clés nommées et le relier comme prérequis du consommateur, de CDI-135 et de CDI-134 si héros. Aucun ticket artistique ne dépend du consommateur qu’il bloque.
- Alpha réel, boîte visible/pivot, arme entière, éclairage et cohérence de visage contrôlés sur les seules images modifiées ; pas de détourage runtime.

## Dependances

- CDI-115.
- CDI-117.

## Criteres d'acceptation

- [x] Le héros sélectionné réagit au bon instant ; succès et surprise se comprennent.
- [x] Aucun ennemi ou tour supplémentaire n’est créé ; conséquences fidèles, sans wipe fictif.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Deux branches ambush, dommages reçus et absence de commande de combat ; replay.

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

### Clôture du 21 décembre 2026

- **Verdict utilisateur** : version « yeux et griffes » validée. Refusée avant elle : la corde à cloches avec une volée
  de flèches (flèches vilaines, objet qui n'évoque pas une embuscade).
- **Alerte** : la salle s'assombrit, huit paires d'yeux s'ouvrent autour du groupe, sans annoncer l'issue.
- **Éventée** : la lumière revient, les yeux s'éteignent un à un.
- **Surprise** : les yeux bondissent, les griffes de CDI-120 frappent les quatre héros, `−PV` réel de chacun en même temps ;
  aucune défaite de groupe.
- Écart au périmètre, accepté par l'utilisateur : l'accessoire d'alerte existant est retiré du jeu au lieu d'être réutilisé.
- Aucun ennemi, tour, tirage ni image ajouté ; aucun ticket artistique nécessaire.
- Revue : `status-effects=ambush`, `pack=solved` ou `pack=failed`. Détail : `docs/development/dungeon-2d-challenges.md`.
