---
id: CDI-122
title: Distinguer les projectiles de feu, glace et foudre
status: Done
area: ui
priority: P1
size: M
risk: medium
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-113","CDI-140","CDI-152"]
blocks: ["CDI-123","CDI-135"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","shared/data/skills.ts","src/domain/dungeonCombatScene.ts","docs/development/dungeon-2d-combat-effects.md"]
---

# CDI-122 — Distinguer les projectiles de feu, glace et foudre

## Objectif

Identifier trois sorts offensifs sobres avec un geste de lancement partagé quand il suffit.

## Resultat utilisateur

Identifier trois sorts offensifs sobres avec un geste de lancement partagé quand il suffit.

## Contexte

Lot M1 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Les trois rendus ont été validés par l’utilisateur le 18 décembre 2026.

## Perimetre autorise

fire_bolt, ice_shard, lightning_bolt ; préparation, émission, trajet et impact. Donner une silhouette lisible à chaque élément avec primitives existantes avant de demander des images.

## Hors perimetre

- Pas de pose par élément, de spritesheets complètes ou de moteur de particules ajouté sans nécessité.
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

- [x] Feu, glace et foudre se distinguent autrement que par un orbe recoloré, sans excès de particules.
- [x] Source, ancrage, cible et instant d’impact restent fidèles ; la pose existante est conservée si le geste se comprend.
- [x] Retour à l’attente, coût PM au lancement et conséquences PV sont cohérents en lecture continue.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Les trois sorts, dommages létaux/non létaux, interruption/onglet masqué, ancienne trace et reduced-motion.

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

### Avancement au 18 décembre 2026

- Références et idée en une ligne présentées avant de dessiner ; direction acceptée par
  l'utilisateur, dont une foudre instantanée, remplacée ensuite par une boule à la demande de l'utilisateur.
- Rendus livrés : voir « Feu, glace et foudre » dans
  `docs/development/dungeon-2d-combat-effects.md`. Poses existantes conservées.
- Premier verdict : feu et glace trop simples, foudre trop présente. Feu et glace redessinés
  en détail, foudre affinée ; puis, au deuxième verdict, brûlure simplifiée,
  éclats de glace réduits et foudre en boule ; au troisième, feu validé,
  glace affinée et arcs de foudre retirés du corps ; au dernier, glace et foudre validées (« far better »).
- Revue : `status-effects=elements` et `status-effects=solo`.

### Clôture au 18 décembre 2026

Contrôles : typecheck, lint, déterminisme, build et bundle, visuels du donjon, workboard et
secrets sans erreur ; 1 226 tests unitaires ; 33 tests navigateur de combat, dont un qui
vérifie que chaque sort va au bout avant l'action suivante, coups létaux compris. Aucun
déploiement ni ticket artistique : les poses existantes suffisent.

Limite : le masquage en mouvement réduit repose sur la feuille de style, sans test propre à ces
trois sorts.
