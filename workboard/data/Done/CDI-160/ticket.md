---
id: CDI-160
title: Donner une marque à toutes les attaques de base
status: Done
area: frontend
priority: P1
size: S
risk: low
source: Audit du 19 décembre 2026 pour CDI-135 - 33 ennemis et 6 classes frappaient sans marque
depends_on: ["CDI-120","CDI-126"]
blocks: ["CDI-135","CDI-162"]
github_issue: null
related_docs: ["src/domain/dungeonContactProfile.ts","docs/development/dungeon-2d-combat-effects.md","tests/unit/dungeonContactProfile.test.ts"]
---

# CDI-160 — Donner une marque à toutes les attaques de base

## Objectif

Voir le coup de chaque attaque de base, pour tous les ennemis et toutes les classes.

## Resultat utilisateur

Chaque coup de base se voit sur la cible, avec la même allure pour les héros et les ennemis.

## Contexte

Combats réels joués avec les 63 ennemis et les 10 classes : 33 ennemis armés ou soigneurs et six classes (Mage,
Acolyte, Aède, Druide, Artificier, Pugiliste) n'avaient que le déplacement, le recul et le chiffre. CDI-120 et CDI-126
avaient laissé ces ennemis à la couverture de CDI-135, qui interdit d'implémenter une famille oubliée.

## Perimetre autorise

Table des contacts, rendu de la marque contondante, revue sur de vrais combats et test de couverture.

## Hors perimetre

- Règles de combat, cadence, compétences et images de personnages.

## Contrat d'implementation

- Choix de la marque dans `src/domain/dungeonContactProfile.ts`, par identifiant d'ennemi ou classe ; rendu en CSS.

## Dependances

- CDI-120.
- CDI-126.

## Criteres d'acceptation

- [x] Chaque ennemi et chaque classe a une marque ou un tir ; un test échoue sinon.
- [x] Taille, coup lourd et estoc réutilisent les marques validées ; une seule forme ajoutée, le coup contondant.
- [x] Les attaques d'un round d'assaut sont plus grandes, comme pour les créatures.
- [x] Revue sur de vrais combats du résolveur : `status-effects=armed`.

## Tests

`tests/unit/dungeonContactProfile.test.ts`, `tests/unit/reviewFights.test.ts` et tests navigateur de mise en page.

## Validation manuelle

Revue `status-effects=armed` du harness de donjon.

## Preservation

- Marques déjà validées inchangées à leur taille normale ; couleurs propres des compétences conservées.

## Risques

- Un nouvel ennemi sans marque : le test de couverture échoue.

## Handoff

- Trois versions du coup contondant comparées. L'utilisateur a délégué le choix en demandant de garder l'allure
  globale : impact rouge, comme les lames, pour les héros et les ennemis. Cette validation visuelle n'est donc pas un
  verdict écran par écran.
- Aucune règle de combat, cadence ni image de personnage modifiée.
