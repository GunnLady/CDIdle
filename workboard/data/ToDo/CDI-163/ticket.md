---
id: CDI-163
title: Relancer le candidat depuis la fenêtre de recrutement
status: ToDo
area: gameplay
priority: P2
size: M
risk: medium
source: Demande utilisateur du 28 décembre 2026 - bouton de relance dans la fenêtre de recrutement
depends_on: []
blocks: []
github_issue: null
related_docs: ["src/components/heroes/RecruitmentOfferDialog.tsx","src/domain/recruitmentPresentation.ts","src/hooks/useEntryLifecycleActions.ts","supabase/functions/game-api/hero-command-handlers.ts","shared/domain/hero.ts","shared/contracts/authoritative.ts"]
---

# CDI-163 — Relancer le candidat depuis la fenêtre de recrutement

## Objectif

Permettre de demander un autre candidat sans fermer la fenêtre de recrutement, avec un nombre de tirages limité.

## Resultat utilisateur

Dans « Nouveau Pacte de Recrutement », un bouton remplace le candidat par un autre contre 1 tirage. Le joueur voit
combien de tirages il lui reste.

## Contexte

- Aujourd'hui, la fenêtre permet seulement de renommer, décliner ou sceller.
- Décliner est gratuit et une nouvelle offre l'est aussi : on peut donc déjà changer de candidat sans limite en
  fermant et en rouvrant. Sans décision sur ce point, la limite de tirages se contourne.

## Perimetre autorise

- Bouton de relance dans la fenêtre de recrutement ; chaque relance consomme 1 tirage.
- 5 tirages gagnés par heure ; les tirages non utilisés s'accumulent jusqu'à 10 au maximum.
- Nombre de tirages restants affiché ; bouton désactivé à 0.
- Commande serveur, état sauvegardé et migration des parties existantes.

## Hors perimetre

- Coût en or du recrutement, capacité de la guilde, génération et rareté des candidats.
- Achat de tirages.

## Contrat d'implementation

- Le serveur compte les tirages et génère le candidat ; le navigateur affiche seulement.
- Les tirages gagnés se calculent d'après l'heure du serveur, y compris pendant une absence, sans dépasser 10.
- Une relance remplace l'offre en cours en une seule commande ; renvoyer la même commande ne consomme pas deux tirages.
- Règle dans le domaine partagé, présentation préparée hors de React.

## A decider avec l'utilisateur

- Décliner puis rouvrir : cette nouvelle offre consomme-t-elle aussi 1 tirage, ou garde-t-on le même candidat ?
- Rythme : 1 tirage toutes les 12 minutes, ou 5 d'un coup chaque heure ?
- Tirages au départ, pour une nouvelle partie et pour les parties existantes.

## Dependances

Aucune.

## Criteres d'acceptation

- [ ] Une relance change le candidat, laisse la fenêtre ouverte et retire exactement 1 tirage.
- [ ] À 0 tirage, la relance est refusée par le serveur et le bouton est désactivé.
- [ ] Le stock augmente de 5 par heure et ne dépasse jamais 10, même après une longue absence.
- [ ] La limite ne se contourne pas en fermant et en rouvrant la fenêtre, selon la décision prise.
- [ ] Une partie existante se charge sans perte et reçoit son stock de départ.

## Tests

Tests unitaires du calcul des tirages (gain, plafond, absence), de la commande serveur (consommation, refus, renvoi) et
de la migration ; test du composant `recruitmentOfferDialog` ; puis Vitest, types, lint et build.

## Validation manuelle

Relancer plusieurs candidats jusqu'à 0 dans le jeu local, puis vérifier le retour des tirages ; verdict de l'utilisateur
sur la fenêtre.

## Preservation

- Renommer, décliner et sceller fonctionnent comme avant ; coût et capacité inchangés.

## Risques

- Nouvel état sauvegardé : garder la compatibilité des parties existantes et des clients plus anciens.
- Calcul du temps : ne jamais faire confiance à l'horloge du navigateur.

## Handoff

Indiquer les décisions prises, les commandes exécutées, le résultat de la migration et les limites.
