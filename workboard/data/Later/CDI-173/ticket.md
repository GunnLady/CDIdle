---
id: CDI-173
title: Créer un nouveau donjon
status: Later
area: gameplay
priority: P3
size: L
risk: medium
source: Demande utilisateur du 29 décembre 2026 - un nouveau donjon, plus tard
depends_on: ["CDI-171"]
blocks: []
github_issue: null
related_docs: ["shared/domain/undercity.ts", "docs/architecture/undercity.md"]
---

# CDI-173 — Créer un nouveau donjon

## Objectif

Ajouter un second donjon, avec son lieu, ses créatures et ses boss.

## Resultat utilisateur

Le joueur découvre un nouvel endroit une fois l'UnderCity maîtrisée.

## Contexte

Le jeu n'a qu'un donjon, l'UnderCity, limité à 50 étages.

## Perimetre autorise

À préciser au démarrage : thème, étages, créatures, boss, butin, images et choix du donjon.

## Hors perimetre

- Le mode difficile de l'UnderCity (CDI-172).

## Contrat d'implementation

À écrire avant de commencer. À décider avec l'utilisateur : thème, niveaux visés, nombre d'étages et ordre par rapport au mode difficile.

## Dependances

CDI-171.

## Criteres d'acceptation

- [ ] Le joueur choisit entre deux donjons.
- [ ] Chaque donjon garde sa propre progression.
- [ ] Le nouveau donjon a ses créatures, ses boss et son butin.

## Tests

Simulation de parties complètes et contrôle des images de chaque créature.

## Validation manuelle

L'utilisateur valide le thème, les images et la difficulté.

## Preservation

Sauvegardes et progression dans l'UnderCity.

## Risques

Beaucoup d'images à produire ; plusieurs règles supposent aujourd'hui un seul donjon.

## Handoff

Commencer par choisir le thème avec l'utilisateur.
