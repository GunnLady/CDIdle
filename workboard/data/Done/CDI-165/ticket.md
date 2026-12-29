---
id: CDI-165
title: Montrer clairement les armes à deux mains et les armes jumelles
status: Done
area: frontend
priority: P2
size: S
risk: low
source: Demande utilisateur du 29 décembre 2026 - vérifier les armes à deux mains et jumelles et leur affichage
depends_on: []
blocks: []
github_issue: null
related_docs: ["src/domain/heroEquipmentPresentation.ts","src/domain/storagePresentation.ts","src/domain/forgePresentation.ts","src/components/heroes/HeroEquipmentPanel.tsx","src/components/storage/StorageHeroGear.tsx","src/components/dungeon/DungeonHeroSheet.tsx","shared/domain/items/weapons.ts"]
---

# CDI-165 — Montrer clairement les armes à deux mains et les armes jumelles

## Objectif

Faire comprendre partout qu'une arme occupe les deux mains, avant et après l'avoir équipée.

## Resultat utilisateur

Le joueur voit si une arme se tient à une main, à deux mains ou par paire, et pourquoi la main gauche est prise.

## Contexte

Constaté dans le code le 29 décembre 2026, sans contrôle à l'écran :

| Écran | Constat |
|---|---|
| Coffre, équipement porté | la main gauche prise par l'arme s'affiche « Vide » |
| Donjon, fiche du héros | la main gauche prise par l'arme s'affiche « Emplacement vide » |
| Aventuriers, équipement | message rouge « Bloquée par l'arme principale », qui ressemble à une erreur |
| Coffre, liste et détail | type « Arme » seulement ; rien ne dit que l'arme prend les deux mains |
| Forge, liste et fiche d'un plan | aucune indication non plus |

Les règles existent déjà : une arme à deux mains ou une paire renvoie la main gauche au coffre, et le détail du Coffre
annonce ce retour. Les gantelets et les poings de combat comptent comme une paire.

## Perimetre autorise

- Affichage de la prise en main sur les pages Coffre, Aventuriers et Donjon et dans la Forge.
- Case de la main gauche quand l'arme principale l'occupe.

## Hors perimetre

- Règles d'équipement, dégâts et nombre de coups.
- Sprites et effets de combat.

## Contrat d'implementation

- Lire la prise en main dans le catalogue partagé, sans la déduire du nom de l'arme.
- Préparer un seul libellé hors de React et le réutiliser sur tous les écrans.
- Vérifier d'abord les écrans réels, puis montrer une proposition à l'utilisateur avant de coder.

## Decisions de l'utilisateur (29 décembre 2026)

- Main gauche occupée : la case répète l'arme principale, en grisé.

## Dependances

Aucune.

## Criteres d'acceptation

- [x] Chaque arme indique « Une main », « Deux mains » ou « Paire » au Coffre, dans Aventuriers, au Donjon et à la Forge.
- [x] Une main gauche occupée montre l'arme principale en grisé, jamais une case vide ni une erreur.
- [x] Une main gauche réellement libre reste affichée comme vide.
- [x] Aucun libellé coupé, de 360 à 1920 px.
- [x] Affichage validé par l'utilisateur dans le vrai jeu (« it's ok », 29 décembre 2026).

## Tests

Tests unitaires de présentation pour une arme à une main, à deux mains et une paire ; tests des composants touchés ; puis
Vitest, types, lint et build.

## Validation manuelle

Équiper une épée avec un bouclier, puis une épée à deux mains, puis des dagues jumelles, et regarder les trois pages.

## Preservation

- Retour automatique de la main gauche au coffre, comparaison des statistiques et blocage côté serveur.

## Risques

- Place réduite dans la liste du Coffre et sur mobile.

## Handoff

- Libellé unique `getHandednessLabel` (« Une main », « Deux mains », « Paire »), lu dans le catalogue partagé.
- Main gauche occupée : nom de l'arme principale en grisé, suivi de la prise en main.
- Regardé sur des pages de test : Coffre en 1366 et 360 px, Aventuriers en 1366 et 360 px, Donjon en 700 et 360 px, Forge
  en 1920 et 360 px. Vrai jeu local regardé par l'utilisateur.
- Un bouclier choisi au Coffre reste refusé avec « Bloquée par l'arme principale », comme avant.
- Vitest, types, lint, build et tests navigateur du Coffre, des Aventuriers et de la Cité passent. Serveur inchangé.
