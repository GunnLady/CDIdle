---
id: CDI-169
title: Simuler une partie complète au plus près du vrai jeu
status: Done
area: gameplay
priority: P2
size: M
risk: low
source: Demande utilisateur du 29 décembre 2026 - réparer la simulation d'XP et la rapprocher le plus possible de la réalité
depends_on: []
blocks: []
github_issue: null
related_docs: ["tests/helpers/simulatedPlayer.ts","tests/helpers/heroXpTier1Campaign.ts","tests/simulation/heroXpTier1Simulation.test.ts","docs/development/hero-xp-progression-simulation.md"]
---

# CDI-169 — Simuler une partie complète au plus près du vrai jeu

## Objectif

Rejouer une vraie partie, de la fondation de la cité au niveau 40, au plus près du jeu.

## Resultat utilisateur

Les durées et les taux annoncés par la simulation sont ceux qu'un joueur rencontrerait.

## Contexte

La simulation échouait depuis le 9 septembre 2026 : elle ne répondait jamais au choix de jalon. Elle partait aussi avec quatre héros et les bâtiments offerts, changeait l'équipement en expédition et comptait un temps fixe par ligne de combat.

## Perimetre autorise

Simulations et leurs aides de test, documentation de la simulation.

## Hors perimetre

- Changer l'équilibrage ou les objectifs de durée.
- Corriger l'expédition bloquée (CDI-170).
- Réparer `run-loot-economy-harness.mjs`, déjà en panne pour la même raison.

## Contrat d'implementation

Le joueur simulé n'envoie que les commandes du jeu ; un refus imprévu fait échouer la simulation. Le temps vient de la lecture à l'écran.

## Dependances

Aucune.

## Criteres d'acceptation

- [x] La partie commence comme dans le jeu : une cité vide et deux héros choisis parmi cinq.
- [x] Chaque action passe par la commande que le jeu envoie ; un refus imprévu fait échouer la simulation.
- [x] Bâtiments, recrues et fabrication sont payés avec les gains réels.
- [x] Équipement et vocation ne changent qu'en ville.
- [x] Le temps est celui de la lecture à l'écran, à vitesse normale.
- [x] Les deux joueurs types atteignent le niveau 40 à quatre héros.

## Tests

`test:xp-tier1`, `test:forge-progression`, `test:simulations`, choix de jalon, types, lint.

## Validation manuelle

Aucune : rien ne change à l'écran. L'utilisateur juge les durées obtenues.

## Preservation

Le jeu n'est modifié que par CDI-170 ; les seuils d'équilibrage restent tels quels.

## Risques

Le joueur simulé suit une stratégie simple ; une autre stratégie donnerait d'autres durées.

## Handoff

- 100 parties complètes au niveau 40, sans refus du serveur ; médianes 18,3 h (optimisé) et 21,4 h (moyen).
- Mur après le niveau 33 : 45 minutes par niveau, puis 2 heures au niveau 39.
- Ces deux constats (durée et Forge 8 inaccessible) sont repris par CDI-171.
- Bug trouvé et corrigé à part : CDI-170.
