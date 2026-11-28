---
id: CDI-118
title: Différencier les frappes de contact simples et jumelles
status: Done
area: ui
priority: P1
size: M
risk: medium
source: Demande utilisateur du 13 septembre 2026 - appliquer le plan amélioré, sobre et lisible
depends_on: ["CDI-113","CDI-136","CDI-137","CDI-138","CDI-146","CDI-147","CDI-148","CDI-149","CDI-150"]
blocks: ["CDI-119","CDI-135"]
github_issue: null
related_docs: ["docs/development/dungeon-2d-action-production-plan.md","docs/development/dungeon-2d-encounter-plan.md","AGENTS.md","shared/data/skills.ts","src/domain/dungeonCombatScene.ts","docs/development/dungeon-2d-combat-effects.md","docs/architecture/2026-10-02-global-audit.md"]
---

# CDI-118 — Différencier les frappes de contact simples et jumelles

**Clôture locale du 5 octobre 2026 :** les quatre critères ci-dessous sont
satisfaits par le pilote validé et les contrôles rejoués. La relecture finale
ne relève pas d'écart bloquant dans ce lot. Publication Git préparée sous
l'autorisation Donjon 2D ; aucun déploiement.

Validation visuelle acquise au 2 octobre 2026 : version intégrée validée par l'utilisateur,
y compris les coûts sous les jauges. **Ancien écart de budget JS résolu** par
sa demande explicite de relever le plafond à 10 Mo (10 000 000 octets gzip),
sans plafond distinct par fichier. `npm.cmd run check:bundle` passe sur le
dernier build : 263671 B au total, plus gros fichier 118258 B. Les mentions de
budget bloquant ci-dessous sont historiques et remplacées par cette décision.
La recherche HTTP Archive/Arcep et ses limites sont consignées dans
`docs/development/cdi118-contact-slashes.md`. Aucun commit/push/déploiement.

La revue transversale demandée ensuite est consignée dans
[`2026-10-02-global-audit.md`](../../../../docs/architecture/2026-10-02-global-audit.md).
Elle a trouvé puis corrigé un second impact visuel après un premier coup létal,
invisible dans l'ancienne fixture trop simplifiée. La réévaluation du 5 octobre
retire les sujets session/transport des priorités : les reproductions isolées
ne démontrent pas d'incident joueur et ne bloquent pas CDI-118. La CI allégée
reste conservée ; le workflow backend garde son suivi avant réutilisation.
Ces observations ne donnent lieu à aucun correctif applicatif dans ce ticket.

## Objectif

Rendre lisibles les attaques de contact par mouvements courts et impacts adaptés à l’arme du sprite.

## Resultat utilisateur

Rendre lisibles les attaques de contact par mouvements courts et impacts adaptés à l’arme du sprite.

## Contexte

Lot C1 du plan amélioré. Le socle et les images déjà livrés sont réutilisés. Taille M relative, incluant intégration, contrôles et revue, hors attente visuelle ; pas un engagement de durée ni de production en série. Le pilote intégré est validé visuellement au 2 octobre 2026 ; cette validation ne couvre pas les autres familles d'action des tickets suivants.

## Perimetre autorise

Attaques de base compatibles, heavy_blow, quick_shiv, double_cut ; taille légère/lourde, estoc et armes jumelles. Réutiliser le pilote 113 et produire une pose seulement si son absence empêche la lecture.

## Hors perimetre

- Balayage/pugilat : CDI-119 ; armes équipées dynamiques et cycles complets exclus.
- Nouveau gameplay, refactor collatéral, déploiement ou modification de l’équipement affiché en fonction de l’inventaire.

## Contrat d'implementation

- Domaine partagé pour les règles ; projection/chronologie et modèles hors React ; rendu limité à la présentation.
- Utiliser identifiants structurés et clés visuelles historiques, pas les messages traduits, l’arme actuellement équipée ou le seul damageType/rôle ennemi.
- Réutiliser lecteur, composants et effets existants ; aucune abstraction ou dépendance nouvelle sans bénéfice direct.
- Une information par valeur, hors visage ; dégâts ivoire, critique ambre avec CRIT, soins verts, PM cyan sous les jauges. Police Grenze 800, contour sombre des lettres, sans cartouche. Chiffres de double_cut synchronisés aux contacts réels et séparés verticalement ; arrêt dès le premier létal même si la trace contient encore un jet excédentaire.
- Rythme validé au 2 octobre : Normal par défaut, 1 200 ms par action de mêlée, 1 800 ms pour projectile/magie/soin, 800 ms pour les autres pas ; durées divisées par deux en ×2. Résultats brefs 800/400 ms, critiques 1 000/500 ms, annonces 2 600/1 300 ms. Même facteur pour gestes, contacts et jauges ; changement de vitesse après le geste courant. Conserver 16 effets temporaires, nettoyage hors vue, ancienne trace honnête et mode sans animation complet.
- Si une retouche/pose est indispensable, créer son ticket A1/A2 sur des clés nommées et le relier comme prérequis du consommateur, de CDI-135 et de CDI-134 si héros. Aucun ticket artistique ne dépend du consommateur qu’il bloque.
- Alpha réel, boîte visible/pivot, arme entière, éclairage et cohérence de visage contrôlés sur les seules images modifiées ; pas de détourage runtime.

## Dependances

- CDI-113.

## Criteres d'acceptation

- [x] L’arme visible conserve forme et ancrage ; l’allonge ne tord ni bras ni manche.
- [x] heavy_blow est plus appuyée, quick_shiv plus brève et double_cut présente exactement les impacts reçus.
- [x] Normal, critique, esquive et létal avec survivant visent la bonne cible ; retour à la garde de la même identité après la dernière action.
- [x] Le scénario intégré est validé visuellement par l’utilisateur ; contrôles techniques ciblés, limites et éventuels tickets artistiques sont tracés.

## Tests

Fixtures des trois skillId, base sur plusieurs armes visuelles, double impact interrompu par un létal et lecture continue.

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
- Autorité serveur, RNG, résultats, XP/loot, révisions et idempotence conservés ; aucune commande depuis une animation. La cadence de présentation est désormais réglable sur décision utilisateur ; le dispatch attend toujours la fin du lecteur avant la suite de l'exploration.
- Autonomie technique/Git du chantier selon AGENTS.md ; validation visuelle par l’utilisateur écran par écran. Zéro déploiement sans contre-ordre explicite.

## Risques

- Ajouter des effets ou poses coûteux sans améliorer la lecture ; masquer une action absente par un fallback.
- Un changement de taille/pivot ou de durée désynchronise l’action et son résultat.

## Handoff

Fournir clés/actions couvertes, ressources conservées ou modifiées, références, scénario exact, preuves datées et verdict utilisateur. Mettre à jour le plan et les dépendances avant clôture ; toute lacune réelle bloque le ticket ou son propriétaire explicite, jamais une déclaration de couverture complète.

### Clôture et audit pré-publication — 5 octobre 2026

- Relecture ciblée : profils de contact liés aux identités historiques, projection
  des impacts/PV, chronologie Normal/×2, rendu et nettoyage des effets, usages des
  assets et compatibilité des scènes voisines. Aucun calcul métier ni changement
  de transport/session ; aucune nouvelle pose ou retouche de garde nécessaire.
- Le défaut réel A3 est **déjà corrigé** : arrêt de Double entaille au premier
  létal, avec preuve issue du vrai résolveur et fixture conservant les deux jets.
  La validation visuelle du 2 octobre reste acquise ; elle ne couvre pas les
  familles d'action des tickets suivants.
- `npm.cmd test -- --run tests/unit/dungeonContactProfile.test.ts tests/unit/dungeonCombatScene.test.ts tests/unit/encounterPlayback.test.ts tests/components/DungeonCombatScene.test.tsx tests/unit/encounterSceneProjection.test.ts` :
  **97 tests / 5 fichiers réussis**.
- `npm.cmd run test:layout-browser -- tests/browser/dungeonContactFamilies.responsive.browser.spec.ts tests/browser/dungeonCombatScene.responsive.browser.spec.ts tests/browser/dungeonCombatActions.responsive.browser.spec.ts tests/browser/dungeonChallenges.responsive.browser.spec.ts` :
  **65 tests Chromium réussis**, dont 34 de contact ; Normal/×2, bascule après
  le geste courant, PV intermédiaires, létal, coûts uniques, retours en garde,
  PC 1024/1280/1440, largeur réduite et équivalent zoom 200 %, modes sans
  animation et mouvements réduits, trésor/repos/épreuves et actions voisines.
- Typecheck, lint silencieux, build, `check:bundle` et `check:dungeon-visuals` :
  réussis. JavaScript : **263 671 octets gzip**, plus gros fichier 118 258,
  plafond utilisateur 10 000 000. Workboard : 157 tickets, zéro erreur avant
  déplacement ; validation rejouée par le déplacement.
- Vitest a nécessité une élévation ciblée après `spawn EPERM` d'esbuild dans
  le sandbox ; Chromium/build exécutés avec la même permission ciblée.
  `gh auth status` fonctionne hors sandbox via le trousseau Windows.
- Les 1 183 tests applicatifs globaux restent une preuve du 2 octobre, non
  rejouée intégralement le 5. Aucun SQL/parcours Supabase réel relancé pour
  cette clôture de présentation. A1/A2 restent des observations sans priorité
  ni correctif planifié, conformément à la réévaluation de pertinence.
- Suite : CDI-119 (balayage/pugilat). Avant son implémentation, aligner ses
  anciens timings/couleurs sur le contrat validé de ce ticket ; cette reprise
  n'autorise aucun changement de cadence ou de présentation déjà approuvé.

Les sections suivantes conservent l'historique des essais et contrôles. Leurs
mentions de budget bloquant, validation attendue ou statut `Doing` ne remplacent
pas la clôture et les décisions récapitulées ci-dessus.

### Revue transversale et correction létale — 2 octobre 2026

L'[audit transversal](../../../../docs/architecture/2026-10-02-global-audit.md)
documente le périmètre réellement relu, les défauts encore ouverts et les
mesures de chargement. A3 est un écart du ticket **déjà corrigé** : le serveur
peut fournir deux jets même si le premier suffit à tuer ; la projection
visuelle s'arrête désormais à zéro PV. Test ajouté avec le vrai résolveur,
fixture navigateur conservant les deux jets, sans changement des règles.

