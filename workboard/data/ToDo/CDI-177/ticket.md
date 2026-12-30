---
id: CDI-177
title: Un équilibre global entre Forge, défis, boss et or
status: ToDo
area: gameplay
priority: P1
size: L
risk: medium
source: Demande utilisateur du 30 décembre 2026 - régler la Forge, les défis et les boss ensemble, avec une vision globale
depends_on: []
blocks: []
github_issue: null
related_docs: ["shared/domain/forge-economy.ts", "shared/data/forge-progression.ts", "shared/domain/dungeon-challenges.ts", "docs/architecture/forge-domain.md", "docs/development/dungeon-challenge-simulation.md", "docs/development/hero-xp-progression-simulation.md"]
---

# CDI-177 — Un équilibre global entre Forge, défis, boss et or

## Objectif

La Forge, les défis, les boss et l'or se règlent ensemble, pour une partie de 10 à 12 heures.

## Resultat utilisateur

Bloqué par un boss, le joueur forge un objet utile pour un héros choisi. Les défis demandent une équipe variée et l'usent avant le boss.

## Contexte

La Forge ne changeait presque rien à la partie, l'or s'accumulait et les défis devenaient trop faciles au début. Ce ticket couvre aussi le but de CDI-174.

## Perimetre autorise

Forge, défis, boss majeurs, plans, XP des défis, écran de fabrication, joueurs simulés, tests et documentation liés.

## Hors perimetre

- Mode difficile et objets au-dessus du niveau 25 (CDI-172).
- Monstres ordinaires, butin d'objets et recettes du Roi des Rats.

## Contrat d'implementation

- Forge 1 à l'étage 6, objets 1 à 10. Forges 2 à 4 aux étages 10, 18 et 35.
- Le joueur choisit le héros : l'objet prend son niveau, plafonné par la Forge.
- Prix en or et matériaux, progressif à chaque niveau. Les chances de qualité suivent le niveau de l'objet.
- Un boss majeur donne toujours un plan, un trésor une fois sur quatre.
- Défis : environ deux réussites sur trois à chaque niveau, chance entre 25 % et 90 %, petit bonus d'équipement. Un échec use toute l'équipe sans la tuer.
- Un défi réussi donne 1,4 fois l'XP de base. PV et attaque des boss 10 à 50 baissés de 4 à 14 %.

## Dependances

À livrer avec CDI-175, dont ce ticket corrige le défaut restant sur les défis.

## Criteres d'acceptation

- [x] Une commande de Forge refusée ne coûte rien.
- [x] Aucun cycle fabrication-recyclage n'est profitable.
- [x] Aucun défi n'est gagné ou perdu d'avance, même avec 1 de chance.
- [ ] L'utilisateur valide la Forge, les défis et les boss en jeu.

## Tests

Tests unitaires, simulations, `test:xp-tier1`, `test:forge-progression`, mises en page, types, lint, build.

## Validation manuelle

Nouvelle partie : construire la Forge à l'étage 6, affronter le boss de l'étage 10, forger pour un héros si l'équipe perd, puis réessayer.

## Preservation

Objets, plans, matériaux et niveaux de Forge déjà acquis.

## Risques

Le joueur occasionnel garde beaucoup d'or inutilisé en fin de partie.

## Handoff

En place dans la version locale, non validé en jeu. `test:xp-tier1` passe sur 208 parties : le Roi tombe au niveau médian 25 pour les deux joueurs, en 10,3 h (soigneux) et 11,5 h (occasionnel). `test:forge-progression` manque un objectif : 67 % des parties portent un objet forgé de niveau 1 à 10 au lieu de 80 %, car la Forge 2 ouvre devant le boss de l'étage 10 et le joueur simulé préfère l'attendre ; les niveaux suivants sont à 96-97 %. Les anciens scripts de butin (`scripts/test-loot-idle-*.mjs`, `scripts/test-loot-town-policy.mjs`) ne suivent pas les nouvelles règles ; `scripts/run-loot-economy-harness.mjs` était déjà cassé avant ce ticket. Le ticket attend une place dans Doing (trois au plus).
