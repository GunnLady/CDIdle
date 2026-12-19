---
id: CDI-128
title: Stabiliser réactions, KO et relèvement
status: Done
area: ui
priority: P1
size: M
risk: medium
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-102","CDI-113","CDI-148","CDI-149","CDI-150","CDI-151","CDI-152","CDI-153","CDI-154","CDI-155","CDI-156","CDI-157"]
blocks: ["CDI-134","CDI-135"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","shared/data/skills.ts","src/domain/dungeonCombatScene.ts","docs/development/dungeon-2d-combat-effects.md"]
---

# CDI-128 — Stabiliser réactions, KO et relèvement

## Objectif

Faire reprendre l’attente après une action et distinguer coup, esquive, KO et retour du repos.

## Resultat utilisateur

Faire reprendre l’attente après une action et distinguer coup, esquive, KO et retour du repos.

## Contexte

Lot R1 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Aucun résultat visuel n’est encore validé pour ce lot.

## Perimetre autorise

Réactions partagées, contour auteur or/rouge, retour à la garde de combat, KO/mort, relèvement au repos, relâchement victoire/défaite. Utiliser les transformations simples avant de demander une pose.

## Hors perimetre

- Pas de résurrection de combat ou de pose de mort détaillée imposée à tout le roster.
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
- CDI-102.

## Criteres d'acceptation

- [x] Le dernier acteur actif reprend son attente même sans événement suivant ; les autres ne se synchronisent pas.
- [x] Coup reçu, critique, esquive et impact létal sont distincts ; pas de réaction de dégâts sur une esquive.
- [x] KO coupe l’attente ; le relèvement suit uniquement le repos autorisé et les vraies ressources.
- [x] Pas de flottement ni de saut de taille/pivot ; résultat et commandes restent lisibles.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Fin de dernière action, terminal mort/victoire/défaite, annulation, héros KO au repos et reprise ; mouvements réduits.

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

- Audit sur de vrais combats du résolveur : coup, critique, esquive et retour à l'attente étaient déjà distincts et
  sont inchangés.
- Corrigé : un personnage perdait son image pendant une image d'écran au début ou à la fin d'une action ; un
  personnage KO continuait de respirer. En fin de combat, la garde reste affichée le temps de
  charger la pose neutre, sans téléchargement anticipé.
- Le test « keeps treasure and rest scenes composed » mesurait le coffre pendant son arrivée : il attend sa fin.
- Périmètre réduit par l'utilisateur : le KO gris actuel lui convient (pas de chute) et l'animation de relèvement au
  repos est jugée inutile. Le relèvement suit toujours les ressources réelles du résolveur, sans animation.
- Aucune image, aucun ticket artistique, aucun déploiement.

Contrôles : typecheck, lint, déterminisme, secrets, journaux, migrations, visuels du donjon, workboard, build et bundle
sans erreur ; 1 277 tests unitaires et seuils de couverture atteints ; 157 tests navigateur de mise en page réussis ;
test navigateur avec Supabase local réussi.
