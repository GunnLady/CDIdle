---
id: CDI-119
title: Animer le balayage et les combos de pugilat
status: Done
area: ui
priority: P1
size: M
risk: high
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-118","CDI-137","CDI-145","CDI-149","CDI-157"]
blocks: ["CDI-135"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","shared/data/skills.ts","src/domain/dungeonCombatScene.ts","docs/development/dungeon-2d-combat-effects.md"]
---

# CDI-119 — Animer le balayage et les combos de pugilat

## Objectif

Faire comprendre une frappe collective et un enchaînement réel sans multiplier les animations dessinées.

## Resultat utilisateur

Faire comprendre une frappe collective et un enchaînement réel sans multiplier les animations dessinées.

## Contexte

Lot C2 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Aucun résultat visuel n’est encore validé pour ce lot.

## Perimetre autorise

cleaving_strike, earthen_fist, zephyr_strike et rapid_combo ; réutiliser les recettes contact, ajouter seulement les gestes poing/pied impossibles à lire autrement. battle_focus est livré dans CDI-125.

## Hors perimetre

- Concentration martiale persistante : CDI-125/114 ; aucune mécanique de combo nouvelle.
- Nouveau gameplay, refactor collatéral, déploiement ou modification de l’équipement affiché en fonction de l’inventaire.

## Contrat d'implementation

- Domaine partagé pour les règles ; projection/chronologie et modèles hors React ; rendu limité à la présentation.
- Utiliser identifiants structurés et clés visuelles historiques, pas les messages traduits, l’arme actuellement équipée ou le seul damageType/rôle ennemi.
- Réutiliser lecteur, composants et effets existants ; aucune abstraction ou dépendance nouvelle sans bénéfice direct.
- Reprendre CDI-118 : nombres Grenze 800, dégâts ivoire, critiques ambre, soins verts et PM cyan sous les jauges. Une information par bulle, hors visage ; chevauchement lisible et borné.
- Normal : 1 200 ms par action de mêlée, 1 800 ms par projectile/magie/soin, 800 ms pour les autres pas ; ×2 divise ces durées par deux. Impacts internes synchronisés, valeurs ordinaires 800/400 ms, critiques 1 000/500 ms et annonce 2 600/1 300 ms. Maintenir 16 effets temporaires, nettoyage hors vue, ancienne trace honnête et mode sans animation complet.
- Si une retouche/pose est indispensable, créer son ticket A1/A2 sur des clés nommées et le relier comme prérequis du consommateur, de CDI-135 et de CDI-134 si héros. Aucun ticket artistique ne dépend du consommateur qu’il bloque.
- Alpha réel, boîte visible/pivot, arme entière, éclairage et cohérence de visage contrôlés sur les seules images modifiées ; pas de détourage runtime.

## Dependances

- CDI-118.

## Criteres d'acceptation

- [ ] Le balayage montre une cause et seulement les réceptions des cibles reçues.
- [ ] Pierre et vent restent des coups de poing/pied au contact, pas des projectiles par déduction du damageType.
- [ ] Jusqu’à cinq impacts ont geste/réaction, ordre, PV et valeurs cohérents ; un coup létal n’invente pas les coups suivants.
- [ ] Le combo se lit en continu dans une action de mêlée au rythme CDI-118, avec des valeurs séparées spatialement et sans accumulation.
- [ ] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Multicible avec morts partielles, combo complet et interrompu au létal, critiques mixtes, puis action suivante au rythme CDI-118. Privilégier les traces du résolveur réel ; ne pas forcer une compétence que l'IA ne choisit pas.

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
- Autonomie technique/Git du chantier selon AGENTS.md ; validation visuelle par l’utilisateur écran par écran. Zéro déploiement sans contre-ordre explicite.

## Risques

- Ajouter des effets ou poses coûteux sans améliorer la lecture ; masquer une action absente par un fallback.
- Un changement de taille/pivot ou de durée désynchronise l’action et son résultat.

## Handoff

Fournir clés/actions couvertes, ressources conservées ou modifiées, références, scénario exact, preuves datées et verdict utilisateur. Mettre à jour le plan et les dépendances avant clôture ; toute lacune réelle bloque le ticket ou son propriétaire explicite, jamais une déclaration de couverture complète.

## Pilote intégré — 5 octobre 2026

Statut `Doing` : implémentation locale et contrôles techniques réalisés ; verdict
visuel utilisateur attendu. Aucun commit/push CDI-119 ni déploiement.

- `cleaving_strike` : les événements par cible d'une même frappe sont regroupés
  dans un pas de mêlée de 1 200 ms en Normal. Le journal conserve toutes les
  lignes reçues, sans changement du serveur, des dégâts ou des récompenses.
- `earthen_fist` et `zephyr_strike` : anticipation/impulsion de la garde et
  réception locale à 440/360 ms en Normal, sans projectile.
- `rapid_combo` : jusqu'à cinq contacts à 220/380/540/700/860 ms en Normal,
  moitié à ×2 ; PV, réactions, éclats et valeurs sur la même horloge. Le nombre
  de gestes suit les impacts projetés, interrompus au létal. Les valeurs se
  répartissent sur trois colonnes et deux rangées, sans modifier leur durée.
- Gardes réutilisées dans le pilote : `Guerrier_Male_2`, `Pugiliste_Male_0`,
  `Pugiliste_Female_0`, `Pugiliste_Male_2`. Aucun bitmap ajouté ou retouché.
  Les mouvements restent des transformations de garde : aucune pose dessinée
  de poing/jambe tendue n'est encore produite. Leur lisibilité, en particulier
  le zéphyr, doit être jugée avant de décider d'un éventuel prérequis artistique.

Scénario de présentation, sans commande de jeu ni service backend :

- [Pilote normal](http://127.0.0.1:3001/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&pugilist-pilot=1) :
  un balayage sur trois rats dont un tombe, poing, zéphyr, puis cinq impacts
  avec critiques mixtes. Boutons `Rejouer`, `Normal` et `×2`.
- [Variante létale](http://127.0.0.1:3001/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&pugilist-pilot=1&contact-lethal=1) :
  la cible affaiblie tombe au deuxième contact ; les trois jets suivants du
  serveur ne deviennent pas des impacts visibles.
- Relance locale : `npm.cmd run dev:layout-browser` depuis la racine du projet.
  La fixture montre les formats canoniques ; elle ne prétend pas simuler une
  partie entière. Les preuves de sélection réelle et de projection proviennent
  séparément du résolveur autoritaire dans `tests/unit/dungeonPugilistContact.test.ts`.

Preuves techniques du 5 octobre :

- `npm.cmd test -- --run tests/unit/dungeonPugilistContact.test.ts tests/unit/dungeonContactProfile.test.ts tests/unit/encounterSceneProjection.test.ts tests/unit/dungeonCombatScene.test.ts tests/unit/dungeonPresentation.test.ts tests/unit/encounterPlayback.test.ts tests/components/DungeonCombatScene.test.tsx` : **111 tests / 7 fichiers réussis**.
- `tests/browser/dungeonCombatActions.responsive.browser.spec.ts` : **9 tests réussis** ; scénario multicible mis à jour pour le pas groupé.
- `npm.cmd run test:layout-browser -- tests/browser/dungeonPugilist.responsive.browser.spec.ts` : **6 tests réussis**, puis ajout du contrôle ×2 et exécution ciblée `--grep speed` : **2 réussis**. Soit **7 cas distincts** du pilote contrôlés : PC 1024/1280/1440, largeur 640 équivalente au zoom 200 %, arrêt létal Normal/×2 et sans animation.
- `npm.cmd run typecheck`, `npm.cmd run lint -- --quiet`, `npm.cmd run build` : réussis.
- `npm.cmd run check:bundle` : **264 078 octets gzip JS**, plus gros chunk **118 258** ; `npm.cmd run board:validate` : **157 tickets, 0 erreur**.

Revue ciblée : le débordement vertical de la cinquième valeur détecté dans le
pilote est corrigé et vérifié sur les quatre largeurs. Aucun changement de
transport/session, CI, autorité, inventaire ou ressource artistique. Le test
qui supposait un combo alors que l'IA choisissait une attaque normale a été
écarté ; seuls les combos réellement sélectionnés sont utilisés comme preuves
du résolveur. Les critères de lisibilité restent ouverts jusqu'au verdict visuel.

## Effets intégrés et verdicts — 28 novembre 2026

Détail, sources, licence et générateurs :
[`docs/development/cdi119-contact-impacts.md`](../../../../docs/development/cdi119-contact-impacts.md).

- `cleaving_strike` : « the sweep is good ».
- `rapid_combo` : éclat jaune `symmetrical_impact_001` du Super Pixel Effects
  Gigapack gratuit (Will Tice / unTied Games, attribution requise), puis motif
  fixe de placement et de taille sur les cinq contacts : « combo is perfect »,
  puis « perfect ».
- `earthen_fist` : même éclat teinté ocre et explosion d'éclats de roche en
  losange générés par script (`earth-shards.png`), validé dans la scène.
- `zephyr_strike` : arc diagonal CDI-118 teinté vert et feuilles pixel générées
  par script (`zephyr-leaves.png`) : « perfect ».
- Nettoyage : ancienne étoile CSS `fist-impact` et dimensions partagées
  devenues mortes supprimées.

Contrôles du 28 novembre : 111 tests / 7 fichiers ciblés, 16 tests Chromium
(`dungeonPugilist` et `dungeonCombatActions`), typecheck, lint, build,
`check:bundle` (264 078 B gzip JS, plus gros chunk 118 258 B),
`check:dungeon-visuals` et `board:validate` (157 tickets, 0 erreur) réussis.

Reste hors code : aucun écran de crédits n'existe ; l'attribution unTied Games
est consignée dans la documentation et doit rejoindre les crédits du jeu
lorsqu'ils seront créés. Aucun commit, push ni déploiement à cette date.

Clôture du 28 novembre 2026 : critères d'acceptation remplis, verdicts visuels
utilisateur obtenus ; ticket passé en Done à la demande de l'utilisateur.