Preuves locales : 97 tests ciblés réussis, puis 1 183 tests applicatifs réussis
dans le contrôle global des reproductions ; cinq anciens tests navigateur
corrigés et réussis, puis 34 tests de contact réussis avec la nouvelle fixture.
Typecheck, lint, build et budget réussis. Les deux reproductions rouges de
session/timeout restent isolées dans `.tmp/` et expliquées dans l'audit.

Mesure du build de production avec API locale synthétique : environ 245 Ko
de JS réellement transférés au chargement, 9,66–9,80 Mo de ressources locales
initiales et 11,55–12,01 Mo observés au début du premier combat. Polices Google
externes exclues. À 10 Mbit/s + 40 ms : bouton Explorer disponible en 5,36 s à
froid, 341 ms à chaud ; un seul échantillon par profil, pas une mesure du
backend de production. Aucune preuve de 60 FPS ou de performance universelle.

Les validations visuelles déjà données restent acquises. SQL et parcours
connectés réels non rejoués pendant cette revue : Docker Desktop indisponible.
Les défauts A1/A2 et l'écart CI A5 sont tracés hors du lot de contact ; aucun
commit, push, déploiement ou clôture générale du chantier n'est déclaré.

### Pilote local du 1er octobre 2026 — rejeté, correction à préparer

Verdict utilisateur : **rejeté, lecture incompréhensible**. Demandes : afficher
la compétence utilisée, renforcer l'effet de hit et rechercher des références
avant de modifier à nouveau le rendu. Les tests ci-dessous prouvent seulement
le fonctionnement technique du premier essai, pas sa lisibilité.

- Scénario intégré : `http://127.0.0.1:3001/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1` ; lecture automatique réelle à 400 ms, bouton Rejouer.
- Quatre identités pilotes : Novice M01 (épée), Guerrier M03 (hache à deux mains), Voleur M04 (dague), Voleur M05 (deux dagues). Normal, critique, esquive, deux impacts et premier impact létal avec deux survivants sont présents.
- Catalogue de gestes fondé sur les gardes historiques Novice/Guerrier/Voleur (index 10–19 réattribués comme les images), Veilleur et Guetteur du Bastion. Matrice Novice CDI-148 et registres CDI-149/150 relus ; gardes Guerrier masculines, Guerrier F01 et Voleur féminines inspectées pour compléter les armes non détaillées dans les registres. Aucun choix depuis l'inventaire ou les noms traduits.
- Réutilisation intégrale des images : translation et rotation rigides, pas de déformation locale de bras ou d'arme. Aucune nouvelle pose produite ; leur suffisance reste à juger visuellement.
- Contacts de base 160 ms ; heavy_blow 220 ms / retour 400 ms ; quick_shiv 96 ms / retour 240 ms ; double_cut 110 puis 260 ms / retour 400 ms, uniquement lorsque ces impacts existent dans la trace. `hitCount` ne fabrique pas un second coup. PV intermédiaires suivent les contacts ; bulles conservées à 600 ms d'écart et 1 000 ms de vie. La seconde bulle est donc un rappel retardé du deuxième contact, pas un nouvel impact.
- Contrôles préalables réussis : typecheck ; 60 tests de scène existants ; 4 tests ciblés de projection CDI-118 ; 1 test Chromium du lecteur continu (double impact, interruption létale, fin et nettoyage). Workboard validé au déplacement (157 tickets, aucun avertissement).
- Reste avant clôture : verdict utilisateur sur cet écran, compléter les scénarios d'armes nécessaires et les contrôles de cycle/régression proportionnés ; lint, build/budget JS, vérifications PC/zoom/sans animation et audit final. Budget JS non remesuré à ce stade (marge précédente de 734 octets seulement). Aucune validation globale du catalogue, aucun commit/push ou déploiement de CDI-118.

### Recherche après rejet — annonce et impact

