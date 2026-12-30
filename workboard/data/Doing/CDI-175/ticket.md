---
id: CDI-175
title: Un début rapide, une équipe complète exigée et de vrais combats de boss
status: Doing
area: gameplay
priority: P1
size: M
risk: medium
source: Demande utilisateur du 29 décembre 2026 - une phase novice rapide qui pousse à l'équipe complète, puis des boss difficiles
depends_on: []
blocks: []
github_issue: null
related_docs: ["shared/domain/dungeon-progression.ts", "shared/data/monsters.ts", "shared/data/hero-progression-models.ts", "docs/architecture/dungeon-progression.md", "docs/development/hero-xp-progression-simulation.md"]
---

# CDI-175 — Un début rapide, une équipe complète exigée et de vrais combats de boss

## Objectif

La phase novice est courte, elle demande une équipe complète, et chaque boss est un combat tendu qu'une équipe bien préparée peut gagner.

## Resultat utilisateur

Le joueur recrute tôt, sait dès le premier étage combien de héros la prochaine porte demande, et prépare chaque boss.

## Contexte

Les joueurs simulés battaient tous les boss sans danger et arrivaient souvent à deux à l'étage 10.

## Perimetre autorise

Salles de boss, force des boss, seuils d'XP, coût des recrues et des deux premiers niveaux du Campement ; tests, combats de revue et documentation liés.

## Hors perimetre

- Bonus de rattrapage d'XP pour les recrues : refusé par l'utilisateur.
- Or et force des monstres ordinaires.
- Mode difficile (CDI-172).

## Contrat d'implementation

- Trois héros pour ouvrir la salle du boss de l'étage 5, quatre pour celle de l'étage 10. Une salle déjà franchie reste ouverte.
- Boss des étages 5, 10, 20, 30, 40 et 50 renforcés. PV et attaque montent à chaque boss.
- Environ 40 % d'XP en moins à demander aux premiers niveaux, écart refermé au niveau 16.
- Recrues à moitié prix. Campement : 200 or et 60 pierre, puis 300 or et 120 pierre, sans minerai.
- Repère pour les boss, pas un objectif absolu : 80 % de victoires au premier essai pour un joueur soigneux, 50 % pour un joueur occasionnel.

## Dependances

Aucune.

## Criteres d'acceptation

- [x] La salle du boss reste fermée à une équipe trop petite, et l'écran l'annonce.
- [x] Le joueur peut recruter le héros manquant après un seul retour en ville.
- [x] La force des boss ne baisse jamais d'un boss au suivant.
- [x] Les anciennes sauvegardes gardent leur niveau et leur part de progression.
- [x] Les défis des premiers niveaux gardent leur difficulté.
- [ ] L'utilisateur valide le rythme et les boss en jeu.

## Tests

Tests unitaires, simulations, `test:xp-tier1`, mises en page, types, lint, build.

## Validation manuelle

Nouvelle partie : recruter jusqu'à quatre héros, atteindre la porte de l'étage 5 à deux, puis battre les boss 5 et 10.

## Preservation

Sauvegardes, butin et règles de combat.

## Risques

Un joueur occasionnel peut perdre plusieurs fois contre le même boss. La fin du mode normal prend environ 1,5 heure de plus pour lui.

## Handoff

En place dans la version locale, non validé en jeu. À l'étage 20, un joueur soigneux gagne 93 % des premiers essais : l'écart vient de l'équipement du joueur occasionnel. Les défis des premiers niveaux, devenus trop faciles, sont réglés par CDI-177 : 61 % de réussite aux niveaux 1 à 9, 68 % aux niveaux 10 à 14.
