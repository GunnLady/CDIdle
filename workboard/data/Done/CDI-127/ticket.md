---
id: CDI-127
title: Coordonner les gardes et les deux formes du Roi
status: Done
area: ui
priority: P1
size: M
risk: high
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-112","CDI-126"]
blocks: ["CDI-135","CDI-161"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","shared/data/skills.ts","src/domain/dungeonCombatScene.ts","docs/development/dungeon-2d-combat-effects.md"]
---

# CDI-127 — Coordonner les gardes et les deux formes du Roi

## Objectif

Faire lire protection, mutation et différence d’attaque du Roi en conservant les deux sprites validés.

## Resultat utilisateur

Faire lire protection, mutation et différence d’attaque du Roi en conservant les deux sprites validés.

## Contexte

Lot E2 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Aucun résultat visuel n’est encore validé pour ce lot.

## Perimetre autorise

Roi P1 armé, gardes, transition vers P2 monstrueuse sans arme. Réutiliser la transformation livrée et son échelle validée ; petite chorégraphie complémentaire, aucune nouvelle forme.

## Hors perimetre

- Pas de génération d’un nouveau skin, changement de lore, statistiques, seuil ou équilibrage.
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

- CDI-126.
- CDI-112.

## Criteres d'acceptation

- [x] La vraie condition liée aux gardes déclenche une seule mutation, pas un seuil de PV inventé ni une transition répétée à chaque action.
- [x] P1 conserve sa hache ; P2 combat avec son corps ; proportions, ancrages, armure arrachée et éclairage restent cohérents.
- [x] Replay, reprise historique et KO gardes/Roi ne sautent ni ne dupliquent la phase ; commandes et progression restent indépendantes.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Séquence complète deux gardes → dernier garde mort → P2 → mort du Roi, accès historique avant/après et replay continu.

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

- Transformation : l'ombre de la bête monte derrière le Roi, il s'y fond, elle devient la bête. Version choisie par
  l'utilisateur parmi trois. Elle se joue une fois, seule, au round qui suit la mort du dernier garde.
- Attaques : entaille lourde du Roi, légère des deux gardes, griffes en forme monstrueuse. Dessins déjà validés.
- Protection par les gardes : aucun dessin. Le bouclier en nid d'abeille a été écarté par l'utilisateur (pas de magie
  ici) ; un contour doré ne se voyait pas et a été retiré, l'utilisateur ayant laissé le choix à l'agent. L'état reste
  dans le libellé accessible du Roi (« sous protection », puis « forme monstrueuse »).
- La trace du résolveur contenait déjà l'annonce : aucune règle, aucun événement ni aucune image ajoutés. Un pas de
  lecture de 1 800 ms est ajouté à la présentation.
- Revue sur un vrai combat : `status-effects=king`. Aucun ticket artistique, aucun déploiement.

Contrôles : typecheck, lint, déterminisme, secrets, journaux, migrations, visuels du donjon, workboard, build et bundle
sans erreur ; 1 276 tests unitaires et seuils de couverture atteints ; 156 tests navigateur de mise en page réussis ;
test navigateur avec Supabase local réussi.
