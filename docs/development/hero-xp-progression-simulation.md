# Simulation de progression d'XP des héros

## Objectif

Les tests distinguent deux courbes canoniques complémentaires :

- `xpNeeded(level)` : coût du prochain niveau, modèle
  `quick-start-v3` ;
- `xpGained(floor, source)` : budget attribué par le contenu, modèle
  `level-aligned-v4`.

La première dépend uniquement du niveau du héros, jamais de sa classe ni de
son tier. La seconde dépend de l'étage et de la source de récompense. Leur
rapport doit produire un léger ralentissement de la progression, dans l'esprit
des idle games. Le mode normal se termine au Roi des Rats, vers le niveau 24
(CDI-171) ; les niveaux suivants attendent le mode difficile (CDI-172).

## Commandes

`run-loot-economy-harness.mjs` ne fonctionne plus depuis les jalons du
9 septembre 2026 : il modifie le texte de l'ancienne campagne.

```powershell
npm.cmd run test:xp-simulation
npm.cmd run test:xp-tier1
npm.cmd run test:item-progression
npm.cmd run test:forge-progression
npm.cmd run test:xp-tier-projection
```

`test:xp-tier1` est la preuve principale du contenu réel T0/T1. La commande
lance 100 seeds déterministes sous deux profils d'équipement, soit 200
campagnes, réparties par défaut en dix processus de dix seeds, puis fusionne
exactement leurs compteurs. Chaque campagne est une partie complète, jouée par
`tests/helpers/simulatedPlayer.ts` avec les seules commandes que le jeu envoie :

- cité vide et deux héros choisis parmi cinq ; bâtiments, recrues, forge et
  fabrication payés avec les gains réels ;
- équipement et vocation changés en ville seulement ; retour en ville au jalon
  pour un héros à terre, une vocation à choisir, l'étage 50, puis pour un nouvel
  objet (profil optimisé) ou tous les dix étages (profil moyen) ;
- repos complet avant de repartir ; la partie s'arrête à la première victoire sur
  le Roi des Rats ;
- temps de lecture à l'écran calculé par `getEncounterPlaybackDurationMs` à
  vitesse normale, plus l'attente de l'exploration automatique.

Un refus imprévu du serveur fait échouer la partie : c'est ainsi que
l'expédition bloquée de CDI-170 a été trouvée.

Le rapport agrégé trace les deux courbes, les jalons P10/médiane/P90, la part
d'XP de chaque source et les réussites de défis par bande et par type. La
commande échoue si :

- les 100 seeds ne sont pas présentes exactement une fois dans chacun des deux
  profils ;
- une campagne ne bat pas le Roi des Rats ;
- la médiane d'un profil au Roi sort du niveau `23 à 25` ou de `8 à 13 heures` ;
- le taux global des défis sort de `66,7 % ± 2 points` ;
- une bande de niveaux sort de l'enveloppe `60 à 74 %` ;
- un type de défi sort de l'enveloppe globale `40 à 95 %` ;
- le coût médian par niveau ne ralentit pas strictement entre les phases
  1–10, 10–15 et 15–20.

Le moteur de campagne réutilisable se trouve dans
`tests/helpers/heroXpTier1Campaign.ts`. Le test Vitest porte les assertions et
la sérialisation machine ; `scripts/run-xp-tier1-shards.mjs` distribue les
seeds, fusionne les compteurs et vérifie les tolérances. Les variables
`XP_SHARD_COUNT` et `XP_SEEDS_PER_SHARD` permettent un passage exploratoire
plus court sans changer le défaut `10 × 10`. `XP_SEED_STRIDE` permet
d'échantillonner régulièrement une plage plus large pendant la calibration.
`XP_DIAGNOSTICS=1` ajoute les
seuils isotones calculés depuis les distributions score/LUK par étage.

Chaque exécution conserve son résultat sous
`test-results/xp-tier1/<horodatage>.json` et actualise
`test-results/xp-tier1/latest.json`. L'artefact est écrit avant l'échec
terminal éventuel et contient la configuration, le statut, les violations, les
résumés, les agrégats et les rapports par campagne. Une erreur de shard produit
également un artefact avec la phase et la trace de l'erreur. Le dossier reste
local et ignoré par Git. `XP_OUTPUT_DIRECTORY` permet de choisir une autre
cible explicite.

### Progression canonique des objets

