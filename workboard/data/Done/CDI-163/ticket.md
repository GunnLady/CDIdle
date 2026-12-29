---
id: CDI-163
title: Relancer le candidat depuis la fenêtre de recrutement
status: Done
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
  fermant et en rouvrant. La décision ci-dessous ferme ce contournement.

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

## Decisions de l'utilisateur (29 décembre 2026)

- Décliner puis rouvrir la fenêtre montre le même candidat, gratuitement. Seule une relance le change.
- 1 tirage revient toutes les 12 minutes, jusqu'à 10.
- Stock de départ : 5 tirages, pour une nouvelle partie comme pour une partie existante.
- Un bouton change aussi l'apparence du candidat. Il est gratuit.

## Dependances

Aucune.

## Criteres d'acceptation

- [x] Une relance change le candidat, laisse la fenêtre ouverte et retire exactement 1 tirage.
- [x] À 0 tirage, la relance est refusée par le serveur et le bouton est désactivé.
- [x] Le stock augmente de 1 toutes les 12 minutes et ne dépasse jamais 10, même après une longue absence.
- [x] La limite ne se contourne pas en fermant et en rouvrant la fenêtre : le même candidat revient.
- [x] Une partie existante se charge sans perte et reçoit 5 tirages de départ.

## Tests

Tests unitaires du calcul des tirages (gain, plafond, absence), de la commande serveur (consommation, refus, renvoi) et
de la migration ; test du composant `recruitmentOfferDialog` ; puis Vitest, types, lint et build.

## Validation manuelle

Relancer plusieurs candidats jusqu'à 0 dans le jeu local, puis vérifier le retour des tirages ; verdict de l'utilisateur
sur la fenêtre.

## Preservation

- Renommer et sceller fonctionnent comme avant ; décliner reste gratuit mais garde le candidat ; coût et capacité inchangés.

## Risques

- Nouvel état sauvegardé : garder la compatibilité des parties existantes et des clients plus anciens.
- Calcul du temps : ne jamais faire confiance à l'horloge du navigateur.

## Handoff

- Règle dans `shared/domain/recruit-rerolls.ts` ; le serveur ajoute les tirages avec le temps écoulé qu'il compte déjà pour la cité.
- Commandes `hero.recruit_reroll` (1 tirage) et `hero.recruit_change_look` (gratuit, même héros, 10 apparences à la suite).
- Décliner range le candidat dans `declinedRecruit` ; l'offre suivante le ressort.
- État sauvegardé v7 vers v8 : 5 tirages de départ, rien d'autre ne change. Essayé sur la partie de développement.
- À stats égales, « Meilleur » et « Faible » suivent un ordre fixe : le même candidat pouvait sembler différent.
- Vérifié sur le serveur local : renvoi sans double dépense, refus à 0, compteur calé sur l'heure réelle.
- Limite : le front et le serveur doivent être déployés ensemble (nouvelle version d'état).
- Hors ticket : `heroXpTier1Simulation` échoue déjà sur le commit précédent (« resolve the checkpoint decision first »).
