# CDIdle

CDIdle est un jeu de gestion/idle avec un état de jeu progressivement rendu
autoritaire côté Supabase. Le dépôt contient le client React, les domaines purs,
les commandes serveur Edge et le Workboard de suivi.

## Prérequis

- Node.js `24.18.0` LTS et npm `12.1.0` ;
- Docker Desktop uniquement pour Supabase local ;
- PowerShell sous Windows.

## Installation et développement

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd run dev
```

Si la version locale de npm differe de `12.1.0`, suivre la
[procedure de migration npm 12](docs/development/npm-12-migration.md) avant
l'installation.

Ouvrir l'URL Vite affichée, par défaut `http://127.0.0.1:3000`.
Ne jamais placer de clé service-role ou de secret serveur dans `.env.local` ou
dans Git.

## Workboard

```powershell
npm.cmd run board:start
npm.cmd run board:stop
npm.cmd run board:validate
```

Le Workboard est la source de vérité des tickets. Documentation :
[workboard/README.md](workboard/README.md).

## Contrôles locaux

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run check:determinism
npm.cmd run build
npm.cmd test -- --run
npm.cmd run check
```

La suite par défaut et sa couverture exécutent les régressions rapides.
Les calibrations longues sont séparées : `npm.cmd run test:simulations`.
Les campagnes complètes restent accessibles via `test:item-progression` et
`test:forge-progression`. Voir la [politique CI et tests](docs/development/ci-quality.md).

Pour les tests nécessitant Docker, Supabase ou plusieurs essais interactifs,
lancer la commande indiquée dans le ticket et communiquer le résultat avant de
poursuivre.

## Supabase local

Les fonctions Edge et migrations sont dans `supabase/`. Docker Desktop doit
être démarré avant les commandes Supabase locales. Les validations authentifiées
ou dépendantes de Kong/PostgREST sont manuelles et ne sont pas déclarées
réussies sans preuve.

## Architecture et suivi

- [Vue d'architecture](docs/architecture/README.md)
- [Plan fullstack autoritaire](docs/archive/fullstack-authoritative-plan.md)
- [Index des audits](docs/architecture/audit-global.md)
- [Principes de collaboration CDIdle (référence unique)](docs/collaboration-principles-cdidle.md)

Rangement :

- `shared/` porte le domaine, les contrats et les données ; `src/` les importe
  directement ;
- `docs/development/` garde la documentation vivante, `docs/development/sessions/`
  les comptes rendus et handoffs datés, `docs/archive/` les plans clos et les
  archives de compatibilité ;
- `scripts/` contient les outils de CI, de test et de simulation ;
  `scripts/assets/` les scripts ponctuels de préparation des sprites et effets ;
- `tests/unit/` couvre le domaine et les modèles de présentation,
  `tests/components/` et `tests/hooks/` le rendu React, `tests/simulation/` les
  simulations, harnesses et contrôles de parité, `tests/browser/` Playwright ;
  `tests/fixtures/` et `tests/helpers/` sont partagés.

Le travail se fait directement sur `main`. Chaque ticket suit un audit
fonctionnel pré-push, un push propre et un audit post-push ciblé Git/CI.