`test:item-progression` rejoue les mêmes 200 campagnes avec le catalogue et le
moteur autoritaires réellement utilisés en production. Les combats, événements,
tirages de loot, vocations, restrictions de niveau et de classe, attrition,
récupération et commandes d'équipement restent ceux du moteur autoritaire.

Les 48 bases actives couvrent tous les cinq niveaux jusqu'au niveau 40. Le
moteur applique une courbe de puissance de base
`1 / 1,3 / 1,75 / 2,4 / 3,3 / 4,7 / 6,2 / 8 / 10` aux niveaux
`1 / 5 / 10 / 15 / 20 / 25 / 30 / 35 / 40`, puis les multiplicateurs de
rareté explosifs canoniques. Les modificateurs identiques d'une base sont
fusionnés avant la mise à l'échelle. Les objets de recrutement et de rank-up
restent leurs modèles legacy fixes et sont simulés tels quels.

Le rapport mesure les objets dans les cinq tranches exactes `1–5`, `6–10`, …,
`21–25` (qui contient aussi les rares niveaux au-dessus), séparément des bandes plus larges utilisées pour calibrer les défis :

- les drops, leur niveau requis moyen et leur disponibilité immédiate par
  niveau ;
- la distribution des raretés ;
- les changements acceptés par l'autorité d'inventaire ;
- le gain relatif moyen et maximal de chaque changement, ainsi que le maximum
  porté explicitement par une rareté rare, épique ou légendaire ;
- la contribution de l'équipement à la puissance moyenne du groupe, calculée
  par différence avec les mêmes héros sans équipement. Les niveaux, classes et
  passifs ne peuvent donc pas valider artificiellement cette métrique.

La commande conserve tous les seuils XP et défis du harness canonique. Elle
vérifie aussi, pour chaque profil, une disponibilité minimale de
`50 / 50 / 55 / 60 / 65 %`, au moins une amélioration rentable
par tranche, une contribution d'équipement strictement croissante, au moins
trois raretés représentées avec 10 % de rare+ après le niveau 10, et au moins
un jackpot rare+ supérieur à `100 %` après le niveau 10. Le gain
relatif moyen reste rapporté mais n'est plus utilisé comme seuil rigide : il
dépend directement de l'équipement déjà accumulé et de la fréquence de revue
du profil.

Le harness reste un outil de calibration intégré : il exerce les restrictions,
profils, loot, attrition, vocations et commandes d'équipement réels. Il ne
remplace pas le contrôle du ressenti dans l'application.

### Harness de progression Forge

`test:forge-progression` exerce les mêmes campagnes jusqu'au Roi des Rats. Par défaut,
il lance 100 seeds distinctes en dix processus de dix. `FORGE_SHARD_COUNT` et
`FORGE_SEEDS_PER_SHARD` permettent une passe plus courte ; `FORGE_ENFORCE=0`
affiche les écarts sans faire échouer la commande.

Le scénario utilise les commandes et règles runtime partagées pour le donjon,
le loot, la production idle, les vocations, les bâtiments, la Forge, les plans,
l'inventaire et les calculs d'objets. Il part d’une cité vide et paie
réellement chaque bâtiment, forge comprise. Seule la stratégie du groupe reste propre au harness :
allocation, choix de recette, acceptation, équipement et recyclage. Aucun
matériau ni plan futur n'est injecté.

Les objectifs bloquants sont : 100 % des campagnes au Roi des Rats, 100 % avec
Forge 4, au moins 95 % avec un plan évolutif, puis un objet forgé porté dans
chaque tranche de Forge pour 80 % des campagnes. CDI-177 remplace ainsi l'ancienne
cible « craft utile dans le premier tiers de la tranche » : la Forge sert à
combler un manque ou à préparer un boss. Le joueur soigneux fabrique jusqu'à dix
objets par visite tant qu'il peut espérer mieux, l'occasionnel deux.

## Résultat courant : équilibre global, 100 parties complètes par profil

Mesure du 30 décembre 2026, après CDI-177, sans fabrication : 200 parties sur 200
battent le Roi des Rats. Niveau et heures médians à la première victoire :

| Boss | Optimisé | Moyen |
|---:|---:|---:|
| 10 | 13,5 · 2,2 h | 13,75 · 2,6 h |
| 20 | 17 · 4,1 h | 17,25 · 4,5 h |
| 30 | 20 · 5,9 h | 20 · 6,6 h |
| 40 | 22 · 8,0 h | 23 · 8,9 h |
| 50 | 25 · 10,6 h | 25,25 · 11,6 h |

