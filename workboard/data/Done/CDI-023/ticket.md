---
id: CDI-023
title: Client Supabase et suppression Firebase
status: Done
area: backend
priority: P1
size: L
risk: medium
source: Plan fullstack autoritaire approuve le 2026-07-15
depends_on: ["CDI-019", "CDI-022"]
blocks: ["CDI-024", "CDI-032", "CDI-051"]
github_issue: null
related_docs: ["docs/archive/fullstack-authoritative-plan.md", "docs/architecture/zero-rebase-audit.md"]
---

# CDI-023 — Client Supabase et suppression Firebase

## Objectif

Implementer le perimetre Client Supabase et suppression Firebase selon le plan fullstack autoritaire.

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

Ce ticket depend de : ["CDI-019", "CDI-022"].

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

## Preuves de réalisation

- Client Supabase ajouté et Firebase retiré du code applicatif et de la
  configuration publique.
- `npm run typecheck`, `npm run lint`, `npm test -- --run`, `npm run build` et
  `npm run board:validate` passent.
- Audit détaillé : `docs/architecture/supabase-client-audit.md`.