- **Annonce visuelle observée** : captures officielles Square Enix, [Octopath Traveler 0, présentation du 4 septembre 2025](https://www.square-enix.com/asia/newsportal/en/topics/octopathtraveler0/post04.html). Captures anglaises `ot0_pub2_ss_en_02.jpg`, `05.jpg`, `15.jpg` téléchargées et effectivement ouvertes : cartouche central supérieur `Prism Mist`, `Fluid Stance`, `Aelfric's Favor`, distinct des chiffres sur les bénéficiaires. Elles prouvent emplacement et séparation des informations, pas la durée d'affichage. Les fonds floutés du site Octopath original ont été écartés. Fichiers de travail dans `tmp/cdi118-research/`, non destinés au jeu.
- **Impact vérifié dans le code et l'asset** : [Slime Team Manager, slimes.js](https://github.com/Arias1101/Slime-Team-Manager/blob/e6a37d95b870e643d0aee33f4162e60b551a6f07/js/slimes.js#L931) : dégâts ancrés à la cible et flash blanc retiré après 180 ms ; [enemies.js](https://github.com/Arias1101/Slime-Team-Manager/blob/e6a37d95b870e643d0aee33f4162e60b551a6f07/js/enemies.js#L3229) : coupe de mêlée séparée, dix frames à 50 ms. Planche `images/projectiles/slash1.png` ouverte : arc de coupe qui apparaît puis se dissipe. Lecture de code + image, pas mesure d'une vidéo en jeu.
- **Principe de hiérarchie** : [Riot, Clarity in League](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) : rendre les actions reconnaissables, proportionner leur importance visuelle et limiter le bruit. Adaptation CDIdle proposée : annonce de compétence distincte des dégâts, impact bref localisé et réaction de la cible ; accent critique renforcé, aucun impact de réussite sur esquive.
- **Écarts à résoudre (P1, directement utiles)** : nom de compétence absent à l'écran ; trait de contact insuffisant selon le verdict utilisateur ; seconde bulle à 710 ms pour un contact à 260 ms, ce qui sépare visuellement cause et résultat. À 400 ms par action, un cartouche remplacé à chaque pas risque de rester trop bref : politique de persistance ou cadence de présentation à choisir explicitement avant modification. Aucun changement de cadence ni nouvelle correction applicative dans cette phase de recherche.

### Recherche élargie — sept références distinctes

Demande utilisateur : au moins six références, puis examen réel de leur contenu
avant correction. Sept références retenues ci-dessous ; plusieurs captures ou
clips du même jeu comptent pour une seule référence. Les propositions CDIdle
restent des adaptations à valider, pas des comportements déjà implémentés.

| Référence primaire | Preuve effectivement consultée | Apport pour CDI-118 et limite |
| --- | --- | --- |
| [Octopath Traveler 0 — Square Enix](https://www.square-enix.com/asia/newsportal/en/topics/octopathtraveler0/post04.html) | Trois captures officielles ouvertes, détaillées ci-dessus. | Nom de compétence dans un cartouche distinct des valeurs sur les bénéficiaires. Placement vérifié ; durée inconnue. |
| [Slime Team Manager — code au commit e6a37d9](https://github.com/Arias1101/Slime-Team-Manager/blob/e6a37d95b870e643d0aee33f4162e60b551a6f07/js/slimes.js#L931) | Code des dégâts/flash et planche de coupe ouverts. | Cible, flash et chiffre liés ; coupe sur un calque séparé. Les 180 ms du flash et dix frames à 50 ms viennent du code, pas d'une mesure en jeu. Ne pas reprendre ses calculs de dégâts client. |
| [Chained Echoes — page officielle Steam](https://store.steampowered.com/app/1229240/Chained_Echoes/) | Clip de combat de 2,72 s téléchargé et images extraites ouvertes ; contact détaillé à 25 images/s entre 1,40 et 1,96 s. | L'oiseau avance, un éclat blanc/bleu apparaît sur le personnage du bas, puis le nombre 78 reste visible pendant le retour. Bonne référence pour localiser contact et résultat. Extrait promotionnel sans interface complète : ne prouve pas l'annonce de compétence. |
| [Sea of Stars — Sabotage Studio](https://seaofstarsgame.co/) | GIF officiels Valere et Zale de 1,55 s, images extraites et ouvertes, dont le début à 25 images/s. | Préparation du corps puis trajectoire visible du bâton ou de la lame ; la traînée accompagne l'arme. Référence de geste uniquement : aucune cible ni réaction reçue dans ces GIF. Les proportions des personnages ne sont pas une nouvelle cible artistique CDIdle. |
| [TFT — Baron versus T-Hex, Riot](https://teamfighttactics.leagueoflegends.com/en-us/news/dev/talking-tactics-baron-versus-t-hex/) | Article des responsables animation/VFX lu ; clip T-Hex de 20,83 s téléchargé et planches couvrant la séquence ouvertes. | Petits tirs puis préparation et grand rayon bleu dirigé depuis la bouche ; impacts/chiffres près de la cible. L'article explique le choix du rayon pour préserver la lecture. Retenir direction et différence d'intensité ; ce rayon géant serait disproportionné pour nos frappes courantes. Le premier clip Baron montre son invocation, pas un hit de mêlée. |
| [GDQuest — Juicing up your game attacks](https://www.gdquest.com/library/juicy_attack/) | Tutoriel lu ; clips final-result (5,40 s) et enemy-reaction-animation (4,50 s) téléchargés, premières quatre secondes décomposées et ouvertes. | Trajectoire de lame, silhouette blanche de la cible, particules, réaction et chiffre sont des éléments distincts. Le tutoriel explique anticipation, accélération, recul et gel d'impact. Retenir le contact local ; ne pas transposer le gel global démonstratif à chaque action automatique. |
| [The Battle for Wesnoth — AnimationWML](https://wiki.wesnoth.org/AnimationWML#Timing.2C_Clock.2C_Multiple_animations) | Documentation du moteur lue : horloge commune, attack/defend, value_second et hits. | Attaque et défense se synchronisent au point de contact ; numéro de frappe et résultat hit/miss/kill sélectionnent les animations. Référence technique, aucune partie filmée inspectée. Adaptation : un instant commun pour contact, réaction, PV et résultat, fondé sur chaque impact réellement reçu. |

#### Médias et limites de la vérification

- Le navigateur de recherche est indisponible dans cette session. Les observations animées proviennent d'images décodées depuis les médias officiels, pas d'une lecture interactive du jeu ni d'une écoute audio. Les planches espacées ne permettent pas de certifier des durées fines de flash.
- Médias de travail dans `tmp/cdi118-research/`, hors assets applicatifs et hors publication : `chained-1.webm`, `sos-valere.gif`, `sos-zale.gif`, `tft-thex.mp4`, `gdquest-final.mp4`, `gdquest-reaction.mp4`. Planches : `chained-contact.png`, `sos-valere-detail.png`, `sos-zale-detail.png`, `tft-thex.png`, `tft-thex-rest.png`, `gdquest-final.mp4.png`, `gdquest-reaction.mp4.png`.
- Sources directes des médias : [Chained Echoes](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1229240/extras/b2ae3b5291f8ed469801d069befa4625.webm), [Valere](https://seaofstarsgame.co/wp-content/uploads/2020/03/moongirl-attack-1x-1.gif), [Zale](https://seaofstarsgame.co/wp-content/uploads/2020/03/sunboy-attack-1x-1.gif), [T-Hex](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news/c11b48ebf6d8ee756a8a1b65a65c4c82ae1df063.mp4), [GDQuest résultat](https://www.gdquest.com/library/juicy_attack/videos/final-result.mp4), [GDQuest réaction](https://www.gdquest.com/library/juicy_attack/videos/enemy-reaction-animation.mp4).
- Écartés comme preuves de hit : second clip Chained Echoes (scène narrative), invocation du Baron, fonds floutés Octopath. La piste Darkest Dungeon II sur l'attribution des dégâts reste hors des sept références retenues : article indexé mais URL directe en 404. Le texte Riot « Clarity in League » reste un complément de hiérarchie visuelle.

#### Synthèse proposée pour la correction

1. **Annonce (P1, forte utilité)** : afficher acteur et nom canonique de compétence hors des visages, avec une persistance lisible. Le pas de 400 ms ne doit pas imposer le remplacement du seul libellé toutes les 400 ms. Prévoir une courte liste bornée des dernières annonces si le rythme est conservé ; sa taille et sa durée restent à tester visuellement.
2. **Contact (P1, forte utilité)** : différencier la trajectoire de l'arme et le hit reçu. Coupe brève pour taille, accent directionnel pour estoc, impact plus appuyé pour frappe lourde ; flash et petit recul sur la cible. Critique plus marqué sans masquer les identités ; esquive sans éclat de réussite.
3. **Chronologie (P1, forte utilité)** : résoudre les contacts double_cut à 110/260 ms face aux bulles à 110/710 ms. Deux impacts espacés de 150 ms ne peuvent pas avoir des chiffres simultanés aux contacts tout en respectant 600 ms entre départs. Choisir explicitement entre une exception de présentation pour les doubles coups (chiffres décalés spatialement, contacts synchrones) et une séquence visuelle plus longue. Ne modifier silencieusement ni le contrat des bulles ni la cadence logique. Préférence à examiner : conserver la cadence et adapter l'affichage des doubles coups pour éviter une file d'animations qui s'allonge.
4. **Fidélité (obligatoire)** : deux hits seulement si deux impacts sont présents ; arrêt au premier létal, bonne cible, critique par impact, retour à la garde. Noms de la fixture issus des noms canoniques, pas de libellés inventés. Mode sans animation : annonces et résultats restent complets.
5. **Validation suivante** : un scénario intégré comprenant base, frappe lourde, estoc rapide, double normal, second critique, esquive et premier létal. Vérifier la compréhension au rythme réel, puis contrôles techniques ciblés et budget JS avant toute clôture. La recherche ne valide pas le pilote rejeté et aucune correction applicative supplémentaire n'a été effectuée ici.

### Références d'implémentation — code et intégration CDIdle

Complément demandé par l'utilisateur après les références visuelles. Sources
lues, pas seulement repérées ; les exemples externes n'ont pas été exécutés.
Les six entrées comprennent trois implémentations avec code, une documentation
de moteur et deux documentations de plateforme. Aucun ajout de dépendance.

| Source | Mécanisme vérifié | Adaptation proposée |
| --- | --- | --- |
| [Pokémon Showdown — battle-animations.ts](https://github.com/smogon/pokemon-showdown-client/blob/master/play.pokemonshowdown.com/src/battle-animations.ts) | `runMoveAnim` choisit par identifiant ; `animateEffect` et `resultAnim` utilisent `timeOffset`. `startAnimations` vide les effets précédents ; `finishAnimations` attend les animations enregistrées. `message` et `abilityActivateAnim` gèrent des textes distincts des dégâts. Lecture de `master`, lien évolutif. | Séparer annonce, geste, effet et résultat, avec une chronologie commune. Garder notre lecteur et nos limites ; ne pas importer jQuery, son moteur d'attente ou son fallback d'attaque. `abilityActivateAnim` annonce un talent Pokémon : ce n'est pas une preuve d'annonce de compétence CDIdle. |
| [Slime Team Manager — enemies.js, spawnSlashEffect](https://github.com/Arias1101/Slime-Team-Manager/blob/e6a37d95b870e643d0aee33f4162e60b551a6f07/js/enemies.js#L3231) | Élément de coupe indépendant, spritesheet 5 colonnes × 2 lignes ; changement de frame toutes les 50 ms, arrêt de l'intervalle et suppression au terme. Dans `slimes.js`, classe de flash retirée à 180 ms sur la cible. | Effet de contact séparé du sprite, durée bornée et nettoyage explicite. Les coordonnées fixes et timers dispersés de cet exemple ne constituent pas notre architecture. |
| [GDQuest — Juicing up your game attacks](https://www.gdquest.com/library/juicy_attack/) | Shader de flash préservant l'alpha ; `take_damage` déclenche la réaction et instancie le chiffre. `knock_back` dirige particules et recul à l'opposé de l'attaquant ; le label peut bouger indépendamment de la cible. | Flash sur la silhouette, recul directionnel et chiffre dans un calque indépendant du mouvement. Transposer les principes à nos couches DOM/CSS, sans physique de collision ni recalcul des dégâts. |
| [Wesnoth — AnimationWML](https://wiki.wesnoth.org/AnimationWML) | Attaque et défense partagent une horloge centrée sur le contact ; `value_second` indique le numéro de frappe et `hits` distingue touche, échec et mort. | Un instant de présentation par impact réel, réutilisé pour réaction, PV et chiffre ; chaque coup possède sa cible et son résultat. Les animations ne deviennent jamais autoritaires. |
| [MDN — animationend](https://developer.mozilla.org/en-US/docs/Web/API/Element/animationend_event), [animate](https://developer.mozilla.org/en-US/docs/Web/API/Element/animate), [cancel](https://developer.mozilla.org/en-US/docs/Web/API/Animation/cancel) | `animationend` n'est pas émis si l'animation est interrompue par suppression de l'élément ou de l'animation. Web Animations expose des animations annulables ; `cancel` rejette une promesse `finished` active avec `AbortError`. | Garder l'expiration explicite du flux existant, sans dépendre uniquement d'un événement de fin CSS. L'API native reste une option si un besoin de contrôle précis est démontré ; aucune migration décidée. |
| [React — useEffect](https://react.dev/reference/react/useEffect#my-effect-runs-twice-when-the-component-mounts) | Nettoyage au changement de dépendances/démontage ; cycle supplémentaire setup/cleanup en Strict Mode de développement. | Effets identifiés par action/impact, timers nettoyés et absence de doublon après remontage ou replay. Réutiliser le hook existant, pas un moteur par composant. |

#### Points d'intégration vérifiés et plan technique proposé

- **Annonce** : `shared/domain/authoritative-dungeon.ts` émet déjà `skillName`. `src/domain/encounterSceneProjection.ts` expose `skillId` mais pas ce nom dans `EncounterSceneStep`. Préserver le nom historique quand il existe et définir un repli explicite pour les anciennes traces. Préparer l'annonce hors React, puis l'afficher séparément des bulles.
- **Chronologie** : `src/domain/dungeonContactProfile.ts` fournit déjà les contacts ; `src/domain/dungeonCombatScene.ts` les utilise pour les PV et le marqueur, mais programme les chiffres avec le premier contact et l'espacement de 600 ms. Après arbitrage du contrat de présentation décrit plus haut, faire dériver ces sorties du même contact par impact. Éviter des constantes divergentes entre TypeScript et keyframes CSS.
- **Rendu** : `DungeonCombatScene.tsx` possède déjà des couches de mouvement, repos et réaction ; `DungeonCombatScene.module.css` contient les gestes et marqueurs. Conserver l'ancrage des sprites validés ; donner une vraie forme au hit local et garder les chiffres indépendants du recul. La référence GDQuest avec arme séparée ne permet pas de faire pivoter la seule lame d'un sprite CDIdle monobloc. Si le geste rigide reste illisible après correction, une pose ciblée reste nécessaire selon le contrat artistique du ticket.
- **Durée de vie** : `useDungeonCombatEffectStream.ts` déduplique par identifiant, borne les entrées, calcule leur expiration et nettoie son timer. Réutiliser ce mécanisme ; vérifier replay, changement de scène, démontage et mode sans animation. Ne pas déclencher une commande métier depuis `animationend` ou une promesse d'animation.
- **Vérifications utiles après correction** : projection du nom historique, instant commun par impact, second critique indépendant, premier létal sans second hit, esquive sans flash de réussite, annonces encore accessibles sans animation, absence d'effets orphelins et plafond de 16 effets. Réutiliser les tests existants du lecteur continu et compléter seulement les comportements modifiés. Budget JS à remesurer avant clôture.

Statut de ce complément : recherche et documentation seulement. Aucun moteur
tiers importé, aucun changement applicatif ni validation visuelle supplémentaire.

### Premier affichage après recherche — annonce rejetée

Verdict utilisateur : le choix d'affichage des noms d'attaques est rejeté.
La liste de trois annonces au-dessus de la scène décrite ci-dessous a été retirée.

- Annonces acteur + action au-dessus de la scène, trois entrées maximum, durée de 1 600 ms ; visibles également sans animation. Nom historique `skillName` transmis depuis la trace ; ancienne trace sans nom identifiée explicitement. Fixture corrigée : « Frappe lourde » et « Surin rapide ».
- Hit local élargi : arc de coupe ou trait d'estoc, éclat de contact, accent critique ; flash blanc et recul de la cible. Début de réaction neutre pour éviter un flash pendant le délai avant contact. Aucun nouveau sprite, aucune déformation locale d'arme.
- Double entaille : chiffres à 110/260 ms comme les contacts, deux positions verticales, PV intermédiaires conservés. Espacement temporel historique préservé hors de cette exception. Aucun second impact fabriqué après le premier létal.
- Flux d'effets réutilisé sans objets intermédiaires redondants ; branche commune de mise à jour immédiate/sans animation simplifiée. Aucun moteur ou paquet ajouté. Aucun changement final de configuration Vite ou de plafond budgétaire.
- Preuves techniques : typecheck et lint réussis ; 76 tests dans quatre fichiers Vitest réussis. Huit contrôles Chromium ciblés réussis au cumul (sept lors de la campagne, puis reprise du test continu après correction de son assertion CSS) : lecteur continu, PV 34→30→24, deuxième critique, premier létal, fin/nettoyage, annonces hors scène aux largeurs 1024/1280/1440/640, sans animation et réduction des mouvements ; régression de scène au viewport équivalent zoom 200 %. Ces contrôles sont structurels, pas un verdict artistique. L'horloge CSS n'est pas simulée par `page.clock` : délais/keyframes vérifiés séparément des timers de PV.
- **Écart P1 bloquant avant publication : budget JS.** Build réussi, `check:bundle` échoue avec **262 339 octets gzip** pour un plafond de **262 144**, soit **195 octets de dépassement**. Plus gros chunk 118 106 octets, sous son plafond. Essais de minification supplémentaires sans résultat suffisant retirés. Réduire le code livré, reconstruire et obtenir `check:bundle` vert avant clôture/commit/push ; aucune hausse silencieuse de budget. Cet écart reste dans CDI-118, pas reporté sur un ticket futur.
- À obtenir : verdict utilisateur sur le pilote corrigé au rythme réel, puis adaptations éventuelles et audit final des critères. CDI-118 reste Doing, aucun commit/push ou déploiement.

### Nouvelle annonce locale — validation visuelle attendue

- Suppression du mini-journal, de son espace réservé et de son second flux temporel. Le nom de compétence apparaît au-dessus du lanceur, sans répéter son nom ; aucune annonce sur les attaques de base.
- Durée de 1 000 ms, fondu final, une seule annonce rendue par acteur. Même flux d'effets que les résultats, compris dans le plafond global de 16 ; nettoyage en fin de combat. Nom historique conservé, repli « Compétence inconnue » si absent. Mode sans animation et réduction des mouvements conservent le texte sans fondu.
- Position sous le personnage écartée après détection d'une coupe par le bord inférieur. Position finale au-dessus, marge de 2,2 rem pour les chiffres ; contrôles géométriques réussis aux largeurs 1024/1280/1440/640. Ce contrôle ne remplace pas le verdict visuel de l'utilisateur.
- Preuves du nouvel état : typecheck, lint, 76 tests de projection/présentation et six tests Chromium du pilote réussis. Aucun changement de sprites, de résultats serveur ou de cadence.
- Build réussi ; budget encore en échec à **262 283 octets gzip**, dépassement de **139 octets**. Remplace la mesure précédente de 195 octets ; même condition de clôture : obtenir `check:bundle` vert avant publication. Aucun commit/push ni déploiement.

### Différenciation des gestes — nouveau retour utilisateur

Retour : annonce « mieux », mais aucune différence perceptible entre coup
normal et compétence dans le mouvement du sprite. Cela ne valide pas encore
le pilote complet.

- Cause vérifiée : Surin rapide utilisait la même animation que le coup normal, simplement raccourcie ; une arme lourde partageait ses amplitudes avec Frappe lourde. Variations trop discrètes selon le verdict utilisateur.
- Correction CSS : coup de base plus compact ; Frappe lourde arme en arrière avec inclinaison tenue puis engagement plus ample ; Surin rapide possède une fente propre et un retour plus rapide ; Double entaille effectue deux passages avec inclinaisons opposées et retrait intermédiaire. Le premier passage létal conserve une seule frappe.
- Contacts conservés à 220 ms (lourde), 96 ms (rapide), 110/260 ms (double) ; pas logique 400 ms inchangé. Aucun nouvel asset ou changement de proportions ; translations/rotations rigides uniquement. Limite explicite : les bras et l'arme ne bougent pas indépendamment du sprite, ce qui demanderait des poses dédiées si le résultat demeure insuffisant.
- Preuves : sept tests Chromium du pilote passent, dont mesure des matrices CSS aux moments clés (normale/compétence avec la même arme, deux passages opposés, recul intermédiaire, échelle conservée). Horloge CSS positionnée directement pour ce test, distincte de l'horloge des événements. Typecheck, lint et build réussis.
- Dernière mesure : **262 292 octets gzip**, soit **148 octets au-dessus** du plafond de 262 144 ; écart toujours bloquant avant publication. Nouvelle validation visuelle attendue ; CDI-118 reste Doing, aucun commit/push ni déploiement.

### Normal / ×2 et étiquettes prolongées — 1er octobre 2026

- Demande utilisateur : l'ancien tempo convient au ×2 mais reste trop rapide en Normal ; ajout du sélecteur explicitement choisi. Retour suivant : tempo « pas mal », étiquettes à prolonger. Ce retour ne clôt pas la validation de tout CDI-118.
- Normal à 800 ms par pas, ×2 à 400 ms. Le lecteur retime les échéances futures à la prochaine frontière de pas ; un geste commencé conserve sa vitesse. Les effets encore présents gardent leur durée initiale, les PV intermédiaires de Double entaille restent synchronisés. Rejouer utilise la vitesse sélectionnée, sans relancer une commande métier.
- Affichage prolongé de 30 % : durée de référence des étiquettes 1 300 ms, soit 2 600 ms en Normal. Une nouvelle compétence du même acteur remplace son nom précédent ; plafond global de 16 et nettoyage de fin conservés. Mouvements ambiants de garde inchangés.
- Portée : préférence en mémoire pendant la session de l'application ; aucun stockage serveur ni nouveau résultat de combat. Le dispatch attend déjà le lecteur : Normal retarde donc aussi la disponibilité de la suite de l'exploration, tandis que ×2 retrouve l'ancienne durée. Le délai d'auto-exploration de 4 750 ms reste inchangé.
- Preuves ciblées : 102 tests Vitest réussis ; 14 tests Chromium aux deux vitesses, puis un test supplémentaire de bascule au milieu de Double entaille réussi (PV 34 → 30 → 24, durée du geste et des anciennes étiquettes préservée). Le pilote utilise le lecteur de production et une trace déterministe ; il ne remplace pas la validation visuelle utilisateur ni une preuve de gameplay serveur.
- Contrôle final : typecheck, lint et build réussis ; workboard valide (157 tickets, zéro erreur), diff sans erreur. Budget JavaScript : **262 633 octets gzip**, dépassement de **489 octets**. Budget toujours à corriger avant publication, sans relever le plafond. CDI-118 reste Doing, pas de commit/push ni de déploiement.

### Reprise après interruption — Double entaille, 1er octobre 2026

- Dernière consigne utilisateur retrouvée dans la session interrompue et confirmée à la reprise : petit recul pour armer, une seule avancée avec deux coups rapprochés, puis retour ; une seule annonce de compétence et un seul coût en mana par activation.
- Geste corrigé sans retrait entre les deux contacts ni inversion de l'inclinaison. Contacts à 110/190 ms en ×2, 220/380 ms en Normal ; réactions, chiffres et PV utilisent ces instants. Le sprite reste monobloc : aucune animation indépendante des bras ou des dagues, aucun nouvel asset.
- La démonstration principale ne lance désormais Double entaille qu'une fois. L'ancien second lancement, interrompu par un premier coup létal, reste disponible séparément en ajoutant `&contact-lethal=1` à l'URL du pilote. Les deux variantes restent testées ; aucune suppression d'une véritable activation dans le lecteur de production.
- Les PM fictifs du harness sont alignés sur les coûts du catalogue : Frappe lourde 14, Surin rapide 16, Double entaille 32. Pour cette dernière, une annonce et une bulle `PM −32 · 68/100`, conservées pendant les deux contacts sans remontage. Aucun changement du calcul ou du prélèvement serveur.
- Preuves de reprise : 92 tests Vitest dans `dungeonContactProfile`, `dungeonCombatScene`, `DungeonCombatScene`, `encounterPlayback` et `encounterSceneProjection` ; 17 tests Chromium dans `dungeonContactFamilies.responsive.browser.spec.ts`. Vérification des trajectoires CSS, des deux PV intermédiaires, du coût unique, du changement de vitesse, du létal, du nettoyage, des quatre largeurs et du mode sans animation. Typecheck, lint, build et `git diff --check` réussis. Ce sont des preuves techniques, pas une validation visuelle.
- Dernière mesure du budget : **262 665 octets gzip**, soit **521 octets au-dessus** du plafond de 262 144. Cet écart P1 reste bloquant dans CDI-118 : réduire le code livré puis obtenir `check:bundle` vert avant publication, sans relever le plafond. La correction du geste attend également le verdict visuel utilisateur avant clôture. Aucun commit, push ou déploiement effectué pendant cette reprise.
- Pilote relancé : `http://127.0.0.1:3001/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&contact-families=1`, bouton Rejouer.

### Effets de toutes les frappes du pilote — 1er octobre 2026

- Retour utilisateur : mouvements « pas mal », effets encore insuffisants pour toutes les frappes, pas seulement Double entaille ; remarque sur la forme en étoile confirmée. Ce retour valide la direction des mouvements sans clôturer le pilote.
- Étoile supprimée sur tous les marqueurs de contact CDI-118. Trace courbe effilée pour la taille légère, plus large et plus verticale pour l'arme lourde, trace droite pointue pour l'estoc ; Double entaille conserve deux orientations. Critique signalé par un éclat légèrement renforcé, sans étoile supplémentaire. Formes préparées dans le CSS, avec masque SVG intégré ; aucun bitmap ni paquet ajouté.
- La trace se révèle puis s'efface dans la longueur au lieu de grossir sur place. Durée 70 ms en ×2, 140 ms en Normal, inférieure à l'intervalle de 80/160 ms entre les deux coups. Mouvements des acteurs, instants des contacts, PV/PM, étiquettes et réactions inchangés.
- Référence locale réouverte : `tmp/cdi118-research/slime-slash1.png`, coupe progressive puis dissipation ; réutilisation des conclusions de la recherche déjà consignée. Le dessin est propre au rendu CDIdle, pas une copie de l'asset.
- Contrôles : 17 tests Chromium ciblés réussis aux deux vitesses, dont durée des traces, contacts, létal, annonces/coût uniques, responsive et modes sans animation ; build et diff sans erreur. Pas de nouvelle campagne unitaire pour cette seule modification CSS. Budget JS remesuré à **262 667 octets gzip**, dépassement de **523 octets** : même écart P1 bloquant avant publication, à résoudre dans CDI-118.
- Validation visuelle utilisateur attendue sur les effets du pilote. Cette modification ne constitue pas une validation des projectiles, sorts ou autres familles des tickets suivants. CDI-118 reste Doing ; aucun commit/push ni déploiement.

### Ajustement utilisateur — rouge, taille, durée et hauteur de contact

- Retour suivant : effets trop blancs, trop rapides même en Normal, puis demande explicite de rouge, d'une taille supérieure et d'un placement devant le torse/la tête de la cible.
- Traces rouges sans cœur blanc, dimensions augmentées d'environ 50 %, halo critique rouge. Durée portée de 70 à 220 ms en ×2 et de 140 à 440 ms en Normal ; apparition suivie d'un fondu progressif. Les deux traces peuvent désormais se chevaucher pendant leur dissipation, avec des départs inchangés à chaque impact réel. Le flash blanc opaque de la cible est remplacé par un léger éclaircissement préservant ses détails.
- Centre de l'effet à 50 % de la largeur et 35 % de la hauteur du cadre visuel du sprite, indépendant de la hauteur des noms/jauges ; calque de contact devant le sprite. Ce placement générique du haut du corps reste à valider visuellement selon les silhouettes du pilote.
- Contrôles ciblés après placement : quatre tests Chromium réussis (contacts/placement et sans animation aux deux vitesses), dont centre dans la zone supérieure du cadre visuel. Mouvements, impacts et coûts inchangés. Aucun nouveau build pour ces seuls ajustements CSS : la dernière mesure de budget reste celle consignée plus haut, non remesurée ici. Validation visuelle toujours attendue ; pas de commit/push/déploiement.

### Correction du repère torse/tête des cibles du pilote

- Demande réitérée par l'utilisateur : effet devant la cible, au niveau torse/tête. Écart identifié : le test précédent contrôlait le cadre visuel, alors que les trois rats contiennent des marges transparentes importantes ; ce contrôle ne prouvait pas un contact sur leur corps.
- Les trois PNG source ont été ouverts. Points tête/poitrail définis dans les images v1 puis projetés en CSS avec leur échelle, ancrage et affichage `contain` aligné en bas. Les coordonnées restent liées aux trois identités exactes ; aucun déplacement des sprites ni modification de leur taille. Le marqueur garde son calque devant le sprite. Les autres identités conservent le repère générique : aucune couverture anatomique globale revendiquée.
- Sept contrôles Chromium ciblés réussis : impacts et mode sans animation aux deux vitesses, plus les trois rats aux largeurs 640/1024/1440. Le nouveau test vérifie le point dans les coordonnées de l'image réellement affichée et un alpha supérieur à 200 au centre du contact ; il remplace le test insuffisant du seul cadre. Une erreur de déclaration en double du nouveau test a été corrigée avant cette campagne réussie.
- Rouge, dimensions agrandies, durée 440/220 ms et mouvements conservés. Verdict visuel utilisateur encore requis ; budget JS non remesuré pour cette correction CSS, écart de publication toujours ouvert.

### Slash devant la silhouette — nouvelle proposition visuelle

- Retour utilisateur : placement meilleur mais trop sur la cible ; avancer l'effet devant elle. Slash reconnaissable, rendu esthétique rejeté.
- Décalage horizontal de 18 % de la largeur du cadre vers le camp attaquant, avec la hauteur tête/poitrail conservée. Sur les rats, centre désormais vers 15 % de la largeur de l'image, devant le repère anatomique à 36 %. Calque de contact conservé devant le sprite.
- Arc redessiné avec deux courbes cubiques et extrémités plus effilées, dégradé rouge sombre et bord rouge atténué. Suppression de la révélation/disparition par découpe rectangulaire ; balayage angulaire court suivi d'un fondu, durée toujours 440 ms en Normal et 220 ms en ×2. Estoc pointu conservé. Aucun changement du mouvement des personnages, des contacts ou des résultats.
- Sept contrôles Chromium ciblés réussis : contacts, modes sans animation et placement des trois rats à 640/1024/1440. Le test vérifie le décalage vers l'avant et conserve la preuve du repère de hauteur sur le corps opaque. Ces contrôles ne valident pas l'esthétique ; nouveau verdict utilisateur attendu. Écart de budget toujours ouvert, aucun commit/push/déploiement.

### Recherche de rendus après nouveau rejet — aucun changement applicatif

Verdict utilisateur : effet encore trop sur la cible, rendu pire et trop transparent.
La dernière variante CSS est donc rejetée, malgré ses contrôles techniques.

**Constats vérifiés dans notre code :** opacité maximale 0,85, puis 0,4 dès la
moitié de la durée, multipliée par les zones transparentes du dégradé. La forme
reste un masque fixe qui tourne et se dilate. Enfin le centre de l'effet a été
déplacé, mais sa largeur de 6 à 7,2 rem continue de recouvrir la cible : vérifier
son centre ne prouve pas que la masse visible reste devant la silhouette.
Ces deux contrôles devront porter sur la matière visible et la zone occupée.

#### Références effectivement examinées

| Source | Preuve et intérêt | Intégration et limite |
| --- | --- | --- |
| [SlashFX — jasontomlee](https://jasontomlee.itch.io/slashfx) | Deux GIF officiels téléchargés : 43 et 38 frames ; planches de huit frames ouvertes. Grandes masses opaques, bord tranchant et fragmentation terminale ; variantes de coupe simple et combo. | Direction visuelle privilégiée pour la matière et l'évolution réelle de la forme. La couleur bleue/blanche et le pixel art des exemples ne sont pas la DA demandée. Formats PNG/GIF annoncés ; pack complet payant, exemples gratuits. Page annonçant attribution et restrictions de redistribution : aucune intégration de fichiers bruts décidée. |
| [Weapon Slash — Cethiel](https://opengameart.org/content/weapon-slash-effect) | Aperçu des cinq familles ouvert, archive Everything téléchargée et extraite. Séquence Classic/1 : six PNG de 150 px de haut, largeurs 124–126 px, 63 144 octets cumulés. | Source CC0 vérifiée sur la page. Atlas nécessaire avec cellules/pivot communs pour éviter le tremblement. Les PNG contiennent beaucoup de semi-transparence : au seuil alpha 240, seulement 203–322 pixels par frame sur les cinq premières ; zéro sur la dernière. Ne pas importer tel quel en prétendant résoudre l'opacité. |
| [Slash rouge — MetaShinryu](https://opengameart.org/content/slash-effect) | PNG 348×148 ouvert : croissant rouge au cœur très blanc et doux. | CC0, fichier modifiable proposé. Référence écartée pour notre besoin actuel : image statique et cœur blanc contraires au retour utilisateur ; son nom « rouge » ne suffit pas. |
| [Procedural Idyllic Slash — Alkaliii](https://godotshaders.com/shader/procedural-idyllic-slash-2d/) | Page/code lus, GIF officiel de 32 frames téléchargé et huit frames ouvertes : arc en volume, front lumineux, queue qui se désagrège. | Utile pour la forme et sa dissipation. Shader Godot coûteux selon son auteur, non transposable directement à notre DOM/CSS. Éventuellement produire un atlas hors ligne ; pas de moteur WebGL ni shader ajoutés. Licence MIT du code distincte des droits des médias. |
| [GDQuest — Juicing up your game attacks](https://www.gdquest.com/library/juicy_attack/) | Article relu : smear statique activé pendant l'avancée de l'arme, couches distinctes et animation autour d'un pivot. Médias déjà examinés dans la recherche précédente. | Confirme l'intérêt d'un pivot d'action et de couches séparées. Un smear statique peut suffire, mais nos essais successifs n'ont pas reçu le verdict visuel requis ; privilégier ici plusieurs formes dessinées. |
| [Slime Team Manager](https://github.com/Arias1101/Slime-Team-Manager/blob/e6a37d95b870e643d0aee33f4162e60b551a6f07/js/enemies.js#L3231) | Code et planche déjà conservés localement lors de la recherche précédente ; animation dix frames sur grille 5×2 documentée plus haut. | Preuve d'une animation indépendante du sprite et nettoyée à sa fin. Réutiliser notre flux, pas ses timers dispersés ou sa logique de gameplay. Le nouvel accès web au fichier GitHub a échoué ; aucune nouvelle vérification distante revendiquée. |

Aperçu CartoonCoffee ouvert mais écarté : il montre les boîtes commerciales
des packs, pas une séquence exploitable de slash. Aucun achat effectué. Les
premiers liens médias encodés renvoyaient 404 ; les liens directs décodés ont
permis de récupérer les deux GIF SlashFX. L'archive Classic renvoyait également
404 ; Everything fournit effectivement les fichiers Classic examinés.

Fichiers de recherche, non intégrés au jeu : `tmp/cdi118-research/`
(`jasontomlee-combos.gif`, `jasontomlee-slashes.gif`, leurs planches `*-frames.png`,
`cethiel-everything.zip` et dossier extrait, `cethiel-preview.png`,
`metashinryu-slash-red.png`, `idyllic-cosmic.gif`, `idyllic-cosmic-frames.png`).
Les planches sont des échantillons décodés, pas une preuve d'observation de
toutes les frames ni de lecture interactive des jeux.

#### Proposition concrète à valider visuellement

1. Préparer un slash rouge dessiné en 6–8 formes successives : naissance,
   matière pleine, déplacement du front, puis fragments terminaux. Cœur opaque,
   sans blanc ; transparence réservée aux bords et à la fin. Garder les 440/220 ms
   comme point de départ de présentation, sans prétendre que cette durée suffit
   à valider une nouvelle séquence.
2. Choisir un pivot de contact commun aux frames. Placer le bord de frappe près
   du contour tête/poitrail et la majeure partie de l'arc dans l'espace entre
   attaquant et cible. La mesure doit couvrir l'enveloppe visible de toute la
   séquence, pas seulement son centre. Préparer ces repères hors React, avec
   les positions source/cible et leurs variantes responsive ; calque d'effets
   indépendant devant les sprites.
3. Livrer une petite planche PNG/WebP avec cellules identiques, animée en CSS
   par `background-position` et `steps()` ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/easing-function/steps)).
   Adapter le style de taille/estoc avec des séquences dédiées, pas seulement
   un changement de couleur. Chargement local à la demande, mesure du poids
   compressé et de la mémoire décodée ; les 63 Ko de Cethiel sont une mesure
   de source, pas un engagement de budget pour l'asset final.
4. Réutiliser `DungeonCombatScene` et `useDungeonCombatEffectStream` : un départ
   par impact réellement reçu, mêmes délais et vitesse, coût/nom uniques,
   maximum 16 effets, nettoyage/replay/hors vue et mode sans animation.
   Aucune dépendance nouvelle ni changement du moteur de combat.
5. Montrer une seule proposition artistique dans le pilote avant de décliner
   les familles. Contrôler opacité réellement peinte, placement de l'enveloppe,
   double impact/létal/critique et budget avant clôture. Le dépassement JS connu
   reste bloquant dans CDI-118 ; il n'est pas résolu par cette recherche.

Cette étape produit une recherche et une proposition d'intégration. Aucun
nouvel effet intégré, aucune validation visuelle, aucun test applicatif relancé,
aucun commit/push/déploiement.

### Recherche élargie — dix pistes supplémentaires à la demande utilisateur

Recherche du 1er octobre 2026 : six sources supplémentaires ont des rendus
effectivement ouverts ; quatre autres ont seulement leur fiche vérifiée.
Les variantes de couleur ne sont pas comptées comme des références distinctes.

| Source | Observation et intérêt pour CDIdle | Limite / intégration possible |
| --- | --- | --- |
| [SpikerMan — Sword Slashes](https://spikerman.itch.io/sword-slashes) | Deux GIF publics de 550×400, 12 frames chacun, décomposés en huit images : arc lisse épais, pointe nette, traîne striée qui se raccourcit. L'un bleu, l'autre rouge, tous deux à cœur blanc. | Référence de silhouette, pas de palette. La page annonce six frames de coupe et vingt pour les multiples ; les GIF examinés sont des aperçus avec pause, pas les séquences source. Le fichier local nommé `spikerman-multi.gif` montre en réalité une coupe rouge simple : son nom ne prouve pas un combo. PNG modifiables, usage personnel/commercial annoncé. |
| [Met.Pxl — Slash VFX](https://metpxl.itch.io/pixel-art-slash-vfx-8-color-animation-pack-for-2d-games) | Les huit frames du GIF public ont été ouvertes : amorce compacte, croissant qui se développe, masse rouge puis fragmentation. Lecture utile de la transformation de forme. | Pixels et reflets clairs à adapter à notre direction ; aucune mesure d'alpha du fichier source payant. Page : cellules 64×64, huit frames, PNG/Aseprite. |
| [tbbk — Pixel art sword slash](https://opengameart.org/content/pixel-art-sword-slash-effect) | Planche PNG ouverte : neuf poses en grille 3×3, courbe pleine puis évidée et filaments finaux. Exemple très sobre d'une disparition dessinée. | CC0, cellule 64×47 ; utile comme étude de silhouette. Palette blanche non retenue. Fichier de 2 349 octets téléchargé, pas intégré. |
| [CartoonCoffee — Sword Slash](https://cartooncoffee.itch.io/sword-spritesheets) | Deux planches du CDN Unity ouvertes : rubans larges, arcs dentelés, griffes, tourbillons et impacts distincts. Référence pour différencier les familles plutôt que recolorer une seule forme. | Planches statiques de la version Unity : elles ne prouvent ni le timing ni l'équivalence exacte du rendu du pack spritesheets. Cœurs très blancs et impacts en étoile non retenus. Les bannières itch initialement obtenues n'étaient pas des aperçus exploitables. |
| [Dreams Circle — EVFX Slash](https://dreams-circle.itch.io/evfx-slash) | Planche officielle 09–12 ouverte : Eruption Claw, Flurry Claw, Quick Blade, Double Blade. Superposition de trajectoires, traînes et petits fragments, avec directions de frappe distinctes. | Étude de composition uniquement : excès de lumière et étoiles à éviter. Effekseer ; l'auteur autorise explicitement un export en spritesheets sous ses conditions et attribution. Animation non visionnée. |
| [unTied Games — Fantasy FX 1](https://untiedgames.itch.io/super-pixel-fantasy-fx-pack-1) | GIF de 21 frames, six échantillons ouverts : bouffées, anneaux, débris et formes qui se dissipent. Élargit la recherche aux autres familles d'effets demandées par l'utilisateur. | Pas un pack de slash. Utile pour la dissipation et les futurs sorts ; exemples encore très lumineux. PNG/atlas annoncés ; certaines incantations séparées avant/arrière selon l'auteur. |
| [kiddolink — Slash Vol. 2](https://kiddolink.itch.io/vfx-slash-vol-2-pixel-art-effects) | Fiche : 18 animations, grille 96×96, GIF/PNG/Aseprite et variantes élémentaires. | Piste seulement : le média accessible était un logo VFX ; aucun rendu de slash de ce pack validé dans cette recherche. |
| [BDragon1727 — Pixel Shader Slash](https://bdragon1727.itch.io/250-pixel-shader-slash) | Fiche : bibliothèque de 250 effets sur cellules 48×48, huit couleurs. | Piste de diversité de formes seulement, aperçus non obtenus. La version gratuite est limitée au non-commercial sans contribution. |
| [D3velopp — Slash Effects](https://d3velopp.itch.io/slash-effects-pixel-2d-pack) | Fiche : coupes montantes/descendantes par élément, cercle démoniaque, PNG 128×128 et GIF. | Piste seulement : bannière obtenue, pas de séquence examinée. Texte de présentation contradictoire sur le nombre/type d'effets ; ne pas le reprendre comme preuve de contenu. |
| [ImpactForce FX — Slash](https://impactforce-fx.itch.io/impactforge-fx-slash-effect-pack) | Fiche : quatre familles normal/feu/ombre/glace, cellules 64×64, PNG/GIF/Aseprite. | Piste seulement, aucun aperçu exploitable obtenu. Usage commercial annoncé, redistribution autonome interdite. |

Les téléchargements HTML directs ont échoué dans le sandbox puis reçu HTTP 403
hors sandbox. Les fiches restent lisibles par l'outil web ; plusieurs médias
publics ont été récupérés directement depuis les CDN. Aucun achat, contournement
d'accès payant ou import dans les assets applicatifs. Preuves conservées dans
`tmp/cdi118-research/` : `spikerman-*-frames.png`, `metpxl-frames.png`, `tbbk.png`,
`cartooncoffee-grid-a.jpg`, `cartooncoffee-grid-b.jpg`,
`dreamscircle-preview.png`, `untied-frames.png` et leurs médias source.

**Synthèse artistique proposée, non validée :** conserver SlashFX pour la masse
dessinée, ajouter SpikerMan pour une courbe lisse et une traîne effilée, Met.Pxl
et tbbk pour l'évolution de la silhouette. Rouge plein pendant le temps de
lecture, puis retrait/fragmentation ; éviter cœur blanc, étoile centrale et
fondu uniforme. Les références isolées ne prouvent pas le placement devant une
cible : le contrôle de l'enveloppe visible entre attaquant et contour torse/tête
reste indispensable au prochain prototype. Les planches statiques ne prouvent
pas non plus une durée satisfaisante en Normal.

Le code applicatif reste inchangé pendant cette recherche. CDI-118 reste Doing,
avec rejet visuel et dépassement du budget JS toujours ouverts. Pas de nouveaux
tests applicatifs, commit, push ou déploiement.

### Examen complémentaire des rendus — accès et preuves

- L'outil de recherche web fonctionne ; aucun navigateur pilotable n'est connecté
  (`iab` indisponible, inventaire vide). Les accès directs aux quatre fiches
  kiddolink/BDragon/D3velopp/ImpactForce renvoient HTTP 403 avec une page de
  vérification Cloudflare. Aucun challenge résolu ni rendu de ces quatre packs
  revendiqué. La seconde fiche BDragon sur GameDev Market est également bloquée.
- [Ivan Boyko — Stylized Slashes and Ultimate VFX](https://dribbble.com/shots/23113392-STYLIZED-SLASHES-AND-ULTIMATE-VFX) :
  GIF public récupéré, 1500×844, 13 frames, 520 ms selon les métadonnées. Les treize
  frames distinctes figurent dans la planche ouverte `ivan-boyko-context-frames.png`.
  Rubans pleins asymétriques, stries et déchirures terminales ; intérêt pour la
  matière. En revanche, effets très lumineux, éclairs anguleux et enveloppement
  du défenseur : mauvais modèle de placement pour le retour utilisateur. Il
  s'agit d'un extrait GIF, pas d'une preuve de visionnage de la présentation
  complète ni d'une licence permettant d'intégrer les assets.
- [SlashFX — aperçu directionnel 2A](https://jasontomlee.itch.io/slashfx) : nouveau
  GIF public 768×768, 40 frames, 4 secondes incluant les pauses et variantes.
  Seize échantillons ouverts, puis détail des frames 6–9. Croissant plein compact
  du côté de l'action, silhouette encore lisible ; les différentes vues montrent
  pourquoi le pivot et l'orientation comptent. Pas de cible dans cet aperçu :
  aucune preuve de placement torse/tête d'un défenseur. Teinte blanche non retenue.
- Médias et planches sous `tmp/cdi118-research/` : `ivan-boyko-context.gif`,
  `ivan-boyko-context-frames.png`, `jasontomlee-directional.gif`,
  `jasontomlee-directional-frames.png`, `jasontomlee-directional-detail.png`.
  Une erreur d'overload lors de la première extraction de détail a été corrigée,
  puis la planche finale a été ouverte. Aucun changement applicatif.

Orientation maintenue : matière rouge pleine, évolution dessinée de la forme,
et arc majoritairement dans l'espace avant la cible. Le placement demandé et
la lisibilité à vitesse Normal devront être jugés dans le pilote CDIdle.

### Quatre packs désormais examinés grâce aux fichiers utilisateur

L'utilisateur a enregistré les médias et décompressé les deux archives dans
`tmp/cdi118-research/`. L'accès Cloudflare ne bloque plus cet examen local.
Les pages sources sont confirmées par les métadonnées de provenance des
téléchargements ; aucune URL de téléchargement signée n'est conservée ici.
TFT-Thex est écarté de cette recherche à la demande utilisateur ; fichiers
historiques conservés, sans suppression.

**Preuve d'examen :** 25 GIF décomposés, une planche de sept ou huit échantillons
par fichier ouverte, plus détail BDragon rouge en pleine définition. Ce sont
des lectures de frames et de leurs délais encodés, pas un visionnage interactif
de toutes les animations. Outil local d'inspection :
`tmp/cdi118-research/inspect-user-gifs.ps1` ; sorties et métadonnées dans
`tmp/cdi118-research/review-user/`. Ce script prépare uniquement des planches
de recherche avec System.Drawing ; aucun asset source modifié.

| Pack | Fichiers examinés | Analyse artistique et décision proposée |
| --- | --- | --- |
| kiddolink Slash Vol. 2 | `YkWzsT`, `Rjp3Cw`, `JIw4Y9`, `fxoyZu`, `KhnRUy` ; cinq GIF, 7–13 frames, 350–650 ms | Courbes franches, fronts pleins, extrémités effilées et disparition dessinée. `JIw4Y9` offre une coupe verticale utile ; `YkWzsT`/`fxoyZu` montrent les balayages horizontaux. Meilleure référence de mouvement parmi les quatre, mais blanc/jaune à remplacer, pixels à adapter à la DA. Chaque frame dure 50 ms : durée totale du GIF ne signifie pas maintien prolongé de la forme pleine. |
| BDragon 250 Pixel Shader Slash | `blNJ7K`, `P9NHtS`, `7pdsRH` ; trois GIF, 20/20/30 frames, 1/1/1,5 s ; détail rouge de `P9NHtS` frame 10 | Variété importante de profils verticaux, elliptiques et anguleux. Beaucoup d'anneaux et de traits fins/granuleux : risque de retrouver un effet trop léger ou enveloppant. Retenir la bibliothèque d'orientations, pas la référence principale de matière. Les GIF mélangent plusieurs palettes et effets ; leur durée n'est pas celle d'une frappe isolée. |
| D3velopp Slash Effects | Les treize GIF du dossier `GIF`, y compris toutes les variantes up/down et Demon ; 33–75 frames, 0,99–2,25 s | Masse très visible, mais cœurs blancs, bords chargés et débris abondants. Les matières feu/eau/poison sont distinctes ; à réserver comme étude des attaques élémentaires, pas pour la double frappe physique rouge actuelle. Demon est un cercle de feu, incompatible avec le placement recherché. |
| ImpactForce Slash | Les quatre GIF de `GIF_Preview`, normal/dark/fire/ice ; neuf frames, 850 ms chacun ; PNG dans `Spritesheets` | Croissant vertical asymétrique, croissance puis fragmentation lisibles, forme ouverte laissant une zone libre. Meilleure base de silhouette à proposer pour le slash actuel. Les quatre variantes reprennent largement la même géométrie ; ne pas les présenter comme quatre mouvements distincts. Palette rouge à retravailler, taille/placement à adapter et style pixel à valider. |

**Mesures ciblées sur les PNG source**, pixels peints seulement (alpha > 0),
et non sur le fond composé des GIF :

- ImpactForce `slash.png`, frame 4 : 398 pixels peints, tous alpha 255 ;
  61,8 % proches du blanc (R/G/B >= 235). Variante feu frame 4 : 412 pixels,
  tous alpha 255, seulement 5,8 % proches du blanc, mais rendu jaune/orange.
- D3velopp feu montant frame 12 : 3 508 pixels peints, 75,4 % alpha >= 240,
  alpha moyen 245,2 ; 30,8 % proches du blanc. Arcane montant frame 9 :
  2 527 pixels, 85,1 % alpha >= 240, alpha moyen 231,8. Ces échantillons
  démontrent une matière dense ; ils ne remplacent pas la mesure de toute
  une séquence ni un contrôle visuel dans CDIdle.

**Conséquences d'intégration si un prototype est décidé :**

1. Priorité proposée : silhouette verticale ImpactForce, évolution de forme
   kiddolink, palette rouge sans cœur blanc. Garder la matière pleine pendant
   une phase lisible, puis fragmenter/amincir ; ne pas simplement étirer le
   fondu existant. Les timings source sont des références, pas des durées
   automatiquement acceptées pour notre Normal/×2.
2. Les PNG ImpactForce sont déjà en bande 576×64, soit neuf cellules 64×64.
   Les atlas D3velopp exigent des métadonnées réelles : malgré le suffixe
   commun `9x5_128px`, arcane mesure 896×640 (7×5), Demon 1920×640 (15×5),
   holy/poison/water 896×768 (7×6), thunder 768×768 (6×6), feu 1152×640 (9×5).
   Utiliser dimensions et nombre réel de frames, jamais le nom seul ; éviter
   les cellules de remplissage. Écart à prendre en charge avant tout import.
3. Ces médias n'offrent pas de preuve du bon placement sur nos cibles :
   contrôler le bord de contact et l'enveloppe visible devant torse/tête,
   dans le pilote et aux tailles responsive. Conserver les mouvements validés.

Analyse terminée pour les fichiers fournis ; intégration et verdict visuel
CDIdle non réalisés. Aucun changement applicatif, commit/push ou déploiement.
Le dépassement du budget JS reste ouvert.

### Sélection utilisateur et découpe frame par frame — 2 octobre 2026

Choix validés : effet blanc de `YkWzsT.gif` pour l'horizontale, effet blanc de
`JIw4Y9.gif` pour la verticale, et arc blanc/cyan inférieur gauche de
`KhnRUy.gif` pour la diagonale avec miroir gauche/droite. La sélection précise
de KhnRUy a été confirmée par l'utilisateur pendant l'extraction. ImpactForce
est rejeté, TFT-Thex écarté. Le rouge reste souhaité mais explicitement différé.

Demande de ce sous-lot : analyser et découper les GIF fournis, sans modifier le
jeu. Extraction déterministe des pixels et frames existants, sans génération
d'images ni redessin. Résultats sous
`tmp/cdi118-research/kiddolink-isolation-v1/` :

- `preview.html` : lecteur local autonome, images embarquées, pause, avance/recul
  frame par frame, ralenti ×2/×4, fonds clair/sombre, miroir et ordre original
  ou ordre depuis l'amorce. Contrôle de syntaxe JS réussi ; pas de vérification
  interactive navigateur revendiquée.
- Pour chaque GIF : `source-frames/` (frames complètes), `isolated-roi/`,
  `frames/` (PNG transparents avec cadre constant), `atlas-source-order.png`
  (quatre colonnes), `all-isolated-frames.png` (planche ouverte pour inspection).
  KhnRUy possède en plus ses treize PNG dans `frames-mirror-x/`.
- `manifest.json` : délais, phase observée de chaque frame, bornes, origine du
  cadre dans la source, SHA-256 et proposition d'ordre de frappe.
  `validation.json`, `README.txt`, `comparison-dark-light.png` complètent la revue.

| Séquence | Frames source / visibles | Cadre fixe PNG | Délais conservés | Départ proposé de la boucle |
| --- | --- | --- | --- | --- |
| YkWzsT | 7 / 7 | 788×348 | 50 ms/frame, 350 ms total | 5, 6, 0, 1, 2, 3, 4 |
| JIw4Y9 | 13 / 6 | 698×888 | 50 ms/frame, 650 ms total | 12, 0…11 |
| KhnRUy | 13 / 7 | 828×698 | 50 ms/frame, 650 ms total | 11, 12, 0…10 |

Les GIF commencent au milieu de la frappe. L'ordre proposé est une rotation
de la boucle ; aucune frame inventée ou délai changé. JIw4Y9 contient sept
frames vides (5–11), KhnRUy six (5–10), conservées dans les exports.
Les durées source ne valent pas encore validation de lisibilité dans CDIdle.

**Transparence et limites vérifiées :** fond brun RGB(34,28,26) intégré aux GIF,
donc alpha original perdu. Fond retiré, nuances intérieures conservées et alpha
des bords proches du fond estimé. Un premier détourage conservait un liseré
brun sur fond clair ; corrigé et recontrôlé sur une planche clair/sombre.
Sur les pixels conservés, l'écart maximal de recomposition avec le fond source
est de 16/18/19 niveaux par canal (YkWzsT/JIw4Y9/KhnRUy), localisé aux contours
corrigés. Cette mesure ne prouve ni l'alpha natif ni les pixels exclus/masqués.

KhnRUy nécessite une sélection spatiale par frame : les fragments de l'effet
voisin capturés par le premier recadrage ont été retirés. La frame 12 contient
une petite occlusion réelle : l'effet jaune recouvre une partie de la traîne
bleue. Seuls les pixels visibles sont conservés ; aucune reconstruction de la
partie cachée. La limite a été signalée à l'utilisateur. Le GIF reste un aperçu
agrandi, pas l'asset natif transparent. Avant intégration finale, juger ce défaut
à la taille du pilote ; si gênant, obtenir la frame source indépendante.

**Contrôles achevés :** SHA-256 des trois GIF inchangés ; 33 PNG avec dimensions
constantes et marges transparentes ; treize miroirs vérifiés pixel par pixel ;
toutes les frames isolées inspectées sur les planches, plus plein contraste sur
fond clair/sombre. Les erreurs intermédiaires de script (expression PowerShell,
chaîne JS) et un nettoyage trop large de la frame 12 ont été corrigés avant
ces résultats. Scripts reproductibles dans le dossier parent :
`decode-selected-slashes.ps1`, `SlashPixels.cs`, `extract-selected-slashes.ps1`,
`review-isolated-slashes.ps1`, `build-slash-preview.mjs`,
`verify-slash-extraction.ps1`.

Extraction fournie pour validation utilisateur ; aucun asset intégré au jeu,
aucune recoloration rouge, aucun commit/push/déploiement. L'écart de budget JS
du pilote reste ouvert et indépendant de ces fichiers de recherche.

### Découpes validées — proposition de couleur rouge

Après examen des frames vides et explication de leur présence dans les GIF
d'origine, l'utilisateur valide cette partie. Les trois découpes sont donc
acceptées ; cette validation ne porte pas encore sur la couleur ni le placement
dans CDIdle.

Nouvel aperçu autonome :
`tmp/cdi118-research/kiddolink-isolation-v1/preview-red.html`, produit par
`tmp/cdi118-research/build-red-slash-preview.mjs`. Il réutilise les PNG validés
sans modification : filtre SVG sur la luminance, transfert gamma vers un rouge
vif (blanc pur vers RGB 247/29/46) avec nuances plus sombres, alpha identité.
Comparaison blanc/cyan d'origine disponible, ainsi que fonds clair/sombre,
avance frame par frame et lecture d'une frappe unique. KhnRUy conserve son
miroir X et son occlusion source connue.

Seules les frames visibles sont jouées dans cette nouvelle présentation :
YkWzsT 5,6,0,1,2,3,4 ; JIw4Y9 12,0,1,2,3,4 ; KhnRUy 11,12,0,1,2,3,4.
Le lecteur blanc et les exports complets restent inchangés. Délais source
toujours 50 ms/frame, soit 350/300/350 ms hors pauses ; le ralenti ×2 affiché
par défaut facilite la revue de couleur, sans définir la vitesse du jeu.

Validation technique : syntaxe JS contrôlée, nombres et ordre des frames
visibles vérifiés lors de la génération, empreintes des PNG consommés
consignées dans `red-preview-validation.json`. Aucun contrôle navigateur ou
verdict visuel rouge revendiqué. Couleur à valider par l'utilisateur avant
essai intégré. Aucun changement applicatif, commit/push ou déploiement.

### Rouge validé — intégration au pilote (2 octobre 2026)

L'utilisateur valide explicitement la preview rouge. Les trois séquences sont
intégrées dans `DungeonCombatScene.module.css`, via les atlas SVG autonomes de
`public/assets/dungeon/contact-slashes/`. Même filtre rouge que la preview,
alpha conservé, aucune pause source ni fondu global. Taille légère horizontale,
lourde verticale, retour de Double entaille diagonal avec miroir X.
L'estoc conserve une géométrie dédiée. Mouvements et horloges métier inchangés.

Le bord de l'effet touche l'ancrage torse/tête ; son enveloppe entière se place
vers l'attaquant. Cadence : 100 ms/frame en Normal, 50 ms en ×2. Détails,
reconstruction et limites source dans
`docs/development/cdi118-contact-slashes.md`.

Preuves : 81 tests Vitest ciblés réussis ; 21 cas Playwright couverts (18 réussis
au premier passage, 3 réussis après correction d'assertions visant l'ancien
effet et une frame résiduelle). Décodage des 20 frames actives rouges, absence
de blanc et cellules terminales vides vérifiés dans Chromium. Les contrôles
incluent deux vitesses, paiement/nom uniques, coup létal, fin de lecture,
réduction des animations et placement responsive. Typecheck et build réussis.
Lint : zéro erreur, un avertissement prefer-const existant dans encounterPlayback.

Écart ouvert avant publication : budget JS 262678 B gzip, plafond 262144 B,
soit +534 B. Dépassement déjà présent avant l'intégration graphique ; les atlas
ne sont pas embarqués dans le JS. À corriger et recontrôler avant publication,
sans relever arbitrairement le plafond. Aucun commit/push/déploiement.
Validation visuelle du placement, de la taille et des traînes en combat encore
attendue : la validation rouge ne clôture pas CDI-118.

### Dague diagonale et croix séquentielle

Le rendu intégré est jugé « bien mieux » par l'utilisateur, qui demande une
diagonale rectiligne pour la dague et une croix en deux temps pour sa compétence.
Implémenté : première diagonale, seconde opposée, maintien du X puis disparition
commune. Surin rapide porte le marqueur de présentation `cross` ; il reste un
seul impact métier. Double entaille conserve ses deux atlas et dégâts existants.

Validation : typecheck, build et 66 tests ciblés réussis ; cinq contrôles
Chromium couvrent les deux vitesses et le placement à 640/1024/1440 px.
Un conflit de spécificité CSS en mouvements réduits a été détecté et corrigé,
puis les deux tests concernés ont été rejoués avec succès. Lint sans erreur,
avertissement prefer-const préexistant inchangé. Budget JS encore ouvert :
262692 B / 262144 B (+548 B). Revue visuelle de la croix attendue ; aucun
commit/push/déploiement.

### Répartition des compétences et réactions de cible clarifiées

L'utilisateur précise que Double entaille conserve ses atlas mais doit former
une croix plus anguleuse. Surin rapide reste un coup unique. Après une première
interprétation en balayage, il demande explicitement de reprendre l'animation
rectiligne de la dague, simplement renforcée : trait horizontal de 7,4 rem au
lieu de 5,8 et épaisseur augmentée de 30 %, pointes effilées conservées.
Ancienne croix de Surin supprimée, ainsi que son marqueur et ses keyframes.
Double entaille : rotations -40°/+60° sur ses atlas existants, centre commun
devant la cible, mêmes délais de dégâts et mouvements.

Réception des coups : tremblement amorti et flash chaud avec liseré rouge sur
le sprite touché uniquement, héros et ennemis. Le modèle fournit aussi la
réaction lorsque l'attaquant n'a pas de profil de contact, notamment les rats.
Le nombre de réactions suit les impacts reçus ; esquive sans flash, pas de
tremblement des jauges/noms. Préférence de mouvements réduits respectée.

Preuves : 67 tests ciblés réussis ; 27 contrôles Chromium couverts (25 au premier
passage, les deux tests de réaction rejoués avec succès après prise en compte
de la sérialisation des filtres neutres par Chromium). Typecheck, lint et build
réussis. Budget JS encore ouvert : 262793 / 262144 B (+649 B), avant publication.
Validation visuelle des derniers réglages attendue. Aucun commit/push/déploiement.

### Essai vertical et flash critique distinct

Après essai de deux slashes classiques à ±40°, l'utilisateur demande la variante
verticale pour Double entaille. Les deux coups utilisent désormais JIw4Y9,
six frames chacun, mêmes angles opposés et centre commun devant la cible.
Délais d'impact inchangés. Surin rapide conserve son trait horizontal renforcé.

La proposition documentée de flash normal/critique est explicitement acceptée :
70 ms d'éclaircissement pour un coup normal, 120 ms de flash ambré plus intense
avec contour lumineux pour un critique. Chaque impact possède sa criticité
et son délai propres ; les flashes enveloppent le sprite sans dupliquer son
image. Le tremblement est conservé, séparé de la coloration. Aucun flash sur
esquive ni deuxième flash inventé après un premier coup létal. Les durées de
flash restent identiques en temps réel aux deux vitesses pour rester lisibles.

Preuves : 67 tests unitaires ciblés et 29 tests Chromium du pilote réussis,
TypeScript/lint/build réussis. Tests du premier coup normal puis du second
critique, absence de flash anticipé et extinction vérifiés en Normal/×2.
Budget JS ouvert avant publication : 262918 / 262144 B (+774 B). Validation
visuelle de la variante verticale et de l'intensité du critique attendue.
Aucun commit/push/déploiement.

### Séparation des actions indépendantes — 2 octobre 2026

L'utilisateur valide la forme des dagues après effilage et inversion du coup
simple ; il demande ensuite de distinguer les attaques successives des coups
d'une compétence. Le lecteur réserve désormais 1200 ms après une mêlée et
1800 ms après projectile/magie/soin en Normal, moitié en ×2. Les autres étapes
restent à 800/400 ms. Aucun changement des délais internes de Double entaille,
des dégâts, de la croix ou des mouvements. Deux tailles simples ont maintenant
500 ms sans slash entre leurs effets en Normal, contre 100 ms auparavant.
Le changement de vitesse respecte l'action courante et recalcule les échéances
suivantes selon leur durée propre. L'exploration attend toujours la fin du
lecteur, donc les pauses allongent aussi son attente locale.

Preuves : 85 tests ciblés réussis ; 34 cas Chromium couverts (31 réussis au
premier passage, les trois échecs corrigés puis quatre cas ciblés réussis).
Les corrections de tests concernent les anciennes attentes de nom de compétence,
le facteur Normal des effets à trajet et l'arrondi de demi-milliseconde du test
×2. Pause avant l'attaque indépendante vérifiée aux deux vitesses ; Double
entaille, mana, KO, replay, responsive et réduction des animations couverts.
Typecheck, lint et build réussis. Avertissement prefer-const corrigé dans le
fichier de lecteur modifié. Budget JS toujours ouvert : 262781 / 262144 B
(+637 B), à résoudre avant publication. Validation visuelle du nouveau rythme
attendue ; aucun commit/push/déploiement.

### Réduction de la persistance des nombres — 2 octobre 2026

Le « −6 » signalé sur le Rat pestiféré est le dégât du coup de dague précédent,
pas un DoT. À la demande de raccourcir les affichages trop longs, les résultats
brefs passent de 2600 à 800 ms en Normal, les critiques à 1000 ms ; durées
divisées par deux en ×2. Les annonces de compétences gardent 2600/1300 ms.
Aucun changement des gestes, délais d'impact ou intervalles entre attaques.

Preuves : typecheck réussi ; cinq tests Chromium ciblés réussis, notamment
disparition du vieux « −6 » avant Frappe lourde en Normal et ×2, changement de
vitesse et unicité des annonces/mana. Validation visuelle utilisateur attendue.
Le dépassement de budget JS précédemment constaté reste ouvert ; aucun nouveau
build ni publication pour ce réglage. Aucun commit/push/déploiement.

### Typographie et hiérarchie des informations — 2 octobre 2026

Après recherche visuelle documentée dans
`docs/development/cdi118-contact-slashes.md`, l'utilisateur autorise la
recommandation. Barlow Condensed ExtraBold locale avec licence OFL ; dégâts
ivoire détourés sans pastille, critiques ambre avec petit CRIT, coûts/gains
cyan ancrés à la jauge mana, soins verts compacts, annonce de compétence en
bandeau distinct. Les libellés accessibles conservent les totaux et indiquent
explicitement la criticité. Durées et gestes précédents conservés.

67 tests unitaires réussis. 43 cas Chromium couverts : 39 au premier passage,
quatre après mise à jour des sélecteurs de texte critique. Trois contrôles de
géométrie complétés puis rejoués avec succès après correction d'un chevauchement
des doubles résultats aux grandes largeurs. Police et placements vérifiés à
640/1024/1440 px. Typecheck/lint/build réussis. Budget JS toujours ouvert,
environ 1 Ko au-dessus du seuil de 262144 B, à corriger avant publication.
Validation visuelle attendue. Aucun commit/push/déploiement.

Retour suivant : Barlow jugée trop SF. Essai de Grenze graisse 800 intégré pour
les nombres, coûts et annonces, fichier local et licence OFL. Ancienne police
inutilisée retirée. Onze contrôles Chromium ciblés réussis : chargement réel,
ancrage mana, absence de chevauchement des doubles nombres et annonces aux
différentes largeurs/vitesses. Validation visuelle utilisateur attendue.

Coûts masqués par les sprites au premier plan : correction via une couche
de scène indépendante du contexte transformé de chaque acteur, ancrée aux
jauges. Après essai, l'utilisateur demande de placer le montant en dessous :
centrage sous le bloc de jauges, marge de 0,3 rem, même durée et même montant.
Recalage au redimensionnement sans redémarrer l'animation. Quinze tests composant
réussis pour le portail ; sept tests Chromium ciblés réussis avec le placement
final, dont superposition forcée, centrage, resize et paiement unique.
Validation visuelle attendue ; budget JS déjà ouvert avant ce correctif.