Défis réussis par bande de niveaux : 62 % (1–9), 68 % (10–14), 68 % (15–19) et
69 % (20–40).

Deux objectifs ne sont pas atteints :

- `test:xp-tier1` : le joueur moyen bat le Roi au niveau 25,25, pour un maximum
  de 25.
- `test:forge-progression`, 100 parties : un objet forgé est porté dans 91 / 69 /
  95 / 95 % des parties en 1–10 / 11–15 / 16–20 / 21–25. La tranche 11–15 manque
  la cible de 80 %.

## Après CDI-175 : boss difficiles, 30 parties complètes par profil

Mesure du 30 décembre 2026, après CDI-175 : 60 parties sur 60 battent le Roi des
Rats, sans refus du serveur. Niveau et heures médians à la première victoire :

| Boss | Optimisé | Moyen |
|---:|---:|---:|
| 10 | 12,5 · 2,2 h | 14 · 2,6 h |
| 20 | 16,75 · 3,8 h | 17,75 · 4,9 h |
| 30 | 19,75 · 5,4 h | 20,75 · 7,5 h |
| 40 | 22 · 7,7 h | 23 · 9,9 h |
| 50 | 24,25 · 9,6 h | 25 · 12,0 h |

La commande échoue encore sur les défis : 74,3 % de réussite au lieu de 66,7 %,
surtout aux niveaux 1 à 14 (83 à 85 %). Les héros montent plus vite, donc ils
arrivent plus forts devant les mêmes défis.

## Après CDI-171 : 24 parties complètes par profil

Mesure du 29 décembre 2026, après CDI-171 : 48 parties sur 48 battent le Roi des
Rats, sans refus du serveur. Niveau et heures médians à la première victoire :

| Boss | Optimisé | Moyen |
|---:|---:|---:|
| 10 | 8,5 · 1,7 h | 12 · 2,0 h |
| 20 | 16,5 · 4,4 h | 17 · 4,9 h |
| 30 | 18,75 · 6,1 h | 19,25 · 6,9 h |
| 40 | 21,5 · 8,0 h | 21,75 · 8,7 h |
| 50 | 23,75 · 10,1 h | 24 · 10,7 h |

Les défis réussissent à 65,4 %. La Forge 5 est toujours achetée, mais
`test:forge-progression` échoue encore : le premier objet utile fabriqué arrive
trop tard dans chaque tranche de niveaux.

## Avant CDI-171 : 50 parties jusqu'au niveau 40 par profil

Mesure du 29 décembre 2026, après CDI-170 : 100 parties sur 100 au niveau 40,
aucun refus du serveur. Heures de jeu, P10 / médiane / P90 :

| Niveau | Optimisé | Moyen |
|---:|---:|---:|
| 10 | 2,2 / 2,4 / 2,8 | 2,7 / 3,3 / 4,5 |
| 20 | 4,4 / 4,8 / 5,2 | 5,2 / 5,8 / 6,8 |
| 30 | 8,0 / 8,7 / 9,5 | 9,1 / 10,3 / 11,5 |
| 35 | 10,5 / 11,9 / 13,6 | 12,5 / 13,9 / 15,1 |
| 40 | 16,7 / 18,3 / 21,0 | 19,0 / 21,4 / 22,5 |

Un niveau prend 20 à 40 minutes jusqu'au niveau 33, puis 45 minutes au niveau 34
et 2 heures au niveau 39. Le Roi des Rats tombait vers le niveau 34 et la
Forge 8 demandait un étage inaccessible : CDI-171 corrige les deux.

## Résultat du 8 septembre 2026, avant la partie complète

La validation complète du 8 septembre 2026 termine les 200 campagnes. Le
profil optimisé atteint le niveau 40 en médiane à `12,60 h`, avec un intervalle
P10–P90 de `11,91–13,71 h`. Le profil moyen atteint la médiane à `12,65 h`,
avec un intervalle P10–P90 de `12,01–13,67 h`. Les deux profils terminent
`100/100`, avec une médiane de `4 235` explorations et trois boucles de Cour.

Le taux global des défis est `66,10 %`. Les bandes 1–9, 10–19, 20–29, 30–34
et 35–40 donnent `63,96 / 70,83 / 74,05 / 72,40 / 58,69 %`. Les contrôles par
type, disponibilité, puissance croissante, diversité de rareté et jackpot
rare+ passent également.

## Résultat historique legacy sur 100 seeds

