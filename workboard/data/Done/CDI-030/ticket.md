---
id: CDI-030
title: Idle et rapport de retour
status: Done
area: vertical
priority: P1
size: L
risk: medium
source: Plan fullstack autoritaire approuve le 2026-07-15
depends_on: ["CDI-016", "CDI-022", "CDI-024", "CDI-025", "CDI-026"]
blocks: ["CDI-031", "CDI-033", "CDI-057", "CDI-061"]
github_issue: null
related_docs: ["docs/archive/fullstack-authoritative-plan.md", "docs/architecture/cdi-030-audit.md"]
---

# CDI-030 â€” Idle et rapport de retour

## Objectif

Implementer le perimetre Idle et rapport de retour selon le plan fullstack autoritaire.

## Resultat utilisateur

Un composant testable, documente et compatible avec les invariants du plan.

## Contexte

Ce ticket fait partie du catalogue approuve et ses dependants attendent ses contrats.

## Perimetre autorise

- Implementer uniquement le domaine indique.
- Ajouter les tests deterministes et la documentation necessaire.

## Hors perimetre

- Ne pas elargir le ticket a un domaine voisin.
- Ne pas introduire de facturation ni de secret client.

## Contrat d'implementation

- Etat canonique, erreurs explicites et mutations idempotentes.
- Validation reproductible sans reseau reel.

## Dependances

Ce ticket depend de : ["CDI-016", "CDI-022", "CDI-024", "CDI-025", "CDI-026"].

## Criteres d'acceptation

- [x] Le perimetre est implemente sans regression hors domaine.
- [x] Les invariants sont couverts par des tests reproductibles.
- [x] Les preuves et la documentation sont fournies.
- [x] La validation HTTP Edge/Supabase/RLS/RPC initialement differee a ete
      executee dans CDI-041 ; CDI-057 a ensuite raccorde le rafraichissement UI.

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


