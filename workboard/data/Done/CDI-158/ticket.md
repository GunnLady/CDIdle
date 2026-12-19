---
id: CDI-158
title: Stabiliser les tests navigateur instables de la scène de combat
status: Done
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

- [x] Chaque assertion booléenne des tests cinema nomme la valeur fautive.
- [x] Cause de l'échec cinema identifiée ou, à défaut, mesures stabilisées.
- [x] Borne `actorRatio` justifiée (arrondi démontré) ou laissée inchangée.
- [x] `npm.cmd run test:layout-browser -- dungeonCombat --repeat-each=5` sans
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

### Clôture au 19 décembre 2026

Causes, reproduites volontairement :

- **Cinema** : `data-asset-status="ready"` signifie que l'adresse est connue, pas que l'image est décodée. Avec des
  images retardées de 400 ms, les six tests sans attente échouaient sur `toBe(true)`. Tous attendent maintenant le
  décodage, et chaque assertion nomme la valeur fautive.
- **Packs UnderCity** : `src/index.css` importe Google Fonts, dont la lenteur retient chaque chargement de page. Avec
  2 s de retard, le test expire. La suite tourne désormais hors ligne, avec les polices de repli : elle ne voit plus un
  défaut propre aux vraies polices. Le test, qui chargeait toutes les rencontres en 20 s, est découpé par zone.
- **Rechargements** : Vite rechargeait les pages à chaque fichier du rapport de couverture (5 291 fois dans la journée).
  Le serveur lancé par Playwright ne surveille plus les fichiers, et `vite.config.ts` ignore `coverage/` et
  `test-results/`. Écart assumé au périmètre : réglage du serveur de développement, sans effet sur le build.
- **Trésor** : `actorRatio` était mesuré pendant l'arrivée du coffre (corrigé avec CDI-128). Bornes inchangées.

Page Héros : échec non reproduit, message d'origine perdu ; même dépendance aux polices, cause probable non prouvée.

Répétitions ×5 (275 exécutions) : 273 réussies. Les deux échecs : le test UnderCity alors non découpé, puis réussi 85
fois sur 85 avec ses voisins ; et un combat rechargé par une modification du code pendant le test.

Limite : ne pas lancer la couverture Vitest en même temps que les tests navigateur. Avec tous les cœurs occupés,
l'animation du bouclier (2,28 s pour 2,4 s disponibles) a été coupée une fois.
