---
id: CDI-125
title: Animer chants, cris, poudre et renforcements
status: Done
area: ui
priority: P1
size: M
risk: medium
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-113","CDI-114","CDI-136","CDI-137","CDI-138","CDI-142","CDI-145","CDI-146","CDI-148","CDI-149","CDI-150","CDI-154","CDI-157"]
blocks: ["CDI-135"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","shared/data/skills.ts","src/domain/dungeonCombatScene.ts","docs/development/dungeon-2d-combat-effects.md"]
---

# CDI-125 — Animer chants, cris, poudre et renforcements

## Objectif

Faire comprendre le type d’action de soutien sans produire un geste unique pour chaque compétence.

## Resultat utilisateur

Faire comprendre le type d’action de soutien sans produire un geste unique pour chaque compétence.

## Contexte

Lot S2 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Les cinq rendus ont été validés par l’utilisateur le 18 décembre 2026.

## Perimetre autorise

inspiring_song, discordant_chord, soothing_song ; weakening_shout, provocation, blinding_dust, guard_stance, battle_focus. Trois recettes sobres : instrument/voix, lancer de poudre, prise de garde/concentration.

## Hors perimetre

- Pas de geste complexe, de nouveau système musical ou de pose obligatoire par compétence.
- Nouveau gameplay, refactor collatéral, déploiement ou modification de l’équipement affiché en fonction de l’inventaire.

## Contrat d'implementation

- Domaine partagé pour les règles ; projection/chronologie et modèles hors React ; rendu limité à la présentation.
- Utiliser identifiants structurés et clés visuelles historiques, pas les messages traduits, l’arme actuellement équipée ou le seul damageType/rôle ennemi.
- Réutiliser lecteur, composants et effets existants ; aucune abstraction ou dépendance nouvelle sans bénéfice direct.
- Une information par bulle, une ligne hors visage ; PV rouges, PM bleus, départs 600 ms et vie 1 000 ms comme référence validée ; chevauchement lisible et borné.
- Garder le pas logique de 400 ms, 16 effets temporaires, nettoyage hors vue, ancienne trace honnête et mode sans animation complet.
- Si une retouche/pose est indispensable, créer son ticket A1/A2 sur des clés nommées et le relier comme prérequis du consommateur, de CDI-135 et de CDI-134 si héros. Aucun ticket artistique ne dépend du consommateur qu’il bloque.
- Alpha réel, boîte visible/pivot, arme entière, éclairage et cohérence de visage contrôlés sur les seules images modifiées ; pas de détourage runtime.

## Dependances

- CDI-113.
- CDI-114.

## Criteres d'acceptation

- [x] Les huit skillId sont couverts, avec geste partagé uniquement quand son sens reste juste.
- [x] Chant et soin collectifs ne visent que les acteurs reçus ; poudre ne produit pas de dégâts fictifs.
- [x] Provocation/garde/concentration utilisent les vrais états, durées et cibles, pas un nouvel aggro ou contrôle local.
- [x] La pose de base est réutilisée si elle suffit, identité et instrument/arme ne changent pas pendant l’action.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Les huit skillId, self/single/all, renouvellement/expiration, coûts PM, réception collective et lecteur continu.

- Contrôles structurels ciblés et fixtures déterministes du périmètre.
- Après validation visuelle de l’écran : `npm.cmd test -- --run <fichiers ciblés>`, `npm.cmd run typecheck`, `npm.cmd run lint -- --quiet` ; tests navigateur ciblés via `npm.cmd run test:layout-browser -- <spec>` si scène concernée.
- `npm.cmd run build`, `npm.cmd run check:bundle` ; `npm.cmd run check:dungeon-visuals` si assets/catalogue modifiés ; `npm.cmd run board:validate`.
- Les commandes avec paramètres entre chevrons sont à préciser dans le handoff d’implémentation, pas à exécuter telles quelles. Aucune réussite de test applicatif n’est déclarée par la création de ce ticket.

## Validation manuelle

Présenter le scénario intégré et rejouable à l’utilisateur, au rythme réel, avec les variantes propres au lot. Il valide le visuel ; Codex assure les contrôles techniques. PC 1024/1280/1440 et zoom 200 % selon le risque. Ne pas attribuer à tout le catalogue la validation d’un seul écran.

## Preservation

- PC uniquement ; compositions, identités, diversité et DA CDIdle conservées.
- Arme propre au sprite, variable dans une classe mais indépendante de l’équipement réel.
- Réutilisation d’abord ; les poses d’action restent ciblées après les gardes validées. Pas de cycles complets ni de série automatique pour 200 identités visuelles.
- Autorité serveur, RNG, résultats, XP/loot, révisions, idempotence et cadence conservés ; aucune commande depuis une animation.
- Commits et push après confirmation explicite de l’utilisateur, selon AGENTS.md ; validation visuelle par l’utilisateur écran par écran. Zéro déploiement sans contre-ordre explicite.

## Risques

- Ajouter des effets ou poses coûteux sans améliorer la lecture ; masquer une action absente par un fallback.
- Un changement de taille/pivot ou de durée désynchronise l’action et son résultat.

## Handoff

Fournir clés/actions couvertes, ressources conservées ou modifiées, références, scénario exact, preuves datées et verdict utilisateur. Mettre à jour le plan et les dépendances avant clôture ; toute lacune réelle bloque le ticket ou son propriétaire explicite, jamais une déclaration de couverture complète.

### Avancement au 30 novembre 2026

**Première version rejetée.** Des recettes par geste (voix qui voyage, poudre lancée,
anneau de posture) ont été présentées, puis refusées par l'utilisateur. Dans le genre
(Darkest Dungeon, Final Fantasy, Octopath, packs de buffs pixel art), un buff ou un
debuff ne voyage pas : le lanceur fait un geste sur place, toutes les cibles réagissent
en même temps, puis une icône persistante prend le relais.

**Décision utilisateur.** Le rendu est normalisé par catégorie d'effet, calculée à partir
des modificateurs dans `src/domain/statusEffectCategory.ts` :

| Catégorie | Règle | Compétences |
|---|---|---|
| Puissance | dégâts, vitesse ou critique en hausse | inspiring_song, benediction, overcharged_core, battle_focus |
| Protection | défense ou esquive en hausse | guard_stance, sacred_barrier, barkskin |
| Provocation | `forcedTarget` | provocation |
| Affaiblissement | dégâts en baisse | weakening_shout, blinding_dust, discordant_chord, thorn_grasp |
| Vulnérabilité | défense en baisse | holy_mark, crippling_shot, static_trap |

Un effet mixte prend la catégorie de son modificateur le plus fort. Les catégories sont
traitées une par une ; celles qui ne sont pas encore reprises gardent provisoirement la
première version (voix, poudre, posture).

**Puissance : validée par l'utilisateur le 30 novembre 2026.**
- **Lanceur :** il garde son geste d'incantation (« le grossi c'était ok »).
- **Cibles :** toutes les cibles enregistrées réagissent en même temps, 150 ms après le
  début de l'action.
  - Trois anneaux en pixel HD montent le long du corps, décalés de 140 ms :
    - grille de 116 × 20 cases, deux rangs vifs encadrés de rangs adoucis ;
    - montée en 32 positions ;
    - une couleur par anneau.
  - Une onde au sol en pixel HD s'élargit sous la cible.
  - Six croix de pixels montent sur des couloirs fixes.
