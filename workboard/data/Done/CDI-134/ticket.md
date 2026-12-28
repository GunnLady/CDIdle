---
id: CDI-134
title: Préserver trésor et repos avec les héros retouchés
status: Done
area: ui
priority: P1
size: M
risk: medium
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-102","CDI-117","CDI-128","CDI-136","CDI-137","CDI-138","CDI-139","CDI-140","CDI-141","CDI-142","CDI-143","CDI-144","CDI-145"]
blocks: ["CDI-116"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","docs/development/dungeon-2d-challenges.md","src/domain/dungeonNonCombatScene.ts"]
---

# CDI-134 — Préserver trésor et repos avec les héros retouchés

## Objectif

Retrouver les compositions validées après les seules retouches artistiques nécessaires.

## Resultat utilisateur

Retrouver les compositions validées après les seules retouches artistiques nécessaires.

## Contexte

Lot N6 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Aucun résultat visuel n’est encore validé pour ce lot.

## Perimetre autorise

Réintégration des héros retouchés dans treasure/rest ; coffre, ombre, camp, formations, profondeur et flux de bulles validés restent les références. Réutiliser le relèvement de 128.

## Hors perimetre

- Pas de nouveau background ni de refonte des compositions déjà acceptées.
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

- CDI-102.
- CDI-117.
- CDI-128.

## Criteres d'acceptation

- [x] Tous les tickets A1 créés après 117 sont des prérequis explicites et terminés ; aucun héros retouché n’est oublié.
- [x] Coffre/camp, éclairage, ombres et positions validés sont préservés ; pivots et tailles restent stables entre bases/poses.
- [x] Réanimation et PV/PM suivent le résultat réel ; bulles hors visage sur une ligne, espacées de 600 ms pour 1 000 ms de vie.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Treasure/rest avec héros debout/KO, identités retouchées, ressources partielles/plafonnées et catalogue réel.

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

- Écart différé au 13 septembre 2026 : deux bulles de récupération d’un même héros se chevauchent encore d’environ 4 px à 750 ms aux largeurs PC 1024/1280/1440. La clôture exige le passage des trois scénarios `keeps treasure and rest scenes composed`.

- Ajouter des effets ou poses coûteux sans améliorer la lecture ; masquer une action absente par un fallback.
- Un changement de taille/pivot ou de durée désynchronise l’action et son résultat.

### Clôture du 28 décembre 2026

- Les 200 héros retouchés (dix classes, deux genres, dix variantes) ont été photographiés dans les deux salles : même
  taille, même ligne de sol et même place pour tous ; coffre, camp et décors inchangés.
- **Défaut corrigé** : les héros entraient dans ces deux salles en garde de combat, arme en main, puis se redressaient.
  Ils gardent maintenant la pose neutre du début à la fin, comme dans les épreuves.
- Jauges mesurées à 512, 1 024, 1 280 et 1 440 px : toujours dans le cadre, au plus juste 7 px dans la salle du trésor.
- Rythme actuel des bulles de repos, réglé après la rédaction de ce ticket : départs tous les 1 200 ms, vie de 800 ms,
  sans chevauchement. Pas d'animation de relèvement, par choix de l'utilisateur (CDI-128).
- Revue sur de vraies salles : `status-effects=quiet`, avec `pack=rest`, `pack=gold` ou `pack=item`. N'importe quels
  héros : `non-combat-scene=rest&heroes=Mage_Male_2,Archer_Female_7`.
- **Repos** approuvé par l'utilisateur. **Coffre** jugé « too empty », sans vouloir d'un coffre plein d'or : il contient
  maintenant du minerai et un ballot de toile, à sa demande. Le coffre lui-même est inchangé ; prompt et choix dans
  `assets/design/dungeon-2d/treasure-chest-v4.prompt.md`. Écart assumé au périmètre d'origine (coffre conservé tel quel).
- À sa demande aussi, quelques vieilles pièces s'ajoutent dans le coffre quand la salle donne de l'or, et seulement dans
  ce cas (`treasureGold`). L'étiquette « +17 or » reste inchangée.
- Les règles actuelles mettent toujours un matériau dans le coffre ; « Coffre vide » reste géré en texte pour d'anciennes
  traces, avec l'image sans pièces.
- **Verdict utilisateur** : repos approuvé, puis pièces du coffre choisies parmi trois versions, le 28 décembre 2026.
- Contrôles : 1 330 tests Vitest, typage, lint, build, budget JS et visuels ; 48 tests navigateur, dont un de rythme de
  combat qui a dépassé son délai quand tout tournait en parallèle, puis a réussi trois fois sur trois seul.

## Handoff

Fournir clés/actions couvertes, ressources conservées ou modifiées, références, scénario exact, preuves datées et verdict utilisateur. Mettre à jour le plan et les dépendances avant clôture ; toute lacune réelle bloque le ticket ou son propriétaire explicite, jamais une déclaration de couverture complète.
