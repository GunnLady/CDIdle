---
id: CDI-172
title: Créer le mode difficile du donjon
status: Later
area: gameplay
priority: P2
size: L
risk: medium
source: Demande utilisateur du 29 décembre 2026 - un mode difficile du donjon, plus tard
depends_on: ["CDI-171"]
blocks: []
github_issue: null
related_docs: ["shared/domain/dungeon-progression.ts", "shared/data/forge-progression.ts", "docs/architecture/dungeon-progression.md"]
---

# CDI-172 — Créer le mode difficile du donjon

## Objectif

Rejouer les cinquante étages contre des ennemis plus forts, du niveau 25 au niveau 40.

## Resultat utilisateur

Battre le Roi des Rats ouvre un nouveau défi, avec le butin et les Forges 6 à 8.

## Contexte

CDI-171 arrête le mode normal vers le niveau 24. Les tranches de butin 26 à 40 et les Forges 6 à 8 existent encore, sur des étages 51 et plus que personne n'atteint.

Anciennes valeurs hautes, comme point de départ :

| Étage d'origine | Attaque | XP | Boss (attaque / défense / défense magique) |
|---:|---:|---:|---|
| 30 | 45 | 350 | 55 / 35 / 20 |
| 40 | 75 | 770 | 90 / 40 / 70 |
| 50 | 120 | 1 400 | 170 / 100 / 90 |

## Perimetre autorise

À préciser au démarrage : choix du mode, progression séparée, équilibrage, butin, Forge et écran Donjon.

## Hors perimetre

- Changer l'équilibrage du mode normal.
- Le nouveau donjon (CDI-173).

## Contrat d'implementation

À écrire avant de commencer. À décider avec l'utilisateur : accès au mode, récompenses propres, mécaniques nouvelles ou seulement des ennemis plus forts.

## Dependances

CDI-171.

## Criteres d'acceptation

- [ ] Le mode s'ouvre après la victoire sur le Roi des Rats.
- [ ] Un groupe de niveau 25 peut le commencer et le finit vers le niveau 40.
- [ ] Butin 26 à 40 et Forges 6 à 8 y sont accessibles.
- [ ] La progression du mode normal est conservée.

## Tests

Simulation de parties complètes comme pour CDI-171.

## Validation manuelle

L'utilisateur juge l'accès au mode et la difficulté.

## Preservation

Sauvegardes, mode normal et équipement du Roi.

## Risques

Le temps mesuré avant CDI-171 montrait un mur après le niveau 33 : à éviter.

## Handoff

Reprendre les anciennes valeurs hautes du contexte et la simulation de CDI-169.