Validation du 4 septembre 2026 avec le catalogue `level-bands-v1`, la rareté
explosive et la difficulté `party-four-two-thirds-v2`. Ce résultat précède le
passage du harness à l'autorité UnderCity et ne constitue plus la preuve
produit courante :

| Niveau de groupe | P10 | Médiane | P90 |
|---:|---:|---:|---:|
| 10 | 240 | 267 | 296 |
| 20 | 875 | 929 | 1 030 |
| 30 | 1 771 | 1 895 | 2 118 |
| 35 | 2 438 | 2 680 | 3 051 |
| 40 | 3 389 | 3 711 | 4 156 |

Le taux global des défis est `66,65 %`. Par bande de niveaux, il vaut
`67,47 / 66,58 / 65,54 / 65,32 / 68,57 %`. Les 30 cellules type × bande
respectent la tolérance.

Parts d'XP observées : combat régulier `53,21 %`, défis `29,65 %`, premier
clear `7,39 %`, élites `3,86 %`, trésors `3,09 %`, repos `2,04 %` et boss
majeurs `0,76 %`.

La mesure `xpNeeded / xpGained moyen` passe de `11,9` explorations au niveau 1
à `51,0` au niveau 9, `77,5` au niveau 19, `122,3` au niveau 29, `172,7` au
niveau 34 et `199,9` au niveau 39. Les coûts médians par niveau des cinq phases
sont strictement croissants : la progression ralentit sans mur brutal avant 40.

| Niveaux héros | Drops utilisables | Niveau objet moyen | Gain moyen accepté | Gain maximal | Jackpot rare+ | Puissance équipement |
|---:|---:|---:|---:|---:|---:|---:|
| 1–5 | 79,2 % | 2,8 | 233,16 % | 7 646,67 % | 727,35 % | 287,7 |
| 6–10 | 68,2 % | 7,7 | 130,18 % | 4 872,45 % | 1 616,64 % | 1 014,8 |
| 11–15 | 60,6 % | 13,3 | 28,58 % | 1 032,03 % | 1 032,03 % | 2 857,0 |
| 16–20 | 69,8 % | 17,2 | 15,60 % | 412,49 % | 412,49 % | 5 244,4 |
| 21–25 | 74,5 % | 22,1 | 17,92 % | 393,22 % | 393,22 % | 8 733,9 |
| 26–30 | 81,6 % | 27,4 | 17,16 % | 383,63 % | 383,63 % | 14 645,8 |
| 31–35 | 87,1 % | 32,6 | 14,20 % | 516,03 % | 516,03 % | 24 394,4 |
| 36–40 | 92,2 % | 36,9 | 14,53 % | 347,45 % | 347,45 % | 39 712,0 |

Le burst initial correspond aux premiers remplacements des starters. Les deux
cadeaux legacy du rank-up T1 amortissent ensuite la tranche 11–15 : après leur
attribution, moins de drops constituent immédiatement un gros remplacement.
La contribution propre de l'équipement reste strictement croissante et les
jackpots de rareté dépassent encore 100 % après le niveau 10.

## Autres simulations

`test:xp-simulation` compare les modèles historiques sur des campagnes plus
courtes et conserve un mode isolé ainsi qu'un mode avec attrition. Ses groupes
gardent leur équipement de départ : depuis CDI-175, aucun ne passe le boss de
l'étage 10, et la simulation le vérifie.
`test:xp-tier-projection` projette les tiers T2/T3 encore absents ; ses
résultats ne sont pas une règle runtime et devront être remplacés par une
simulation autoritaire lorsque leur contenu existera. Avec les ancres finales
L20/L30 et `8,704 s` visibles par exploration, le profil progressif donne
`6 434` explorations et `15,6 h` du niveau 1 au niveau 99.

## Limites

- Les deux profils encadrent la gestion d'un joueur, mais leur plan de cité, leurs
  vocations et leurs choix de jalon restent des hypothèses.
- Le joueur regarde sans pause et à vitesse normale ; ×2 et absences ne sont pas
  simulés.
- Le temps simulé couvre les événements de transcript et la récupération,
  mais pas la latence réseau, les décisions humaines ni les retours en ville.
- Les chances nulles restent mesurées et visibles. Elles ne signifient pas que
  le groupe échoue toujours : le héros le mieux adapté est choisi sur les six
  types rencontrés et l'objectif porte sur la campagne réelle agrégée.
- Le ressenti final doit encore être confirmé dans l'application ; le harness
  prouve le comportement du moteur, pas le plaisir du joueur.
