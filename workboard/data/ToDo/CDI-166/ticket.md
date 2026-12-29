---
id: CDI-166
title: Afficher le visage des héros sur la page Donjon
status: ToDo
area: frontend
priority: P2
size: S
risk: low
source: Demande utilisateur du 29 décembre 2026 - utiliser le portrait des héros sur toutes les pages Aventuriers et Donjon
depends_on: []
blocks: []
github_issue: null
related_docs: ["src/components/HeroFace.tsx","src/components/HeroPortrait.tsx","src/components/dungeon/DungeonPartyPanel.tsx","src/components/dungeon/DungeonHeroSheet.tsx","src/components/dungeon/DungeonCheckpointDecision.tsx"]
---

# CDI-166 — Afficher le visage des héros sur la page Donjon

## Objectif

Reconnaître chaque héros à son visage, sans lire son nom.

## Resultat utilisateur

Les listes de héros de la page Donjon montrent le même visage en gros plan que la page Coffre.

## Contexte

- Le visage en gros plan existe déjà : `HeroFace`, créé pour le Coffre (CDI-164).
- L'équipe du donjon et sa réserve montrent seulement du texte.
- La fiche du héros montre déjà le personnage en pied.
- La page Aventuriers, prévue au départ ici, est refaite entièrement dans CDI-168.

## Perimetre autorise

- Équipe et réserve du Donjon.
- Fiche du héros : le visage remplace le personnage en pied.
- Choix au point de contrôle, si la place le permet.

## Hors perimetre

- Scène de combat, bandeau de progression en bas du jeu et nouvelles images.
- Page Aventuriers (CDI-168) et fenêtre de recrutement.

## Contrat d'implementation

- Réutiliser `HeroFace` sans le copier.
- Fournir le portrait par les modèles de présentation, hors de React.
- Montrer le résultat dans le cadre réel du jeu avant de terminer.

## Decisions de l'utilisateur (29 décembre 2026)

- Le personnage en pied est trop grand : la fiche du héros ne le garde pas.
- La page Aventuriers est refaite entièrement, dans son propre ticket.

## Dependances

Aucune.

## Criteres d'acceptation

- [ ] Chaque héros de l'équipe et de la réserve du Donjon a son visage.
- [ ] La fiche du héros montre le visage, plus le personnage en pied.
- [ ] Le visage est le même que celui du Coffre pour un même héros.
- [ ] Noms, niveaux, PV, PM et boutons restent lisibles, de 360 à 1920 px.
- [ ] Affichage validé par l'utilisateur.

## Tests

Tests de présentation et des composants touchés ; puis Vitest, types, lint et
build.

## Validation manuelle

Ouvrir la page Donjon avec plusieurs classes, genres et variantes de héros, sur grand écran et sur mobile.

## Preservation

- Sélection, déploiement, retrait, états KO ou en repos et lecture seule.

## Risques

- Lignes plus hautes : vérifier que la liste montre toujours assez de héros.

## Handoff

Indiquer les emplacements modifiés, les largeurs vérifiées et les limites.
