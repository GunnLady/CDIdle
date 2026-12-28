---
id: CDI-162
title: Donner à chaque type d'arme son effet d'attaque de base
status: Done
area: frontend
priority: P1
size: M
risk: medium
source: Demande utilisateur du 28 décembre 2026 - toutes les attaques de base se ressemblent
depends_on: ["CDI-160"]
blocks: []
github_issue: null
related_docs: ["src/domain/dungeonContactProfile.ts","shared/domain/items/weapons.ts","docs/development/dungeon-2d-combat-effects.md","tests/unit/dungeonContactProfile.test.ts","src/domain/weaponStrike.ts","tests/unit/weaponStrike.test.ts","tests/browser/dungeonWeaponStrikes.responsive.browser.spec.ts"]
---

# CDI-162 — Donner à chaque type d'arme son effet d'attaque de base

## Objectif

Reconnaître l'arme au premier coup d'œil : un effet d'attaque de base par type d'arme, bien placé sur chaque cible.

## Resultat utilisateur

Une épée, une hache, une masse, une lance, un arc ou un bâton ne frappent plus de la même façon, et le coup touche
le corps de la cible, même petite.

## Contexte

- CDI-160 a donné une marque à toutes les attaques de base, avec peu de formes, toutes rouges : à l'écran, elles se
  confondent. L'utilisateur l'a relevé le 28 décembre 2026 pendant CDI-104.
- La marque est placée à une hauteur fixe (35 % de l'image) : elle passe au-dessus des ennemis bas (vases, cafards,
  petits rats). Seule la meute de rats a un point de contact réglé.
- Le style vient aujourd'hui du dessin du personnage, pas de l'arme équipée ; l'attaque enregistrée ne nomme pas l'arme.

## Perimetre autorise

- Sept types, décidés par l'utilisateur le 28 décembre 2026, pour les 25 armes du catalogue :
  - tranchant : épées, sabres, haches, à une main, à deux mains ou jumelles — choisi : « Entaille nette » ;
  - perçant : lance, dague, dagues jumelles — choisi : « Percée » ;
  - contondant : masses, bô, gantelets, poings de combat — choisi : « Choc » ;
  - magique : bâton, baguette, grimoire — choisi : « Trois éclats » ;
  - instrument : luth, harpe — choisi : « Notes frappantes » ;
  - flèche : arcs et arbalète, avec le tir déjà validé (CDI-121) ;
  - balle : fusil rudimentaire, canon à engrenages — choisi : « Balle rougie », avec un départ propre (premières
    versions refusées : trop proches de la flèche).
- Ennemis armés : même effet que l'arme qu'ils tiennent.
- Hauteur du coup réglée sur le corps visible de chaque cible, pour tous les effets de contact.

## Hors perimetre

- Règles de combat, dégâts, cadence, compétences et images de personnages.
- Morsures, griffes, pinces et autres attaques de créatures déjà validées, sauf leur hauteur sur la cible.

## Contrat d'implementation

- L'effet suit l'arme équipée, enregistrée avec le coup, jamais l'arme dessinée sur le personnage. Un ancien combat
  sans cette donnée garde un effet choisi d'après la classe.
- Partir de ce que fait l'arme (trancher, écraser, percer, tirer) ; le type donne la forme. L'effet reste lisible quelle que soit la pose dessinée.
- Suivre la méthode du projet : références web, trois propositions par famille en situation, choix de l'utilisateur.
- Respecter les refus notés dans `dungeon-2d-combat-effects.md` : ni flèche dessinée, ni débris qui tombent, ni flou,
  ni personnage écrasé.
- Choix de l'effet dans le domaine, rendu seul dans React et CSS.

## Dependances

- CDI-160.

## Criteres d'acceptation

- [x] Chaque arme du catalogue a son type ; un test échoue s'il en manque un.
- [x] Deux armes de types différents se distinguent sans lire leur nom.
- [x] Le coup touche le corps visible des 63 ennemis et des héros ; un contrôle automatique le mesure.
- [x] Les attaques de base restent plus discrètes que les compétences.
- [x] Effets validés par l'utilisateur dans la vraie page du donjon.

## Tests

`tests/unit/dungeonContactProfile.test.ts`, `tests/unit/reviewFights.test.ts`, mesure de la hauteur des coups dans les
tests navigateur, puis Vitest, types, lint et build.

## Validation manuelle

Combats réels et revue `status-effects=armed` du harness de donjon ; verdict visuel de l'utilisateur.

## Preservation

- Compétences et attaques de créatures validées inchangées ; durée des combats et animations désactivées respectées.

## Risques

- Lire l'arme équipée peut toucher au contrat serveur : garder la compatibilité des anciens combats.
- Beaucoup d'effets : avancer par famille pour garder un ensemble cohérent.

## Handoff

- Source de l'arme : `weaponType`, écrit par le résolveur sur chaque coup de base. Sans ce champ, l'effet suit l'arme
  dessinée ou la classe, comme avant.
- Choix de l'utilisateur, parmi trois versions par type : Entaille nette, Percée, Choc, Trois éclats, Balle rougie,
  Notes frappantes ; la flèche garde le tir de CDI-121.
- Vu par l'utilisateur dans le vrai jeu le 28 décembre 2026 (« all look fine on my part ») avec un pugiliste, un aède,
  un artificier au fusil et un mage. Tranchant et perçant : choisis en revue, pas encore vus par lui dans le vrai jeu.
- Coup recentré sur trois images de héros où l'arme tendue le plaçait à côté du corps.
- Contrôles : Vitest, types, lint, build, tests navigateur des combats.
- Règles de combat, dégâts, cadence et images de personnages inchangés.
