---
id: CDI-132
title: Mettre en scène l’effort face à un obstacle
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

# CDI-132 — Mettre en scène l’effort face à un obstacle

## Objectif

Lire un effort, puis un passage réussi ou un recul.

## Resultat utilisateur

Lire un effort, puis un passage réussi ou un recul.

## Contexte

Lot N4 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Aucun résultat visuel n’est encore validé pour ce lot.

## Perimetre autorise

obstacle ; héros sélectionné, accessoire existant, appui/effort modéré, réaction de l’obstacle et résultat reçu ; pas de déplacement de groupe obligatoire.

## Hors perimetre

- Pas de physique de destruction, animation de marche complète ou nouvelle voie de progression.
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

- [x] Effort du héros et réaction du décor ont une cause lisible et des appuis stables.
- [x] Succès/échec sont distincts, sans collision visuelle ni conséquence ajoutée.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Deux branches obstacle, héros avant/arrière de la formation, conséquences reçues et lecture continue.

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

### Clôture du 28 décembre 2026

- **Verdict utilisateur** : version finale revue en mouvement, « It's perfect ».
- **Choix de la version** : trois versions présentées côte à côte sur de vrais obstacles, détruit et mal forcé. L'agent a
  recommandé la version A, percer à coups ; l'utilisateur a répondu « I want you to be 100% autonome », lu comme un
  choix délégué. Écartées : poutre levée (B) et mur renversé (C).
- **Détruit** : trois coups disjoignent les pierres, un dernier casse la poutre ; le passage reste ouvert.
- **Mal forcé** : deux pierres basculent devant le mur, puis de petites pierres frappent les quatre héros au moment où
  tous perdent leurs PV ; aucune défaite de groupe.
- Aucune image ajoutée ni modifiée ; aucune règle ni tirage touché.
- Contrôles : 1 317 tests Vitest, 48 tests navigateur (épreuves et combat), typage, lint, build, budget JS et visuels.
- Revue : `status-effects=obstacle`, `pack=solved` ou `pack=failed`. Détail : `docs/development/dungeon-2d-challenges.md`.
