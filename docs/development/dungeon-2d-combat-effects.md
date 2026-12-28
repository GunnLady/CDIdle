# Effets de combat 2D — CDI-113

> Révision du 15 septembre 2026 : CDI-113 fournit le contrat de chronologie et
> le pilote de contact Novice. Voir le [plan de production des actions](dungeon-2d-action-production-plan.md)
> pour les gestes et effets que les tickets de famille doivent encore livrer.

## But et limites

Ce catalogue présente les actions déjà présentes dans le transcript autoritaire.
Il ne décide ni cible, ni valeur, ni coût de mana, ni résultat. Les
buffs/debuffs persistants restent à CDI-114 ; intentions/protections à
CDI-126, Roi à CDI-127. Les gestes avancés appartiennent à CDI-118–125,
les réactions à CDI-128 et la couverture continue à CDI-135. La recette actuelle
vise le mode PC ; le cadrage mobile est différé conformément au plan produit.

## Concevoir un effet : règle et méthode

À lire avant tout ticket qui crée ou modifie un effet. Issu des retours de l'utilisateur sur
CDI-124 et CDI-125.

**Règle : la fonction donne le mouvement, l'origine la couleur et la matière, la puissance la
taille.**

- Partir de ce que fait l'action, jamais de son nom : ailes, lianes, épée et bande de lin ont
  été rejetées.
- Même fonction, même rendu : le soin de base est identique pour alliés et ennemis.
- Les compétences actuelles sont de bas niveau : rester modeste pour laisser de la place aux
  suivantes.
- Une idée claire par effet. Les détails littéraux (racines, fissures, braises) ont tous été
  retirés.
- Une compétence de groupe est un seul effet sur toute l'équipe, discret, derrière les
  personnages.
- Une lueur est fine, en mouvement, et laisse voir les ombres du sprite. Pas de halo épais ni
  de teinte opaque.
- Vocabulaire médiéval-fantasy en HD net : ni gros pixels, ni forme de HUD ou de viseur.
- Un effet vaut par lui-même : il ne dépend ni de la pose ni de l'arme dessinée sur le sprite.
- Ne jamais écraser ni déformer le personnage, ni faire tomber des morceaux d'armure ou des débris.

**Méthode**

1. Lister les actions de même fonction dans tout le jeu, leur puissance et les tickets voisins.
2. Regarder les références : d'abord les packs déjà présents dans `tmp/` (hors Git, voir
   [CDI-119](cdi119-contact-impacts.md) pour la licence du Gigapack), puis le web.
3. Montrer à l'utilisateur les références et une idée en une ligne par effet **avant** de
   dessiner.
4. Dessiner, puis vérifier ses propres captures si l'utilisateur les a autorisées.
5. Contrôler en combat complet et pas seulement effet par effet : c'est ainsi qu'est apparue la
   coupure des effets de CDI-125 à mi-course.
6. Laisser le verdict visuel à l'utilisateur.

**À réutiliser :** le rythme de `holy_smite` (rassembler, frapper, dissiper) pour les sorts
d'attaque ; l'aura de `SpellCast` pour tout nouveau soin ; la page `status-effects=solo`, avec
un bouton par effet ; le test navigateur qui vérifie que chaque effet va au bout.

## Revues : de vrais combats — CDI-159

Les combats des revues (`status-effects=contact`, `pugilist`, `shots`, `elements`, `devices`, `sacred`,
`support`, `creatures`, `intents`, `king`, `server`) sont joués par le résolveur autoritaire. Une revue choisit
l'étage, la graine et l'équipe dans `tests/browser/fixtures/reviewFights.ts` ; la trace n'est jamais retouchée.

- `tests/unit/reviewFights.test.ts` échoue si un combat ne montre plus l'effet annoncé (par exemple après un
  réglage d'équilibrage : choisir une autre graine ou une autre équipe) ou contredit les règles de tour
  (`turnRules.ts` : formation, intentions, ordre, une action par acteur et par round).