- **Palette « Feu » :** `#fff3b0`, `#ffc24a`, `#ff8a2a`.
- **Marqueur :** le ▲ Puissance est orange (`#ff9d57`) et apparaît 700 ms après le
  début de l'action.
- **Cadence :** l'action dure 1 200 ms en lecture.
- **Rendus abandonnés :**
  - un contour orange sur le sprite, jugé trop flou ;
  - le même contour net (rendu A), une colonne de flammes (rendu B) ;
  - les anneaux en pixel bas de gamme, jugés trop pixelisés ;
  - le cycle de palette (C2) et la dissolution tramée (C3) ;
  - les palettes Braise, Or, Rouge sang, Solaire et Crépuscule.
- **Effet doublé retiré :** l'éclaircissement doré sur tout le sprite s'ajoutait au
  contour actif. Le contour actif générique est désormais masqué sur une cible de buff.
- **Pages de comparaison :** elles ont servi au choix puis ont été supprimées.
- **Preuves :**
  - les tests `statusEffectCategory` couvrent les 15 compétences ;
  - les tests `supportRecipes` vérifient la Puissance sur les cibles réelles, sur
    soi-même, et un lanceur hors des cibles ;
  - le test navigateur CDI-125 passe ;
  - `npx vitest run` : 1 219 tests OK, avec typecheck et lint propres.

