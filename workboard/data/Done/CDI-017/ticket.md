---
id: CDI-017
title: Socle Supabase local
status: Done
area: backend
priority: P1
size: L
risk: medium
source: Plan fullstack autoritaire approuve le 2026-07-15
depends_on: ["CDI-003", "CDI-008"]
blocks: ["CDI-018", "CDI-019", "CDI-041"]
github_issue: null
related_docs: ["docs/archive/fullstack-authoritative-plan.md", "docs/architecture/supabase-local-audit.md"]
---

# CDI-017 — Socle Supabase local

## Objectif

Implementer le perimetre Socle Supabase local selon le plan fullstack autoritaire.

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

Ce ticket depend de : ["CDI-003", "CDI-008"].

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

Socle Supabase local livre avec configuration, migration initiale, seed,
contrat TypeScript partage et verification reproductible. L'audit
`docs/architecture/supabase-local-audit.md` trace les oublis corriges et les
limites reportees aux tickets dependants. `supabase db reset`,
`npm run supabase:verify`, le test cible, le typecheck et la validation du
workboard sont passes localement. La CI GitHub `CDIdle quality #66` est verte
sur `main` au commit `26b8036`.