- Ne sont pas des revues : `contactFamiliesRecord` et `pugilistPilotRecord` (bancs de mesure des délais
  d'animation), `crewRecord` (un effet à la fois sur toute formation), `status-effects=solo` (un effet en boucle).

## Entrées structurées

`encounterSceneProjection.ts` conserve sur chaque pas `type`, `skillId` et
`damageType`, puis garde pour chaque impact son ordre (`hit`, `hitCount`), son
critique, sa cible et ses variations exactes de PV/PM. Le profil visuel est
choisi par `dungeonCombatActionProfile.ts` :

| Profil | Preuve structurée | Présentation |
|---|---|---|
| Mêlée | événement de frappe direct, ou identifiant stable de geste de contact (`heavy_blow`, `cleaving_strike`, `quick_shiv`, `double_cut`, `earthen_fist`, `zephyr_strike`, `rapid_combo`) | déplacement court existant, réaction et nombre |
| Projectile | identifiant stable de tir ou d'appareil (`precise_shot`, `piercing_arrow`, `flame_thrower`, `lightning_arc`), ou attaque de base d'un Archer ou d'un ennemi tireur nommé | recul léger, trajet source → cible, impact et nombre |
| Magie offensive | identifiant stable de sort de dégâts (`fire_bolt`, `ice_shard`, `water_lance`, `stone_spike`, `wind_blade`, `lightning_bolt`, `holy_smite`) | concentration, preuve de trajet source → cible, impact et nombre |
| Soin allié | `hero.skill.heal` | concentration, flux or/vert vers la cible, gain de PV rouge et coût de PM bleu |
| Soutien ennemi | `enemy.support` | aura rouge de l'auteur, flux vert sombre vers la cible et gain de PV |
| État (buff/debuff) | `hero.skill.buff` ou `hero.skill.debuff` dont la compétence a une catégorie d'effet | geste d'incantation, réaction sur place de toutes les cibles enregistrées, puis marqueur persistant |
| Neutre | données anciennes ou insuffisantes | résumé fidèle et impacts prouvés, sans trajectoire inventée |

Les noms traduits, messages, classes supposées et le seul `damageType` ne
participent pas au choix. Une compétence de dégâts inconnue reste neutre au lieu
d'inventer un geste ; les tickets de famille complètent ce manifeste.
Une action multicible reste répartie selon les événements reçus ; seul l'acteur
portant un impact réel réagit. Les impacts multiples d'un même événement gardent
l'ordre fourni par `hitResults`.

## Buffs et debuffs par catégorie — CDI-125

Le rendu dépend de la catégorie d'effet, calculée depuis les modificateurs dans
`src/domain/statusEffectCategory.ts`, et non de la compétence. Une nouvelle
compétence trouve donc son rendu sans table de correspondance. Rien ne voyage du
lanceur vers la cible ; seules les cibles de `effectApplications` réagissent.

| Catégorie | Règle | Rendu sur la cible |
|---|---|---|
| Puissance | dégâts, vitesse ou critique en hausse | anneaux « Feu » qui montent, fines braises |
| Protection | défense ou esquive en hausse | bouclier de mana en nid d'abeille : les éclats montent du sol, s'assemblent, une lumière le traverse |
| Provocation | `forcedTarget` | bandes chaudes dans la silhouette du lanceur, projection agrandie de lui-même derrière lui, braises |
| Affaiblissement | dégâts, vitesse ou critique en baisse | anneaux violets qui descendent, chevrons vers le bas |
| Vulnérabilité (sauf `crippling_shot`, voir CDI-121) | défense ou esquive en baisse | bouclier de mana en nid d'abeille autour du corps visible, qui se fissure puis s'effondre en éclats |

Puissance, Affaiblissement et Provocation partagent deux couches posées sur le sprite de la cible :
une lumière colorée qui parcourt sa silhouette (fusion `overlay`, ombres du sprite
conservées) et une projection translucide de la cible derrière elle. Le mouvement
de la projection porte le sens : elle s'élève (Puissance), s'affaisse et s'étale (Affaiblissement) ou
grandit (Provocation). Protection et Vulnérabilité ne
montrent que leur bouclier de mana commun, qui s'assemble ou s'effondre.

Un effet mixte prend la catégorie de son modificateur le plus fort. Les cibles
réagissent 150 ms après le début du pas, le marqueur apparaît à 700 ms et le pas
dure 2 400 ms en lecture : à 1 200 ms, les effets étaient coupés à la moitié. Le chant apaisant est un soin : ses réceptions sont
regroupées en une action (voir CDI-124). Sans animation, ou
avec `prefers-reduced-motion`, seul le marqueur reste.

Revue : `dungeon-harness.html?combat-scene=1&integrated=1&status-effects=support`.

## Soins et Châtiment sacré — CDI-124

Application de la [règle de conception](#concevoir-un-effet--règle-et-méthode).

Les soins (`src/domain/spellEffect.ts`, `SpellCast`, `TeamSong`) amènent la lumière dans le
corps. Un nouveau soin prend le rendu de base.

| Soin | Rendu |
|---|---|
| `minor_heal`, `enemy.support` (même rendu allié et ennemi) | aura dorée : la lumière part du contour, se resserre et entre dans le corps |
| `wild_regrowth` | lumière verte qui monte du niveau de PV avant le soin au niveau après, bord doux, pollen |
| `soothing_song` | une portée discrète part du chanteur et passe derrière toute l'équipe debout ; chaque allié soigné reçoit l'aura en turquoise |

**`holy_smite`** : la lumière se rassemble au-dessus de la cible, un trait fin frappe à
430 ms, le corps s'éclaire un instant, puis un anneau au sol s'ouvre et se brise. Ce
découpage (rassembler, frapper, dissiper) sert de base aux sorts d'attaque de CDI-122 et
CDI-123. Multiplicateur 1,25, le plus faible des sorts d'attaque : ne pas l'agrandir.

Références de rythme étudiées dans le Super Pixel Effects Gigapack (`spell_heal_001`,
`directional_music_burst_001`/`002`, `round_light_burst_001`). Aucun de ses pixels n'est
intégré pour ces effets : tout est dessiné en SVG.

`sacred_barrier`, `barkskin`, `benediction`, `holy_mark` et `thorn_grasp` gardent le
rendu de leur catégorie (CDI-125). Rien ne voyage.

Revue : `status-effects=sacred` (combat) et `status-effects=solo` (un effet en boucle).

## Feu, glace et foudre — CDI-122

`SpellBolt` dessine le trajet et l'impact dans la scène ; `SpellCast` éclaire le corps touché
dans la couleur de l'élément. Les trois sorts partagent le rythme rassembler, frapper, dissiper
et l'impact à 430 ms. Ils se distinguent par la forme et la vitesse, pas seulement la couleur.

| Sort | Trajet | Impact |
|---|---|---|
| `fire_bolt` | tête incandescente et filaments de feu déchirés, vitesse moyenne, flammèches | la boule éclabousse brièvement, puis quelques braises montent ; aucune flamme posée sur le corps |
| `ice_shard` | une fine aiguille de glace, rapide et droite, brume froide | petite bouffée de givre, cinq éclats minces qui s'écartent et retombent |
| `lightning_bolt` | boule crépitante, courtes décharges derrière elle | la boule éclate et projette quelques étincelles ; aucun arc ne reste sur le corps |

Le sort part du point le plus haut du sprite du côté de la cible (bâton ou main levée), ou à
hauteur de poitrine si rien n'y est levé. Rythme étudié dans le Gigapack, aucun pixel intégré.

Premier verdict utilisateur : feu et glace trop simples face aux personnages, foudre trop
présente. Retenir que le niveau de détail d'un effet doit suivre celui des sprites (dégradés,
plusieurs couches, bords irréguliers) et que les trois éléments doivent peser autant.

Deuxième verdict : flammes posées sur le corps étranges, trop d'éclats de glace, essayer la
foudre en boule. L'éclair reliant les deux acteurs est donc abandonné.
Troisième verdict : feu validé ; glace trop massive, arcs de foudre sur la cible étranges.
Rendus finaux validés. À retenir pour CDI-123 : un impact éclate et se dissipe vite, sans motif
posé sur le corps ; seule une lueur courte y reste.

Revue : `status-effects=elements` (trois mages, chaque sort létal ou non) et `status-effects=solo`.

## Eau, pierre, vent et appareils — CDI-123

Mêmes composants que CDI-122 : `spellBoltArt.tsx` contient les dessins, `SpellBolt` mesure les
acteurs et les place. Les trois sorts partent de la main ; le feu et la foudre
de l'Artificier se forment devant lui, jamais au bout de son arme.

| Compétence | Trajet | Impact |
|---|---|---|
| `water_lance` | un long jet fin et continu qui ondule à peine, puis finit de se déverser dans la cible | nappes d'eau déchirées, écume, gouttes |
| `stone_spike` | aucun : le sol se fissure sous la cible | une pointe de roche jaillit aux pieds, puis s'enfonce dans ses gravats |
| `wind_blade` | un anneau d'air creux tourne à plat, suivi de filets d'air ; ni pales ni centre plein, qui évoquent un shuriken | il traverse la cible et s'efface derrière elle, avec une entaille brève |
| `flame_thrower` | un seul jet qui retombe au sol devant les cibles | des flammes inégales montent aux pieds de chaque cible touchée ; corps et visages restent lisibles |
| `lightning_arc` | un éclair pointu et ramifié, redessiné trois fois très vite | une étincelle violette |
| `overcharged_core` | — | Puissance de CDI-125 avec des anneaux faits de courant ; quelques éclairs brefs sur les côtés, à l'écart des anneaux |
| `static_trap` | — | un cercle de runes bleues entoure la cible ; de courts éclairs montent du sol et les runes s'éteignent une par une (`StaticTrap`) |

- **Départ des tirs de l'Artificier :** une petite boule de feu ou de foudre, au même endroit devant le corps quelle que
  soit la pose. Refusés par l'utilisateur : départ du canon, tourelle, engin lancé, feu courant au sol, effet né sur la cible.
- **Noyau et piège :** la catégorie donne la forme et le mouvement, l'Artificier donne la matière (le courant). Le piège ne
  touche que la magie : le bouclier qui tombe en éclats se lisait comme une armure cassée, d'où les runes.
- **Taille :** la roche et les flammes suivent la hauteur de la cible, du rat au boss.
- **Lance-flammes :** le résolveur écrit un événement par cible ; ils forment une seule action,
  comme `cleaving_strike`.

Revue : `status-effects=devices` (attaques, puis piège et noyau avec `pack=states`) et `status-effects=solo`, dont les
listes « Adversaires » et « Héros » rejouent les attaques sur toutes les formations et tous les portraits.

## Tirs à l'arc et à l'arbalète — CDI-121

Un tir est de l'air sous tension, pas une flèche dessinée : un fil de lumière se tire, claque et
chasse l'air derrière lui, puis un trait droit entaille la cible. Il se forme à un endroit fixe
devant l'acteur, quels que soient sa pose et son arme. Mêmes composants que CDI-122 (`SHOTS` dans
`spellBoltArt.tsx`), impact à 430 ms.

