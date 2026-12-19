---
id: CDI-126
title: Tracer et montrer les intentions et protections ennemies
status: Done
area: ui
priority: P1
size: M
risk: high
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-106","CDI-113","CDI-147"]
blocks: ["CDI-127","CDI-135","CDI-159","CDI-160"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","shared/data/skills.ts","src/domain/dungeonCombatScene.ts","docs/development/dungeon-2d-combat-effects.md"]
---

# CDI-126 — Tracer et montrer les intentions et protections ennemies

## Objectif

Rendre visible la préparation, l’assaut, la protection et l’exposition réellement présentes dans le combat.

## Resultat utilisateur

Rendre visible la préparation, l’assaut, la protection et l’exposition réellement présentes dans le combat.

## Contexte

Lot E1 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Aucun résultat visuel n’est encore validé pour ce lot.

## Perimetre autorise

Chaîne producteur → trace compatible → projection pure → scène pour cover/surge et gardes/protecteurs. Réutiliser les repères de 113 ; ne pas ajouter de pas logiques pour une intention autrefois filtrée.

## Hors perimetre

- Buffs/debuffs génériques : CDI-114 ; mutation et chorégraphie du Roi : CDI-127.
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
- CDI-106.

## Criteres d'acceptation

- [x] Début/changement/fin des intentions et protections sont prouvés au point métier connu et rendus sur les bons acteurs.
- [x] La mort d’un protecteur fait évoluer la protection à sa vraie condition ; aucune absorption chiffrée ou attaque future inventée.
- [x] Anciennes traces, persistance/replay, RNG et calendrier de lecture restent compatibles ; octets ajoutés mesurés (aucun).
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Golden domaine, contrats, projection et composants avec protecteur vivant/mort et phases surge ; test:integration et test:egress-budget si trace persistée modifiée.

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

- Rendu de l'annonce du résolveur, valable tout le round : contour rouge pendant l'assaut, attaques du round plus
  grandes ; bouclier de groupe tant que la protection tient, qui se défait au round suivant la mort du protecteur.
  Un round de préparation n'a pas de dessin : l'ennemi attaque normalement, rien ne s'accumule.
- La trace contenait déjà `enemy.intent` : aucun octet, événement, tirage ni pas de lecture ajouté.
  `test:integration` et `test:egress-budget` n'étaient donc pas requis.
- Les quatre ennemis armés à assaut (Champion de la Cour, Brise-siège des barricades, Gardien des eaux mortes, Veilleur
  noyé) ont le contour et l'élan, sans marque sur la cible, comme pour leurs attaques de base : couverture CDI-135.
- Revue sur de vrais combats du résolveur : `status-effects=intents`. Les autres revues encore écrites à la main
  relèvent de CDI-159.
- Rendus acceptés par l'utilisateur le 19 décembre 2026. Aucune image, aucun ticket artistique, aucun déploiement.

Contrôles : typecheck, lint, déterminisme, secrets, journaux, migrations, visuels du donjon, workboard, build et bundle
sans erreur ; 1 240 tests unitaires et seuils de couverture atteints ; 149 tests navigateur de mise en page réussis.
Quatre échouent sans lien avec ce lot : « loads all available UnderCity packs » (1024, 1280, 1440 px), déjà connus, et
« keeps Heroes usable » à 1280 px, qui échoue aussi sur le commit précédent quand les polices arrivent pendant la mesure.
Le test navigateur avec Supabase local (`npm run test:browser`) réussit.
