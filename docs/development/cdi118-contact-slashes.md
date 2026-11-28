# Slashes rouges du pilote CDI-118

La découpe des trois GIF, puis `preview-red.html`, ont été validées par
l'utilisateur. La version intégrée, dont les coûts sous les jauges, est validée
visuellement le 2 octobre 2026 (« on est tous bon je crois »).
Le blocage de budget JS mentionné dans l'historique ci-dessous est levé par
la décision explicite de porter le plafond à 10 Mo ; contrôle final réussi à 263671 B.
La revue et les mesures de chargement du 2 octobre sont conservées dans
[l'audit transversal](../architecture/2026-10-02-global-audit.md). Le cas létal
utilise désormais les deux jets bruts du résolveur ; seul le premier produit
un contact lorsque ses dégâts suffisent à tuer la cible.

Source : https://kiddolink.itch.io/vfx-slash-vol-2-pixel-art-effects
Les GIF publics sont des aperçus agrandis, pas les sprites natifs du pack.
Les extractions locales sont dans `tmp/cdi118-research/kiddolink-isolation-v1`.

| Atlas | GIF | Frames source dans l'ordre de lecture | Cellule | Usage |
| --- | --- | --- | --- | --- |
| horizontal.svg | YkWzsT.gif | 5,6,0,1,2,3,4 | 788 × 348 | Taille légère |
| vertical.svg | JIw4Y9.gif | 12,0,1,2,3,4 | 698 × 888 | Taille lourde et deux coupes de Double entaille à −40°/+40° |
| diagonal.svg | KhnRUy.gif | 11,12,0,1,2,3,4 | 828 × 698 | Extraction miroir X validée, conservée ; remplacée dans Double entaille par la verticale |

`scripts/assets/build-contact-slash-atlases.ps1` assemble les PNG validés sans
redimensionnement, ajoute une cellule terminale transparente, puis enveloppe
le PNG dans un SVG autonome. Son filtre conserve exactement le transfert rouge
de la preview : luminance sRGB 0.2126/0.7152/0.0722, gamma 1.6, amplitudes
0.65/0.10/0.14, offsets 0.32/0.015/0.04, alpha inchangé. Pas de fondu global.
Les sources extraites sont nécessaires pour reconstruire les atlas ; les SVG
versionnés sont autonomes et n'utilisent aucun service distant à l'exécution.

Les 20 frames actives jouent à 50 ms en vitesse ×2, 100 ms en Normal.
La cellule terminale n'ajoute aucun temps de pause : elle est atteinte lorsque
l'effet devient invisible. Aucun bouclage. Les contacts de Double entaille
restent à 110/190 ms en ×2 et 220/380 ms en Normal. Les traînes peuvent donc
coexister brièvement ; les résultats de dégâts ne changent pas.

Le bord côté cible de l'enveloppe rejoint l'ancrage torse/tête. Toute sa largeur
s'étend vers l'attaquant. Les ratios des cellules sont conservés ; les attaques
de l'autre camp sont retournées.

Après revue intégrée, la dague utilise un trait rectiligne à +45°, effilé aux
deux extrémités, toujours devant la cible. Le coup simple a été inversé à la
demande de l'utilisateur. Surin rapide utilise le même trait animé, horizontal,
élargi de 5,8 à 7,4 rem et épaissi de 30 %. Une seule frappe, 600 ms en Normal,
300 ms en ×2 ; aucun second trait et aucun dégât supplémentaire.

Double entaille utilise désormais le slash vertical pour ses deux coups,
tourné de -40° puis +40° pour croiser les trajectoires. Les cadres partagent
le centre d'une enveloppe de 8 rem devant la cible. Ses délais d'impact restent
inchangés. Chaque séquence utilise les six frames actives verticales, soit
600 ms en Normal et 300 ms en ×2. Les versions horizontale et diagonale restent
disponibles ; ce choix vertical est un essai demandé après la version classique.

Les sprites frappés, héros comme ennemis, reçoivent un flash par impact et un
tremblement amorti. Coup normal : éclaircissement discret de 70 ms. Critique :
flash ambré de 120 ms avec contour lumineux, davantage de luminosité et de
saturation. Durées en temps réel aux deux vitesses ; les délais suivent les
impacts. Chaque flash porte sa criticité propre : le second coup critique de
Double entaille ne colore pas le premier. Les filtres et décalages reviennent
à leur état neutre après l'effet.
Les esquives conservent leur esquive, sans flash ; animations désactivées et
préférence de mouvements réduits neutralisent ces réactions. Les noms et barres
de vie ne tremblent pas. Le rythme interne de Double entaille reste inchangé.

Les actions indépendantes de mêlée disposent maintenant de 1 200 ms en Normal
(600 ms en ×2), sans allonger leurs gestes ou leurs slashes. Pour deux tailles
simples consécutives, cela laisse 500 ms sans slash entre les effets en Normal,
au lieu de 100 ms. Double entaille conserve son intervalle interne de 160 ms ;
la respiration est placée après la compétence, avant l'action suivante.

Limites conservées : alpha estimé sur le fond des GIF ; petite occlusion par
l'effet jaune voisin dans KhnRUy, frame source 12. Aucun pixel caché inventé.
La validation visuelle intégrée doit notamment juger cette limite à la taille
réelle. Si elle gêne, remplacer par les frames natives indépendantes.

Contrôles : Playwright décode les trois SVG et vérifie toutes les cellules
actives, le rouge opaque présent, l'absence de blanc, la cellule terminale vide,
les sept pas du second coup, les délais aux deux vitesses et le masquage final.
Les contrôles de placement couvrent 640/1024/1440 px. Ces assertions ne
remplacent pas le verdict esthétique utilisateur.

## Recherche sur le flash et les critiques (2 octobre 2026)

Recherche documentaire, sans prétendre avoir inspecté ces jeux frame par frame :

- Yacht Club Games décrit le flash après un coup reçu dans Shovel Knight
  Showdown ; il indique aussi une période d'invulnérabilité. Ce clignotement
  prolongé a donc un sens métier différent de notre simple confirmation de coup.
  https://old.yachtclubgames.com/2019/10/essential-showdown-mechanics/
- Motion Twin décrit pour les critiques de Dead Cells un gel d'une frame, puis
  un bref ralenti, du sang et un son spécifique. L'interview ne documente pas
  une durée de flash sur sprite : ne pas lui attribuer nos valeurs proposées.
  https://80.lv/articles/interview-with-the-developers-of-dead-cells
- Le développeur de ce prototype associe recul et flash pour confirmer les
  dégâts ordinaires sur l'ennemi :
  https://www.radermatthew.com/top-down-shooter-prototype

Recommandation CDIdle désormais appliquée après accord utilisateur : petit flash de sprite à chaque
coup reçu avec tremblement léger ; flash plus marqué sur critique. Points de
départ proposés : 60–80 ms pour le flash normal, 100–120 ms pour un critique,
sans transformer le sprite entier en silhouette blanche. Ce sont nos réglages
à essayer, pas des mesures des jeux cités. Valeurs retenues pour l'essai :
70 ms normal et 120 ms critique. Les 29 tests du pilote passent, notamment
l'absence de flash avant impact, le retour neutre, les deux criticités d'une
même compétence et le mode mouvements réduits. Double entaille est ensuite
passée à la variante verticale à la demande de l'utilisateur, angles ±40°.

## Durée des nombres — essai du 2 octobre 2026

Le « −6 » encore visible sur le Rat pestiféré pendant Frappe lourde provenait
du coup de dague précédent, pas d'un dégât périodique. Les nombres et résultats
brefs durent désormais 800 ms en Normal (400 ms en ×2), les critiques 1000 ms
(500 ms en ×2). Les noms de compétences conservent 2600/1300 ms pour la lecture.
Les délais d'impact, les slashes, les flashes et les intervalles entre attaques
restent inchangés. La rétention du flux reste assez longue pour les annonces ;
les nombres terminés sont masqués par leur animation avant ce nettoyage.

Preuves : typecheck réussi et cinq tests Chromium ciblés réussis, dont
l'extinction du « −6 » avant Frappe lourde aux deux vitesses, le changement de
vitesse et l'unicité des annonces/mana de Double entaille. Réglage visuel à
essayer par l'utilisateur.

## Recherche typographie et informations de combat — 2 octobre 2026

Demande utilisateur : trouver des références avant de revoir la police, les
coûts, dégâts et autres informations. Aucun changement du jeu pour cette recherche.
Fichiers publics récupérés dans `tmp/cdi118-research/combat-text/` et examinés :

- Darkest Dungeon : capture `darkest.jpg`, « Crit! » au-dessus de 20, orange
  et contour noir épais. Référence pour distinguer le critique.
  https://images.cgames.de/images/gamestar/287/darkest-dungeon-early-access-screenshots_2613391.jpg
- Sea of Stars : capture `sea.webp`, valeurs 28/50 blanches, épaisses,
  pixélisées et détourées, sans pastille ; jauges HP/MP séparées en bas à gauche.
  https://gamingtrend.com/content/images/2025/02/20230813195828_1-jpg.webp
- Chained Echoes : GIF officiel `chained.gif`, 236 frames ; huit frames
  échantillonnées dans `chained-sheet.jpg`. Coûts jaunes dans les menus,
  annonce en bandeau, statut TP Regen près des personnages. Aucune mesure de
  durée des nombres à partir de cet échantillon.
  https://www.chainedechoes.com/wp-content/uploads/2022/03/animations2.gif
- Battle Chasers: Nightwar : capture `battle-chasers.jpg`, nombres blancs
  condensés et inclinés ; critique jaune plus grand, suffixes HP/CRIT. La pile
  de nombres masque une partie de la cible : ne pas reproduire cette densité.
  https://images.squarespace-cdn.com/content/v1/59a2574903596e3462d0bd19/1508200110137-3UMCHWQOPCE6I7ZDPHPK/Battle%2BChasers%2B8.jpg

Damage Numbers Pro a aussi été consulté ; sa capture locale `numbers.png` ne
montre que deux nombres rouges avec ombre et n'est pas retenue comme référence
artistique principale. https://ekincantas.com/damage-numbers-pro/

Proposition à valider : chiffres libres et détourés, critique plus gros avec
petit CRIT associé, coût cyan près de la jauge mana du lanceur, nom de compétence
dans une annonce distincte, soins verts et statuts courts avec icône. Polices
candidates à comparer : Barlow Condensed ExtraBold pour une piste dessinée et
Monogram pour une piste pixel. Ce ne sont pas les polices identifiées des jeux.
https://fonts.google.com/specimen/Barlow+Condensed
https://datagoblin.itch.io/monogram

Les captures fixes renseignent la forme, le contraste et la disposition, pas
le mouvement ni sa durée. Aucun fichier à demander à l'utilisateur à ce stade.

### Premier essai intégré après accord utilisateur

Barlow Condensed ExtraBold (800) est servie localement depuis
`public/assets/fonts/barlow-condensed/`, avec sa licence OFL et sans requête
Google Fonts à l'exécution. Source : dépôt google/fonts, dossier
`ofl/barlowcondensed`, fichiers `BarlowCondensed-ExtraBold.ttf` et `OFL.txt`.

Dégâts ivoire sans pastille, contour sombre ; critique ambre agrandi avec CRIT
attaché au-dessus. Les résultats de Double entaille sont séparés verticalement,
y compris en mode sans animation. Les coûts et gains de mana sont des nombres
cyan à droite de la jauge mana. Les soins affichent un nombre vert compact ;
les totaux détaillés restent dans le libellé accessible. Esquive et réanimation
ont un petit symbole directionnel. L'annonce de compétence utilise un bandeau
sombre dégradé, souligné d'or, en capitales Barlow. Les durées précédemment
réglées et les temps des frappes sont conservés.

Contrôles : 67 tests unitaires ciblés ; 43 cas Chromium couverts, dont quatre
rejoués après adaptation des sélecteurs à CRIT. Trois contrôles de géométrie
supplémentaires rejoués après correction du chevauchement des doubles nombres
à grande largeur. Police chargée, coûts près de la jauge et limites de scène
vérifiés à 640/1024/1440 px. Typecheck et lint réussis ; build réussi.
Le budget JS reste dépassé (environ 1 Ko) et doit être résolu avant publication.
Validation esthétique réservée à l'utilisateur ; aucun déploiement.

### Variante moins SF : Grenze

Après retour utilisateur sur le caractère trop SF de Barlow, la police active
est remplacée par Grenze, graisse 800. Source officielle :
https://www.omnibus-type.com/fonts/grenze/
Fichier variable `Grenze[wght].ttf` du dépôt google/fonts, conservé localement
sous `public/assets/fonts/grenze/Grenze.ttf` avec `OFL.txt`. L'ancien fichier
Barlow et sa licence sont retirés des assets actifs après vérification des usages.
Couleurs, placements et durées conservés. Onze contrôles Chromium de chargement
et de placement passent, de 640 à 1440 px, aux deux vitesses pour les annonces.
Verdict esthétique utilisateur attendu ; budget JS antérieur toujours ouvert.

Retour suivant : le nom de technique reçoit un cadre sombre simple, fond uni
`#141211` et bordure discrète `#393330`, à la place du dégradé et du soulignement
doré. Police Grenze, placement et durée conservés. Ajustement CSS uniquement ;
validation visuelle utilisateur.

Clarification immédiate : « une bordure pas un cadre ». Le fond et le rectangle
sont retirés ; le nom de technique porte uniquement un contour sombre de 2 px
autour des lettres, avec une ombre légère. Ce réglage remplace le cadre ci-dessus.

### Mana : visibilité et placement sous les jauges

L'utilisateur signale que les coûts passent derrière les sprites au premier
plan. Les changements de mana sortent du contexte transformé de l'acteur par
un portail React vers la scène, couche 50 (sprites 11–15, résultat 60).
Après essai à droite, l'utilisateur préfère en dessous : le montant est centré
sous le bloc de jauges de son propriétaire, avec 0,3 rem d'espace au repos.
Un ResizeObserver suit la scène et les jauges ; le redimensionnement recale
l'ancrage sans relancer l'animation. Aucune modification des valeurs ou durées.

Preuves : 15 tests composant réussis pour l'extraction de couche ; sept tests
Chromium ciblés réussis après le placement en dessous. Un acteur de premier
plan est volontairement superposé au coût pour vérifier l'ordre réel de rendu.
Centrage, limites de scène, redimensionnement 640–1440 px, paiement unique et
mode sans animation sont couverts. Validation visuelle utilisateur attendue.

### Budget révisé et recherche — 2 octobre 2026

L'utilisateur demande explicitement un plafond de 10 Mo. Le script
`scripts/check-bundle-budget.mjs` applique désormais 10 000 000 octets gzip
pour la somme de tous les fichiers JS construits, sans plafond distinct par
fichier. Le contrôle du marqueur de catalogue privé reste bloquant. Validation
sur le dernier build : total 263662 B, plus gros fichier 118258 B ; commande
`npm.cmd run check:bundle` réussie. L'ancien écart de 1518 B est clos par cette
décision de budget, sans prétendre avoir réduit le code ni accéléré le jeu.

Repères consultés :

- HTTP Archive, Web Almanac 2025, figure 14.18 : JS compressé médian par page
  646 KB mobile et 708 KB desktop ; 90e percentile 1910/2003 KB. Le poids total
  d'une page au 90e percentile atteint 8337/9179 KB (figure 14.3). Les types de
  ressources et périmètres diffèrent : notre somme de fichiers construits
  n'est pas une mesure du trafic réel d'une visite.
  https://almanac.httparchive.org/en/2025/page-weight
- Arcep, campagne mobile 2025 publiée le 20 novembre : pages affichées en moins
  de cinq secondes dans 86–94 % des mesures en zones denses selon l'opérateur,
  71–79 % en zones rurales. Cela documente les conditions françaises, sans
  garantir le chargement d'un jeu de 10 Mo dans ce délai.
  https://www.arcep.fr/actualites/actualites-et-communiques/detail/n/qualite-des-services-mobiles-en-metropole-201125.html
- Le chemin critique comprend aussi le traitement du code par le navigateur :
  un budget en octets seul n'est pas une preuve de performance réelle.
  https://web.dev/learn/performance/understanding-the-critical-path

Conclusion projet : l'alerte sur 0,264 Mo ne démontrait aucun ralentissement
joueur. Le plafond de 10 Mo est un garde-fou choisi par l'utilisateur ; une
optimisation supplémentaire doit répondre à une mesure ou à un besoin concret.