| Tir | Couleur | Ce qui le distingue |
|---|---|---|
| Base : arcs et arbalètes, et ennemis tireurs listés par `contentKey` dans `weaponStrike.ts` | bleu-vert pâle, neutre | rapide et discret : c'est le plus fréquent |
| `precise_shot` | or | visée tenue, une ligne presque instantanée, une étoile au point touché |
| `piercing_arrow` | carmin | plus grand, ressort derrière la cible ; reste monocible |
| `crippling_shot` | violet | trait du tir de base, puis l'ombre de la cible tombe (`ShadowDrop`) |

- **Esquive :** le trait passe à côté et continue, sans entaille.
- **Ombre du tir handicapant :** le coup la fait sortir du corps ; elle reste un instant derrière, tombe à
  plat suivie de deux échos et de fins filets, s'étale au sol puis se retire avant 1 100 ms. La cible
  tressaille comme à un vrai coup, sans nombre de dégâts puisque la compétence n'en inflige pas.
- **Refusés par l'utilisateur :** flèche dessinée qui se plante et vibre, bouclier de mana (trop magique
  pour un tir), plaques ou morceaux d'armure qui tombent, lumière rouge, personnage écrasé.
- **Références :** aperçus publics de packs de pimen, ELV Games et Admurin (violet presque noir à liseré clair,
  flaque au sol). Aucun de leurs pixels n'est intégré.
