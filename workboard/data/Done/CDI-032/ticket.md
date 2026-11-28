---
id: CDI-032
title: Reset et suppression definitive
status: Done
area: delivery
priority: P1
size: L
risk: medium
source: Plan fullstack autoritaire approuve le 2026-07-15
depends_on: ["CDI-022", "CDI-023", "CDI-041"]
blocks: ["CDI-034"]
github_issue: null
related_docs: ["docs/archive/fullstack-authoritative-plan.md"]
---

# CDI-032 — Reset et suppression definitive

## Objectif

Implementer le perimetre Reset et suppression definitive selon le plan fullstack autoritaire.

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

Ce ticket depend de : ["CDI-022", "CDI-023"].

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

## Preuves de validation

- Tests automatises et build rapportes verts par l utilisateur.
- Reset local observe : revision 4 vers 5, etat initial restaure.
- Suppression locale observee : `DELETE /account` retourne `{"ok":true}`.
- `auth.users` retourne 0 ligne apres suppression.
- Reconnexion Google cree un nouvel utilisateur ; `bootstrap` retourne HTTP 200.
- Hors ligne, reset et suppression restent verrouilles.
