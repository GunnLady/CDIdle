---
id: CDI-158
title: Stabiliser les tests navigateur instables de la scène de combat
status: ToDo
area: testing
priority: P2
size: S
risk: low
source: Constat du 30 novembre 2026 pendant les contrôles de CDI-114
depends_on: []
blocks: []
github_issue: null
related_docs: ["tests/browser/dungeonCombatScene.responsive.browser.spec.ts","playwright.layout.config.ts","docs/development/agent-windows-shell.md"]
---

# CDI-158 — Stabiliser les tests navigateur instables de la scène de combat

## Objectif

Rendre déterministes les tests Chromium `dungeonCombatScene.responsive` qui
échouent par intermittence, sans masquer un vrai défaut de rendu.

## Resultat utilisateur

Aucun effet joueur direct : une suite navigateur fiable, dont un échec désigne
un vrai défaut de rendu.

## Contexte

Le 30 novembre 2026, pendant les contrôles de CDI-114 :

- 1re exécution de `npm.cmd run test:layout-browser -- dungeonCombat` :
  4 échecs « loads all twenty … across the five PC cinema review pages »
  (classes différentes selon l'exécution), tous en
  `expect(received).toBe(true)` sans message ;
- 2e exécution : 1 seul échec (Druid), réussi relancé seul ;
- `--repeat-each=2` du fichier : 1 échec « keeps treasure and rest scenes
  composed at 1024px PC width », `actorRatio` 1.5988 pour un minimum de 1.6 ;
- ensuite 83 exécutions sans échec (27 cinema seuls ×3, suite
  `dungeonCombat` ×2).

Les traces des échecs cinema ont été écrasées : l'assertion exacte est
inconnue. Ces pages n'affichent aucun marqueur d'effet : rien n'indique un
lien avec CDI-114. Consigné ici plutôt que corrigé sans preuve dans ce lot.

## Perimetre autorise

- Ajouter un message explicite à chaque `toBe(true)` des tests cinema
  (dimensions naturelles, alignement du pivot, nom de source attendu) afin
  d'identifier la prochaine assertion qui échoue.
- Remplacer les mesures ponctuelles par des attentes stabilisées (`expect.poll`
  ou attente de décodage/disposition) lorsque la mesure dépend du chargement.
- Ajuster une borne au sous-pixel seulement si l'écart mesuré est démontré
  comme un artefact d'arrondi.

## Hors perimetre

- Assets, catalogue visuel, rendu de la scène ou règles de mise en page.
- Retries globaux Playwright pour masquer l'instabilité.

## Contrat d'implementation

- Modifier uniquement les tests et, si nécessaire, la configuration Playwright
  de layout ; aucun changement de code applicatif.
- Toute borne modifiée est justifiée par une mesure documentée dans le handoff.

## Dependances

Aucune.

## Criteres d'acceptation

- [ ] Chaque assertion booléenne des tests cinema nomme la valeur fautive.
- [ ] Cause de l'échec cinema identifiée ou, à défaut, mesures stabilisées.
- [ ] Borne `actorRatio` justifiée (arrondi démontré) ou laissée inchangée.
- [ ] `npm.cmd run test:layout-browser -- dungeonCombat --repeat-each=5` sans
      échec.

## Tests

`npm.cmd run test:layout-browser -- dungeonCombat --repeat-each=5`,
`npm.cmd run lint -- --quiet`, `npm.cmd run board:validate`.

## Validation manuelle

Aucune : contrôle uniquement automatisé.

## Preservation

- Couverture inchangée : mêmes pages cinema, mêmes vingt sprites par classe,
  mêmes contrôles de proportion et de pivot.
- Pas de retry global ni de test désactivé.

## Risques

- Assouplir une borne et laisser passer une vraie régression de proportion.
- Ne pas reproduire l'échec et conclure trop tôt.

## Handoff

Assertion fautive identifiée, cause, correctif, et résultat de
`--repeat-each=5`.