- Le projectile générique de CDI-113 n'avait plus d'usage : il est supprimé.

Revue : `status-effects=shots` (combat complet, esquive, critique, coup létal) et `status-effects=solo`.

## Attaques de créatures — CDI-120

La partie du corps qui frappe donne le mouvement, la créature donne la matière et la taille. L'effet est
dessiné sur la cible (`CreatureStrike`), au même ancrage que les marques d'arme, avec le contact à 160 ms.
La liste est dans `CREATURE_ATTACKS` (`dungeonContactProfile.ts`), par `contentKey`.

| Attaque | Créatures | Effet | Geste de l'auteur |
|---|---|---|---|
| Morsure | rats, rat colossal, gardiens des conduits, cafards, molosse, anguille, rat de la Cour | quatre crocs claquent, quatre marques rouges | petit bond |
| Pince | crabe des vannes (deux rencontres) | deux doigts articulés du côté de l'attaquant se ferment, tiennent, puis une étincelle | poussée tenue |
| Bulle | slime des égouts (vert), slime des eaux mortes (bleu) | une bulle enveloppe la cible puis éclate en gouttes | s'écrase, s'étire, revient |
| Griffes | Mère des nuisibles, Dévoreur des oubliettes | trois entailles irrégulières, l'une juste après l'autre | recul puis balancement |
| Succion | lamproie, deux sangsues | trois anneaux de dents se ferment l'un après l'autre, marque ronde | élan, reste accroché |

