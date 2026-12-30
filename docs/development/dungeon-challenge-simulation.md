# Simulation des épreuves non-combat

## Objectif

Cette simulation vérifie la courbe de difficulté, la probabilité exacte et la
sélection du héros pour les six épreuves non-combat du donjon.

```powershell
Set-Location D:\codex\CDIdle
npm.cmd run test:dungeon-challenge-simulation
```

Elle ne démarre ni Vite, ni Supabase, ni Docker et ne nécessite aucun compte.

## Moteur utilisé

Les tests importent directement `shared/domain/dungeon-challenges.ts`, qui est
également utilisé par le moteur autoritaire. Ils ne copient donc ni la formule,
ni les couples d'attributs, ni la courbe de difficulté.

La génération des profils utilise les vraies règles du jeu :

- génération autoritaire des statistiques de Novice ;
- croissance Novice jusqu'au niveau 10 inclus ;
- croissance de la classe Tier 1 à partir du niveau 11 ;
- huit points par niveau Tier 1 avec la répartition canonique 80/20 ;
- source RNG déterministe injectée.

## Règle validée

```text
score = attribut A + attribut B + (somme des niveaux des objets portés / 12, arrondie en dessous)
chance = part des valeurs 1..LUK qui, ajoutées au score, atteignent la difficulté
chance gardée entre 25 % et 90 %, arrondie au pour cent
réussite si un jet de 1 à 100 atteint 101 - chance
```

Pour Embuscade et Négociation, `LUK` participe volontairement au score et au
jet. Le héros choisi est celui qui maximise la probabilité exacte de réussite.
Les égalités sont départagées par score, puis par LUK, puis par l'ordre stable
du groupe.

Un échec ne donne aucune XP et laisse avancer la salle. Il use l'équipe avant le
boss : piège et embuscade retirent à chaque héros 10 % de ses PV max, obstacle
7 %, énigme et rituel 20 % du mana max. Un échec ne fait jamais descendre un
héros sous 10 % de ses PV max. La négociation coûte 3 % de l'or, plafonnés à
trois gains de combat ordinaire du même étage.

## Courbe canonique du runtime

Le runtime et la simulation dédiée appliquent la courbe versionnée
`undercity-normal-mode-v5`, calibrée par type sur un groupe réel de quatre
héros. Les valeurs intermédiaires sont interpolées et arrondies ; chaque
courbe reste monotone, y compris après la dernière ancre. Le seuil effectif
ajoute ensuite un décalage global de `+2`.

| Défi | Ancres `étage:difficulté` |
|---|---|
| Piège | `1:18, 5:26, 10:37, 15:48, 20:56, 30:67, 40:79, 50:86` |
| Énigme | `1:19, 5:26, 10:39, 15:49, 20:57, 30:70, 40:80, 50:88` |
| Embuscade | `1:21, 5:27, 10:38, 15:44, 20:48, 30:52, 40:56, 50:57` |
| Rituel | `1:18, 5:25, 10:37, 15:47, 20:53, 30:68, 40:77, 50:87` |
| Obstacle | `1:18, 5:24, 10:35, 15:42, 20:48, 30:55, 40:62, 50:62` |
| Négociation | `1:20, 5:27, 10:37, 15:42, 20:47, 30:55, 40:56, 50:60` |

La salle ne modifie pas la difficulté : le seuil reste lisible pendant un
étage. En progression, la courbe est portée par les paliers d'étage. En farm,
elle ajoute `2` points par niveau entier du groupe au-dessus du niveau 20 afin
que la Cour ne devienne pas progressivement triviale.

## Scénarios simulés

La simulation couvre :

- les six couples d'attributs ;
- les neuf classes Tier 1 ;
- un groupe équilibré de quatre spécialistes ;
- les étages 10, 20, 30, 40 et 50 avec un niveau adapté proche de la moitié de
  l'étage ;
- un groupe cinq niveaux en retard, adapté et cinq niveaux en avance ;
- la sélection par probabilité face à la sélection historique par score brut ;
- les limites de 25 % et 90 % ;
- l'interpolation, l'extrapolation et un unique jet RNG.

Les profils cinq niveaux en retard et en avance encadrent ce ratio observé. Le
harness 100 seeds reste la preuve statistique principale de la relation réelle
entre étage, équipement et niveau du groupe.

## Résultat attendu

La commande doit finir avec un code nul et un résumé Vitest concis. Une
modification des ancres, des couples, de la croissance, de la sélection ou du
nombre de jets provoque un échec explicite.

La simulation valide le domaine. Le transcript et les conséquences réelles
restent couverts par les golden tests du moteur autoritaire, et l'affichage par
les tests de `DungeonPanel` ainsi que le build de production.

Le harness de campagne `npm.cmd run test:xp-tier1` complète cette preuve avec
100 seeds distinctes, chacune rejouée sous les profils optimisé et moyen. Sa
cible est `66,7 %` de réussite globale, avec une enveloppe explicite par bande
et par type. Toutes les bandes visent la même réussite. Les mesures courantes sont dans
[`hero-xp-progression-simulation.md`](hero-xp-progression-simulation.md).

Le choix du candidat et la résolution conservent exactement un tirage RNG par
tentative. La calibration modifie uniquement le seuil effectif ; elle n'ajoute
aucun tirage et ne garantit pas chaque défi isolé.
