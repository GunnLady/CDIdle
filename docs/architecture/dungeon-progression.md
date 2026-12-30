# Progression autoritaire du donjon

`supabase/functions/game-api/dungeon-authority.ts` porte la navigation
canonique : cinq salles à l'étage 1, puis cinq salles supplémentaires par
étage jusqu'au plafond de 50 à partir de l'étage 10. La victoire dans la
dernière salle réelle ouvre l'étage suivant. Le record reste monotone et la
sélection est limitée aux étages déjà atteints. Le combat et
les rencontres sont résolus par le domaine autoritaire partagé.

## Objectifs

- Éviter le double scaling historique entre statistiques de catalogue et
  multiplicateur global d'étage.
- Placer les boss nommés aux étages 10, 20, 30, 40 et 50.
- Faire arriver les Novices au niveau 10 lorsque plusieurs bâtiments de classe
  sont accessibles, sans créer d'or passif ni de mode de farm dédié.
- Conserver les étages déjà sécurisés comme voie de récupération rejouable.

## Courbe des rencontres ordinaires

Le budget d'une rencontre est interpolé entre les ancres suivantes. Le monstre
tiré conserve une variation d'archétype plafonnée entre 75 % et 130 % du budget.

| Étage | Attaque | XP | Or |
| ---: | ---: | ---: | ---: |
| 1 | 4 | 14 | 4 |
| 3 | 6 | 18 | 4 |
| 5 | 8 | 24 | 5 |
| 10 | 10 | 36 | 6 |
| 20 | 17 | 50 | 18 |
| 30 | 24 | 62 | 45 |
| 40 | 34,5 | 98 | 105 |
| 50 | 45 | 145 | 200 |

Ces ancres sont celles du mode normal (CDI-171) : un groupe bat le Roi des Rats
vers le niveau 24. Les anciennes valeurs hautes sont gardées dans CDI-172 pour
le mode difficile.

La dernière salle de chaque étage est un mini-boss d'élite aux étages
ordinaires. Aux étages 10, 20, 30, 40 et 50, elle utilise dans l'ordre le
registre des cinq boss nommés et
leur table de butin autoritaire. Tous les tirages restent canoniques.

## Salles de boss (CDI-175)

Un boss est un combat difficile qu'une équipe complète et bien préparée gagne le
plus souvent. Sa force est écrite dans `BOSSES_LIBRARY`, pas déduite du budget de
l'étage. Dans un combat de groupe, les PV sont partagés entre les ennemis.

| Étage | PV | Attaque | Joueur soigneux | Joueur occasionnel |
| ---: | ---: | ---: | ---: | ---: |
| 5 (élite) | environ 1 100 | environ 23 | 67 % | 76 % |
| 10 | 1 940 | 50 | 71 % | 57 % |
| 20 | 3 080 | 104 | 81 % | 76 % |
| 30 | 3 240 | 110 | 86 % | 76 % |
| 40 | 5 720 | 161 | 95 % | 71 % |
| 50 | 6 530 | 188 | 86 % | 86 % |

Les pourcentages sont les victoires au premier essai de joueurs simulés qui
utilisent la Forge, avec 21 équipes par profil (CDI-177) : une différence de dix
points peut venir du hasard.

Le renfort de l'élite de l'étage 5 est dans `ELITE_STRENGTH`. Les autres élites
n'en ont pas.

La salle du boss reste fermée tant que l'équipe est trop petite : trois héros à
l'étage 5, quatre à l'étage 10 (`BOSS_ROOM_REQUIRED_HEROES`). Un héros tombé
compte. Une salle déjà franchie reste ouverte. Devant la porte, l'exploration
automatique s'arrête, le serveur refuse d'avancer (`BOSS_ROOM_CLOSED`) et le
retour en ville garde les gains. L'écran du donjon annonce la prochaine porte dès
le premier étage.

Pour qu'un joueur puisse recruter en arrivant à la porte, les deux premiers
niveaux du Campement ne demandent pas de minerai et peu de pierre, et un héros
coûte `50 + 75 × nombre de héros`.

## XP de groupe et première sécurisation

Chaque héros actif reçoit une part du budget d'XP selon la taille du groupe :

| Héros actifs | Part par héros |
| ---: | ---: |
| 1 | 100 % |
| 2 | 50 % |
| 3 | 40 % |
| 4 | 35 % |

La première victoire dans la dernière salle ajoute une prime déterministe d'or et un pool
d'XP soumis au même partage. Cette prime n'est pas rejouée sur un étage déjà
sécurisé. Les seuils de niveau restent inchangés.

L'or des coffres et des rencontres non combattues dérive du même budget que les
combats ordinaires : coffre et énigme ×2, embuscade ×1, négociation ×3. La
longueur croissante des étages n'est donc plus doublée par une seconde formule
linéaire indépendante.

## Économie des vocations T1

Les sept bâtiments de classe deviennent indépendants dès l'étage 3. Ils ont
tous pour unique socle Campement niveau 1 et Mine niveau 1. Leur premier niveau
coûte désormais entre 300 et 600 or, avec des besoins matériels également
réduits. Caserne, Poste de chasse, Repaire et Église coûtent ensemble 1 400 or.
Leur chaîne commune de prérequis ajoute 295 or, soit un besoin réel de 1 695 or.
Les primes de première sécurisation des étages 1 à 7 apportent 950 or, sans
revenu d'or passif. Elles financent le socle et au moins une voie ; les salles
ordinaires, coffres et rencontres complètent progressivement le budget de trois
ou quatre voies avant le niveau 10, sans créer plusieurs milliers d'or de
surplus.

## Simulation de contrôle

La simulation de réglage exécute les vraies commandes de donjon, le RNG et la
progression. Les héros vaincus sont soignés et réactivés entre deux tentatives ;
les héros supplémentaires démarrent avec le groupe afin d'isoler l'effet du
partage d'XP, sans simuler le coût de recrutement.

Sur 20 seeds par taille après réglage de la longueur des étages et de
l'attrition initiale :

| Groupe | Tous niveau 10 avant 750 rencontres | Étage médian |
| ---: | ---: | ---: |
| 2 | 20/20 | 10 |
| 3 | 20/20 | 11 |
| 4 | 20/20 | 12 |

Ces chiffres sont un contrôle d'équilibrage, pas un contrat de replay. La
simulation ne dépense pas les ressources de la ville ; la viabilité économique
est donc couverte séparément par les contrats de primes, prérequis et coûts dans
`tests/unit/dungeonProgression.test.ts`.