- **Nouvelle créature :** réutiliser une de ces cinq attaques ; seules changent la taille et, pour un slime, la matière.
- Seul le corps du slime se déforme, jamais la cible. Une esquive ne dessine rien sur la cible.
- **Choix de l'utilisateur**, parmi trois versions par attaque. Non retenus : mâchoire complète, croissants latéraux,
  éclaboussure, large coup de patte, bouche charnue, petites ventouses.
- La forme monstrueuse du Roi utilise les griffes (CDI-127). Les ennemis armés sans profil gardent le déplacement simple.
- Aucun pixel des packs étudiés n'est intégré.

Revue : `status-effects=creatures`, avec un lien par groupe de créatures (`pack=`).

## Intentions et protections ennemies — CDI-126

Le résolveur annonce l'intention de chaque ennemi au début du round, avant les héros
(`enemy.intent`), et elle vaut pour tout le round. La scène suit cette annonce, sans pas de
lecture en plus et sans rien déduire. Règles dans `shared/domain/undercity-combat.ts`.

| Intention | Règle du domaine | Rendu |
| --- | --- | --- |
| Préparation (`surge`, rounds 1 et 2) | attaque ×0,65 ; l'ennemi frappe quand même | aucun : ses attaques normales. Ce n'est pas une charge, rien ne s'accumule |
| Assaut (`surge`, round 3, puis tous les trois rounds) | attaque ×1,15 pendant tout le round | trois contours rouges se referment sur l'ennemi avant le premier coup du round, un reste allumé, puis s'éteint à l'annonce suivante ; chaque attaque du round, frappe bonus comprise, est l'attaque habituelle ×1,25 avec deux contours qui s'ouvrent |
| Sous protection (`cover`) | défense ×1,15 tant que le protecteur vit, ou deux rounds pour un ennemi seul | bouclier de groupe en nid d'abeille, formé une fois puis réduit à un liseré |
| Exposé (`cover`) | défense ×0,85 à partir du round suivant | le bouclier se défait, cellule par cellule. Rien si l'ennemi n'a jamais été protégé |