**Protection : validée par l'utilisateur le 30 novembre 2026 (rendu « Q4 », sans cercle au sol).**
- **Lanceur :** il garde son geste d'incantation.
- **Cibles :** toutes les cibles enregistrées réagissent en même temps.
  - Huit plaques hexagonales en palette Acier (`#eef8ff`, `#a8d8ff`, `#4f9be0`)
    convergent depuis l'extérieur, se posent sur le corps (épaules, flancs, jambes),
    flashent puis s'effacent.
  - À 600 ms, deux bandes nettes de reflet métallique traversent la silhouette du
    sprite. Le reflet est masqué par l'image du sprite et rejoué à chaque action.
- **Marqueur :** le ▲ Protection est bleu clair (`#8cc8ff`).
- **Posture défensive :** elle quitte l'anneau de posture provisoire.
- **Lecture :** le profil d'action est générique (`status`) pour toute catégorie rendue,
  listée dans `RENDERED_STATUS_EFFECT_CATEGORIES`.
- **Rendus abandonnés :**
  - première série : dôme hexagonal, anneaux qui se posent, bouclier levé (« j'aime aucun ») ;
  - seconde série : sceau et piliers de lumière, reflet seul, plaques seules.
- **Défaut corrigé :** le reflet manquait sur les sprites cadrés sur leur hauteur
  (Guerrier, Acolyte, Druide). Il reprend désormais leur ratio naturel.
- **Revue :** la page de comparaison a servi au choix puis a été supprimée. La
  Posture défensive reste visible sur `status-effects=server`.
- **Preuves :**
  - test composant : plaques sans anneau au sol, reflet calé sur un sprite cadré
    sur sa hauteur ;
  - mesure navigateur : boîtes du reflet et du sprite identiques sur les trois lancers ;
  - `npx vitest run` : 1 220 tests OK.

### Clôture au 18 décembre 2026

**Les cinq catégories sont validées par l'utilisateur** (« niquel on est bien les
5 effets »). Cette section remplace les rendus décrits au 30 novembre lorsqu'ils diffèrent.

| Catégorie | Rendu final |
|---|---|
| Puissance | anneaux « Feu » qui montent, lumière orangée dans la silhouette, projection qui s'élève, fines braises |
| Protection | bouclier de mana en nid d'abeille : les éclats montent du sol, s'assemblent, une lumière le traverse |
| Provocation | bandes rouge et orange dans la silhouette, grande projection translucide du lanceur, braises |
| Affaiblissement | anneaux violets et chevrons qui descendent, lumière violette, projection qui s'affaisse |
| Vulnérabilité | le même bouclier de mana se fissure puis s'effondre en éclats |

- **Bouclier commun :** Protection et Vulnérabilité partagent `ManaShield`, calé sur le
  corps visible du sprite (petites créatures comprises).
- **Rendus abandonnés :**
  - Provocation : crochets de visée (« trop moderne »), bannière, cri en arcs, épées
    croisées, aplats rouges (« trop grossier ») ;
  - Vulnérabilité : plaques grises, fissure dans la silhouette, bouclier d'acier, plaques
    de mana isolées, fantôme fendu, ruptures « éclat » et « impact » ;
  - Protection : plaques convergentes, reflet métallique, fantôme.
- **Défaut corrigé :** un calque placé dans `.visualShell` héritait du disque noir du
  glyphe de secours. Le test navigateur CDI-125 vérifie désormais la taille et le fond du calque.
- **Nettoyage :** recettes provisoires voix, poudre et posture supprimées, ainsi que les
  variantes et pages de comparaison. Le chant apaisant reste regroupé et utilise l'effet
  de soin commun.
- **Pages de revue :** `status-effects=solo` (un effet en boucle), `status-effects=support`
  (combat de revue, « Pas à pas » repart de l'étape 1 après la fin) et
  `status-effects=server` (Posture défensive).
- **Couverture :** `battle_focus` et `guard_stance` utilisent les rendus Puissance et
  Protection ; les quinze buffs et debuffs du catalogue ont une catégorie testée.
- **Limite connue :** les anneaux de l'Affaiblissement partent du haut du cadre de
  l'acteur ; sur une petite créature, ils commencent au-dessus d'elle. Signalé à
  l'utilisateur, laissé en l'état.
- **Preuves :** 1 222 tests unitaires et composants, 30 tests navigateur dungeonCombat,
  typecheck, lint, build, `check:bundle`, `check:determinism`, `check:dungeon-visuals` et
  `board:validate` OK.
- **Documentation :** `docs/development/dungeon-2d-combat-effects.md`.
