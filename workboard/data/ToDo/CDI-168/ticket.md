---
id: CDI-168
title: Refaire toute la page Aventuriers
status: ToDo
area: frontend
priority: P1
size: L
risk: medium
source: Demande utilisateur du 29 décembre 2026 - refaire toute la page Aventuriers comme la page Coffre
depends_on: []
blocks: []
github_issue: null
related_docs: ["src/components/heroes/HeroesPage.tsx","src/components/heroes/HeroRosterPanel.tsx","src/components/heroes/SelectedHeroPanel.tsx","src/components/heroes/HeroEquipmentPanel.tsx","src/components/heroes/HeroSkillsPanel.tsx","src/components/HeroFace.tsx","src/domain/heroPresentation.ts","tests/browser/heroesPage.responsive.browser.spec.ts"]
---

# CDI-168 — Refaire toute la page Aventuriers

## Objectif

Répondre d'un coup d'œil à trois questions : qui sont mes héros, qui part en expédition, que vaut le héros choisi ?

## Resultat utilisateur

Le joueur reconnaît ses héros à leur visage, compose son équipe et lit la fiche d'un héros sans chercher.

## Contexte

Mesuré le 29 décembre 2026 sur la page actuelle, dans le cadre du jeu, avec 8 héros fictifs équipés :

| Constat | Mesure |
|---|---|
| Peu de héros visibles à l'ouverture | au plus 4 sur 8 en 1920 × 1080, 2 en 1366 × 768 et 2 sur mobile (390 × 844) |
| Page trop longue | 1 508 px pour 964 visibles en 1920 ; 1 466 px pour 652 en 1366 ; 3 857 px sur mobile |
| Texte trop petit | 227 textes sur 272 font moins de 13 px, dont 7 en 9 px et 61 en 10 px |
| Compétences hors de l'écran | elles commencent à 1 223 px sur 1080, à 1 182 px sur 768 et à 3 448 px sur mobile |
| L'équipement prend presque toute la hauteur | 857 px pour quatre objets |
| Fiche loin de la liste sur mobile | elle commence à 1 158 px, sous la liste |
| Aucun visage dans la liste | une seule image de héros sur la page |

Autres constats :

- Le personnage en pied du héros sélectionné est trop grand (avis de l'utilisateur).
- L'équipement ne peut qu'être retiré ici ; pour en changer, il faut passer au Coffre.

## Recherche

- Garder l'identité du héros visible même en changeant de section, et ne pas encombrer le panneau principal de
  statistiques calculées : les ranger dans un détail
  ([Oreate AI](https://discover.oreateai.com/discover/how-to-design-a-character-panel-that-actually-empowers-the-player)).
- Un joueur se plaint d'avoir deux pages de héros différentes au lieu d'un seul écran
  ([forum 505 Games](https://forums.505go.com/t/not-a-fan-of-the-scrolling-roster-page-pc/26607)).

Ce sont des avis, pas des études, lus dans des résumés de recherche et non dans les pages complètes. À compléter avant la
maquette.

## Solutions proposees

À montrer sur la maquette ; rien n'est décidé :

1. **Liste compacte** : visage, nom, classe, niveau, PV et état sur une ligne ; équipe active en haut, réserve dessous.
2. **En-tête du héros toujours visible** : visage, nom, niveau, PV, PM et expérience.
3. **Trois onglets sous l'en-tête** : Profil, Équipement, Compétences, comme sur la fiche du Donjon.
4. **Équipement court** : quatre cases comme au Coffre, le détail au clic.
5. **Sur mobile**, la fiche s'ouvre par-dessus la liste au lieu de commencer après elle.
6. **« Congédier »** à l'écart, avec confirmation.

## Perimetre autorise

- Toute la page Aventuriers, sa présentation et ses tests.
- Visage en gros plan (`HeroFace`) dans la liste et sur la fiche du héros.

## Hors perimetre

- Règles des héros, statistiques, compétences et commandes serveur.
- Page Donjon (CDI-166) et relance du candidat au recrutement (CDI-163).

## Contrat d'implementation

- Suivre la démarche du Coffre (CDI-164) : mesures, recherche, puis maquette.
- **Montrer une maquette à l'utilisateur, dans le cadre réel du jeu, et attendre son accord avant de coder.**
- Valider d'abord structure, actions et responsive ; l'habillage vient ensuite.
- Présentation préparée hors de React ; réutiliser les calculs et composants existants.
- Le menu principal et la barre du haut ne changent pas.

## Decisions de l'utilisateur (29 décembre 2026)

- Toute la page est refaite.
- Le personnage en pied est trop grand et n'est pas gardé ; le visage le remplace.
- Main gauche occupée par une arme à deux mains ou une paire : l'arme en grisé dans la case (CDI-165).

## Dependances

Aucune. Si CDI-165 est faite avant, reprendre son affichage.

## Criteres d'acceptation

- [ ] Maquette validée par l'utilisateur avant de coder.
- [ ] Chaque héros de la liste a son visage, son niveau et son état.
- [ ] À l'ouverture, au moins huit héros entièrement visibles en 1920 × 1080 et cinq en 1366 × 768.
- [ ] Aucun texte sous 13 px ; aucun libellé ni quantité coupé, de 360 à 1920 px.
- [ ] Déployer, retirer et recruter sont accessibles sans défiler en 1920 × 1080 et 1366 × 768.
- [ ] Caractéristiques, équipement et compétences du héros choisi restent tous consultables.
- [ ] Page validée par l'utilisateur dans le vrai jeu.

## Tests

`heroPresentation.test.ts`, `HeroesPage.test.tsx` et `heroesPage.responsive.browser.spec.ts` avec une guilde pleine et des
héros équipés ; puis Vitest, types, lint et build.

## Validation manuelle

Dans le jeu local : choisir un héros, le déployer, le retirer, consulter son équipement et ses compétences, recruter.

## Preservation

- Sélection, déploiement, recrutement, retrait d'équipement, congédiement, héros verrouillés ou KO et lecture seule.

## Risques

- Congédier est définitif : garder ce bouton à l'écart des actions courantes.
- Beaucoup d'informations par héros : ne pas cacher ce qui sert à composer l'équipe.

## Handoff

Indiquer la maquette retenue, les mesures avant et après, les largeurs vérifiées et les limites.