- `EncounterSceneIntent` (projection) garde l'intention et la précédente ; `assault` et `groupShield`
  (modèle de scène) disent quoi jouer ; `EnemyIntent.tsx` dessine. L'intention est aussi dans le libellé
  accessible de l'ennemi. Aucun chiffre d'absorption n'est affiché.
- Une trace sans `enemy.intent` ne montre rien. Le Roi suit sa propre règle, ci-dessous.
- Les ennemis armés sans profil de contact ont le contour et l'élan, sans marque sur la cible, comme pour
  leurs attaques de base.

Revue : `status-effects=intents&pack=<id>`, sur de vrais combats du résolveur autoritaire
(`reviewFights.ts`). Une revue écrite à la main avait fait croire à une charge qui n'existe pas :
une revue de combat doit venir du résolveur (CDI-159).

## Le Roi des Rats — CDI-127

| Moment | Règle du domaine | Rendu |
| --- | --- | --- |
| Au moins un garde vivant | Roi : attaque ×0,75, défense ×1,15 | aucun dessin : les gardes sont devant lui. Entaille lourde du Roi, légère des gardes |
| Round qui suit la mort du dernier garde | Roi : attaque ×1,10, défense ×0,85 | l'ombre rouge sombre de la bête monte derrière lui, il s'y fond, elle devient la bête, un anneau s'ouvre ; puis griffes (taille 1,45) |

- L'annonce « Assaut monstrueux » est la seule intention qui ait son propre pas de lecture (1 800 ms), avant les héros :
  le changement se joue une fois, seul. Une reprise avant ou après garde la bonne forme sans le rejouer.
- `FormChange.tsx` dessine ; personne n'est étiré, rien ne tombe. La seconde image est chargée dès le début du combat.
- **Choix de l'utilisateur**, parmi trois versions. Non retenus : lumière qui grimpe, griffes de lumière, bouclier en nid
  d'abeille autour du Roi (il n'y a pas de magie ici), contour doré (différence invisible).

Revue : `status-effects=king`.

## Attaques de base — CDI-160 et CDI-162

Une attaque de base se dessine selon le **type d'arme**. Les 25 armes du catalogue sont rangées dans `WEAPON_STRIKES`
(`src/domain/weaponStrike.ts`).

| Type | Armes | Rendu |
|---|---|---|
| `slash` | épées, sabres, haches | une entaille nette rouge en travers du corps |
| `stab` | lance, dagues | une pointe rouge traverse, des anneaux s'ouvrent derrière |
| `smash` | masses, bô, gantelets, poings de combat | éclat rouge et onde ronde |
| `arcane` | bâton, baguette, grimoire | trois éclats violets partent l'un après l'autre |
| `sound` | instruments | trois notes roses éclatent l'une après l'autre |
| `shot` | arcs, arbalète | le tir de CDI-121, inchangé |
| `bullet` | fusil, canon | la balle de fer chauffe et attire des étincelles, puis la poudre la projette |

- **Source :** l'arme équipée, écrite par le résolveur dans `weaponType` sur `hero.hit` et `hero.hit.critical`. Sans ce
  champ (mains nues, anciens combats), l'effet suit l'arme dessinée ou la classe, comme avant. Les ennemis gardent leur
  liste par `contentKey` ; un coup contondant garde sa taille (0,7 pour un soigneur, 1,35 pour le bélier).
