---
id: CDI-016
title: Moteur idle plafonne
status: Done
area: domain
priority: P1
size: L
risk: medium
source: Plan fullstack autoritaire approuve le 2026-07-15
depends_on: ["CDI-009", "CDI-010", "CDI-011"]
blocks: ["CDI-024", "CDI-030", "CDI-037"]
github_issue: null
related_docs: ["docs/archive/fullstack-authoritative-plan.md", "docs/architecture/idle-engine-audit.md"]
---

# CDI-016 — Moteur idle plafonne

## Objectif

Implementer le perimetre Moteur idle plafonne selon le plan fullstack autoritaire.

## Resultat utilisateur

Un composant testable, documente et compatible avec les invariants du plan.

## Contexte

Ce ticket fait partie du catalogue approuve et ses dependants attendent ses contrats.

## Perimetre autorise

- Implementer uniquement le domaine indique.
- Ajouter les tests deterministes et la documentation necessaire.
- Plafonner le temps traite a 24 heures et avancer `lastProcessedAt` a
  l'horodatage autoritaire, sans rejouer le temps deja traite.
- Appliquer uniquement la production de ville, l'immigration des citoyens et
  la recuperation PV/mana des heros au repos ; le donjon, le loot et les autres
  mutations restent hors du moteur idle.

## Hors perimetre

- Ne pas elargir le ticket a un domaine voisin.
- Ne pas introduire de facturation ni de secret client.

## Contrat d'implementation

- Etat canonique, erreurs explicites et mutations idempotentes.
- Validation reproductible sans reseau reel.
- Une meme horloge appliquee deux fois est un no-op observable et ne duplique
  ni ressources, ni citoyens, ni recuperation.

## Dependances

Ce ticket depend de : ["CDI-009", "CDI-010", "CDI-011"].

## Criteres d'acceptation

- [x] Le perimetre est implemente sans regression hors domaine.
- [x] Les invariants sont couverts par des tests reproductibles.
- [x] Les preuves et la documentation sont fournies.

## Tests

- npm test -- --run
- npm run lint
- npm run build
- npm run board:validate

## Validation manuelle

Relire le resultat contre le plan et verifier les parcours nominaux et d'erreur.

## Preservation

Preserver les contrats valides, les identifiants persistants et les tests verts.

## Risques

Une implementation trop large creerait des dependances implicites.

## Handoff

Fournir fichiers, commandes, resultats, risques residuels et decisions a transmettre.
