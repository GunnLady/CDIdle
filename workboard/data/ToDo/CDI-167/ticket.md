---
id: CDI-167
title: Ajouter un espace de fabrication propre à la forge sur la page Cité
status: ToDo
area: frontend
priority: P2
size: M
risk: medium
source: Demande utilisateur du 29 décembre 2026 - ajouter une table de fabrication sur la page Cité quand la forge est disponible
depends_on: []
blocks: []
github_issue: null
related_docs: ["src/components/city/CityDashboard.tsx","src/components/city/ForgeWorkspace.tsx","src/components/city/ForgeCatalog.tsx","src/components/city/ForgeResult.tsx","src/domain/forgePresentation.ts","tests/components/CityDashboard.test.tsx"]
---

# CDI-167 — Ajouter un espace de fabrication propre à la forge sur la page Cité

## Objectif

Donner à la fabrication sa propre place sur la page Cité dès que la forge est construite.

## Resultat utilisateur

Le joueur ouvre la page Cité, voit où fabriquer et fabrique sans devoir chercher le bâtiment Forge dans la liste.

## Contexte

- Aujourd'hui, la fabrication apparaît seulement après avoir choisi la Forge dans la liste des bâtiments ; la page
  s'ouvre sur l'Habitation.
- Le même panneau mélange l'amélioration du bâtiment, la réserve de matériaux, le livre des plans et la fabrication.
- Une fabrication en attente ouvre déjà la Forge toute seule.

## Perimetre autorise

- Page Cité : place de la fabrication, séparée de la fiche du bâtiment Forge.
- Réorganisation de `ForgeWorkspace` nécessaire à cette séparation.

## Hors perimetre

- Recettes, coûts, qualités, niveaux ouverts et commandes serveur.
- Menu principal.

## Contrat d'implementation

- **Montrer une maquette dans le cadre réel du jeu et attendre l'accord de l'utilisateur avant de coder.**
- Réutiliser le catalogue, les coûts et le résultat existants ; ne pas créer une deuxième fabrication.
- Ne rien afficher tant que la forge n'est pas construite.

## Decisions de l'utilisateur (29 décembre 2026)

- Un onglet « Fabrication » sur la page Cité (« I guess » : à confirmer sur la maquette).

## Dependances

Aucune.

## Criteres d'acceptation

- [ ] Forge construite : l'onglet « Fabrication » est accessible sans choisir le bâtiment Forge.
- [ ] Forge non construite : cet onglet n'apparaît pas.
- [ ] La fiche du bâtiment Forge garde son amélioration, sans doublon de la fabrication.
- [ ] Une fabrication en attente est montrée à l'ouverture et peut être terminée ou annulée.
- [ ] Aucun libellé coupé, de 360 à 1920 px.
- [ ] Page validée par l'utilisateur.

## Tests

`CityDashboard.test.tsx` avec et sans forge et avec une fabrication en attente, `forgePresentation.test.ts`,
`cityDashboard.responsive.browser.spec.ts` ; puis Vitest, types, lint et build.

## Validation manuelle

Dans le jeu local, avec puis sans forge : ouvrir la page Cité, choisir un plan, fabriquer, terminer.

## Preservation

- Recherche et filtres des plans, amélioration des bâtiments, affectation des citoyens et lecture seule.

## Risques

- Page Cité déjà longue : ne pas repousser les bâtiments et les citoyens hors de l'écran.

## Handoff

Indiquer la maquette retenue, les largeurs vérifiées et les limites.