- **Rendu :** `weaponStrikeArt.tsx` dessine ; `WeaponStrike` place les coups au contact (160 ms), `SpellBolt` ceux qui
  traversent la salle (430 ms). Les tirs se forment devant l'acteur, jamais sur son arme.
- **Hauteur :** tout coup au contact vise le corps visible de la cible (`useStrikePoint`), même bas comme une vase. Quand une
  arme tendue laisse le milieu de l'image vide, il vise la partie du corps la plus proche.
- **Compétences :** elles gardent leur propre marque. Assaut (CDI-126) : même effet, 25 % plus grand.
- **Choix de l'utilisateur**, parmi trois versions par type. **Refusés :** balle en trait fin et départ de balle en fil
  tendu, trop proches de la flèche.
- **Contrôles :** `tests/unit/weaponStrike.test.ts` échoue si une arme n'a pas de type ;
  `tests/browser/dungeonWeaponStrikes.responsive.browser.spec.ts` mesure le point touché sur les 63 ennemis
  et toutes les poses de combat des héros.

Revue : `status-effects=weapons`, avec `pack=melee` ou `pack=ranged` ; ennemis armés : `status-effects=armed`.

## Réactions et KO — CDI-128

- Coup : recul et chiffre ; critique : éclat doré et « CRIT » ; esquive : pas en arrière et « ESQUIVE », sans dégât.
- KO : le personnage passe en gris et cesse de respirer. **Choix de l'utilisateur** : ni chute, ni pose au sol, ni
  animation de relèvement au repos.
- Chaque action remonte ses acteurs. Une image déjà chargée est donc lue sans attendre (`peekEncounterVisualAsset`) :
  sinon le personnage disparaît pendant une image.

## Fin de combat et gain de niveau — CDI-135 et CDI-161

- Le résultat reste affiché, en haut de la scène, de la victoire ou de la défaite jusqu'à la fin des récompenses.
- Un héros qui gagne un niveau passe devant le voile du résultat : éclat doré derrière lui, quelques étincelles et
  « Niveau N » au-dessus de sa tête. Les héros se suivent, 2 000 ms chacun ; gagner seulement de l'XP n'affiche rien.
- Le niveau vient du champ `levelAfter` de l'événement `hero.level_up`, jamais du message. Une ancienne trace sans ce
  champ n'affiche aucun niveau. Sans animation, seul le texte reste.
- Rendu : `src/components/dungeon/LevelUp.tsx` ; revue : `status-effects=full`.

## Provenance et poids

Les effets utilisent uniquement SVG et CSS (`SpellBolt`, `SpellCast`, `ShadowDrop`, `CreatureStrike`, `WeaponStrike`).
Ils ajoutent donc **0 octet d'image téléchargée**. Le fallback est le résumé
HTML accessible et la bulle chiffrée ; aucune image distante ni dépendance n'est
requise à l'exécution.

Les trajectoires prennent comme ancrages la boîte et le corps visible mesurés des acteurs. Les nombres restent
ancrés à la cible. Les commandes demeurent hors du calque d'effets, qui ignore
les événements de pointeur.

