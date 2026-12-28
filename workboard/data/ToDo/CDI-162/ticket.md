---
id: CDI-162
title: Donner à chaque arme son propre effet d'attaque de base
status: ToDo
area: frontend
priority: P1
size: L
risk: medium
source: Demande utilisateur du 28 décembre 2026 - toutes les attaques de base se ressemblent
depends_on: ["CDI-160"]
blocks: []
github_issue: null
related_docs: ["src/domain/dungeonContactProfile.ts","shared/domain/items/weapons.ts","docs/development/dungeon-2d-combat-effects.md","tests/unit/dungeonContactProfile.test.ts"]
---

# CDI-162 — Donner à chaque arme son propre effet d'attaque de base

## Objectif

Reconnaître l'arme au premier coup d'œil : un effet complet d'attaque de base par arme, bien placé sur chaque cible.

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

- Un effet complet par arme : geste, coup ou tir, impact sur la cible, pour les 25 armes du catalogue :
  - tranchantes : épée, sabre, épée à deux mains, hache, hache à deux mains ;
  - contondantes : masse, masse à deux mains, bô, gantelets, poings de combat ;
  - perforantes : lance, dague ;
  - à distance : arc court, arc long, arbalète, fusil rudimentaire, canon à engrenages ;
  - magiques : bâton, baguette, grimoire, instrument ;
  - jumelles : épées, sabres, haches, dagues.
- Ennemis armés : même effet que l'arme qu'ils tiennent.
- Hauteur du coup réglée sur le corps visible de chaque cible, pour tous les effets de contact.

## Hors perimetre

- Règles de combat, dégâts, cadence, compétences et images de personnages.
- Morsures, griffes, pinces et autres attaques de créatures déjà validées, sauf leur hauteur sur la cible.

## Contrat d'implementation

- Décider d'abord d'où vient l'arme montrée : l'arme équipée, à lire dans le combat enregistré, ou l'arme du dessin.
  Un ancien combat sans cette donnée garde l'effet actuel.
- Partir de ce que fait l'arme (trancher, écraser, percer, tirer) ; la famille donne la forme, l'arme donne la taille,
  le poids et le rythme. L'effet reste lisible quelle que soit la pose dessinée.
- Suivre la méthode du projet : références web, trois propositions par famille en situation, choix de l'utilisateur.
- Respecter les refus notés dans `dungeon-2d-combat-effects.md` : ni flèche dessinée, ni débris qui tombent, ni flou,
  ni personnage écrasé.
- Choix de l'effet dans le domaine, rendu seul dans React et CSS.

## Dependances

- CDI-160.

## Criteres d'acceptation

- [ ] Chaque arme du catalogue a son effet ; un test échoue s'il en manque un.
- [ ] Deux armes de familles différentes se distinguent sans lire leur nom.
- [ ] Le coup touche le corps visible des 63 ennemis et des héros ; un contrôle automatique le mesure.
- [ ] Les attaques de base restent plus discrètes que les compétences.
- [ ] Effets validés par l'utilisateur dans la vraie page du donjon.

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

Indiquer la source retenue pour l'arme, les choix de l'utilisateur par famille, les commandes exécutées et les limites.