La chorégraphie prend
[Slime Team Manager](https://github.com/Arias1101/Slime-Team-Manager) comme
référence d'animation uniquement : geste propre à l'auteur, projectile ou effet
séparé, résolution au contact, réaction de la cible, puis retour à l'attente.
L'identité visuelle, les sprites et la composition restent ceux de CDIdle.
L'attente individuelle reste active sous la couche d'action ponctuelle. La
couche d'action revient à son transform neutre à 400 ms ; le dernier auteur ne
dépend donc pas d'une action suivante pour retrouver son attente et les acteurs
ne sont pas resynchronisés entre eux.

## Pilote de contact Novice

Le pilote économe réutilise les sprites Novice validés, leur alpha, leur boîte
visible et leur ancrage de production. Il n'ajoute aucun bitmap ni détourage :
la préparation recule légèrement le sprite, l'émission lance le mouvement, le
contact avance brièvement l'auteur, puis la récupération le ramène sur son pivot.

Repères communs du contact dans le pas logique inchangé :

| Phase | Repère | Responsabilité |
|---|---:|---|
| Préparation | 0 ms | auteur identifiable, début du recul |
| Émission | 72 ms | départ du geste |
| Contact | 160 ms | maximum d'allonge, impact, nombre et PV |
| Récupération | 248 ms | retrait vers le pivot |
| Attente | 400 ms | transform d'action neutre, attente individuelle visible |

Comparaison retenue avant validation visuelle : le mouvement simple coûte zéro
asset, conserve exactement taille alpha/ancrage/arme et couvre le contact de
base. Une pose ciblée coûterait au minimum une nouvelle image par identité
concernée, avec revue alpha, pivot, arme et visage. Aucune pose n'est donc créée
tant que la validation visuelle du pilote n'a pas démontré un gain de lecture
insuffisant avec le mouvement simple.

## Cadence, borne et nettoyage

- contact simple complet : 400 ms, selon les cinq repères ci-dessus ;
- action avancée existante : 720 ms, à spécialiser dans les tickets de famille ;
- trajet projectile/magie/soin/soutien et impact distant : 430 ms ;
- réaction, nombre et changement visible de PV démarrent au contact ; le coût
  de PM reste visible dès le lancement ;
- bulle : 1 000 ms ;
- impacts successifs sur une même cible : départs espacés de 600 ms ;
- les bulles ont une limite stricte de 16 éléments visibles ;
- le flux conserve brièvement les bulles entre les pas de lecture de 400 ms,
  déduplique les identifiants, conserve leur nœud de rendu et supprime chaque
  entrée après sa durée visuelle ;
- un nouveau pas du même combat remplace la piste d'action de l'acteur et peut
  chevaucher les bulles encore lisibles ; une entrée de replay, un résultat ou
  un changement d'identifiant de rencontre vide au contraire l'ancien flux ;
- les mises à jour retardées des jauges survivent au pas suivant ; une mise à
  jour autoritaire plus récente empêche une ancienne temporisation de régresser
  la valeur affichée ;
- masquer l'onglet vide le flux ; le démontage annule le minuteur courant ;
- `prefers-reduced-motion` et `animationsEnabled=false` suppriment animations et
  transitions tout en laissant les valeurs visibles.

La progression, les commandes réseau et la cadence du moteur ne dépendent
jamais de la fin d'une animation CSS.

## Budget et chargement

L'audit de production a détecté un dépassement initial de 2 129 octets par
rapport au plafond inchangé de 250 KiB. Le plafond n'a pas été relevé : la
projection légère de l'en-tête Donjon a été séparée du moteur de rencontre afin
que ce dernier reste dans le chunk lazy du Donjon, puis le build de production
a été confié à Terser. La mesure actualisée après intégration des gardes Novice
et du pilote de contact est de 254 618 octets gzip pour l'ensemble du
JavaScript, avec un plus gros chunk de 118 347 octets.

Terser est une dépendance de build uniquement. `npm audit --omit=dev` ne relève
aucune vulnérabilité de production ; les huit alertes de l'audit complet
concernent l'outillage de test préexistant et aucune ne passe par Terser.

## Preuves attendues

Les tests de projection vérifient ordre, critiques, cible létale, cibles
explicites et PM. Les tests du modèle de scène vérifient les six familles,
réactions et borne combinée. Les tests du composant vérifient accessibilité,
provenance, chevauchement et nettoyage. Le harness
`combat-scene=1&integrated=1&contact-pilot=1&novice-review=1` lit
automatiquement, à 400 ms, la mise en place, le contact de base, l'esquive, le
critique, le létal avec survivants et le résultat dans le vrai
`CurrentEncounterPanel`. Il expose seulement `Rejouer` ; aucun pas-à-pas n'est
nécessaire. Le harness avancé historique reste disponible pour les tickets de
famille, sans constituer leur validation finale.
