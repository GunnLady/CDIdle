# Épreuves 2D du Donjon — socle et lots par écran

> Révision du plan, 13 septembre 2026 : les accessoires et cette première
> intégration sont conservés. Le [plan de production des actions](dungeon-2d-action-production-plan.md)
> précise les interactions attendues et le découpage par épreuve. Une animation
> d’apparition d’accessoire seule ne valide pas le geste du héros ni l’écran.

Propriétaires après recadrage : CDI-115 pour le piège et le socle ;
CDI-129 énigme, CDI-130 embuscade, CDI-131 rituel, CDI-132 obstacle,
CDI-133 négociation. CDI-134 préserve trésor/repos après les retouches héros.
Les preuves historiques ci-dessous ne valident pas ces nouvelles interactions.

## Périmètre

La scène couvre `trap`, `enigma`, `ambush`, `ritual`, `obstacle` et
`negotiation`. Elle réutilise `CurrentEncounterPanel`, le lecteur canonique et
la composition hors combat de CDI-102. La cible actuelle est le mode PC ; le
cadrage mobile reste différé par décision produit.

`ambush` reste une épreuve : aucun ennemi, tour ou résultat de combat n'est
créé. Une issue `defeat` affiche « Épreuve échouée · progression maintenue » et
ne produit jamais l'overlay de wipe du combat.

## Données et projection

| Information | Source autoritaire | Rendu |
|---|---|---|
| héros choisi | `challenge.hero_selected.heroId` | acteur placé au premier slot et mis en avant seulement lorsque l'événement est visible |
| réussite/échec | `challenge.succeeded` / `challenge.failed` | bulle d'issue distincte du résultat de combat |
| pertes de PV | `heroChanges.hpBefore/hpAfter` | jauges et une bulle exacte par héros |
| perte/récupération de PM | `heroChanges.manaBefore/manaAfter` | jauges et bulles PM bleues |
| or perdu/reçu | `goldLost` / `reward.gold` | bulle autonome, sans lecture du message français |
| ancien record incomplet | résumé du pas projeté | fallback neutre, sans valeur ni héros inventé |

`dungeonChallengeScene.ts` prépare tout le modèle de présentation. React ne
décide ni issue, ni cible, ni montant. Les quatre héros restent présents pour
rendre les conséquences collectives ; le héros sélectionné reçoit le slot de
mise en avant. Les autres conservent une composition en arc autour de
l'accessoire.

## Direction visuelle

Les accessoires (tous sauf l'embuscade depuis CDI-130) partagent le décor de repos existant, chargé une seule
fois, mais possèdent une silhouette et une arrivée CSS propres : détente du
piège, rotation de l'énigme, éveil lumineux
du rituel, choc de l'obstacle et pose de la table de négociation. Les animations
sont ponctuelles, ne pilotent aucune commande et sont supprimées par
`prefers-reduced-motion` ou `animationsEnabled=false`.

Les accessoires RGBA 768 × 512 ont été générés sur chroma puis détourés hors de
la boucle de rendu. Leur provenance, leur prompt, leurs identifiants sources et
leurs poids sont consignés dans
`assets/design/dungeon-2d/dungeon-challenges-kit-v1.prompt.md`.

## L'énigme — CDI-129

| Étape du résolveur | Durée | À l'écran |
|---|---|---|
| `challenge.hero_selected` | 1 200 ms | le héros choisi s'avance vers le mécanisme ; sa place est réservée dès l'entrée |
| `challenge.attempted` | 2 600 ms | quatre runes tournent au-dessus, puis se fixent une par une |
| `challenge.succeeded` | 1 000 ms | les runes rejoignent le cristal, qui s'allume en bleu |
| `challenge.enigma.resolved` | 2 000 ms | onde de mana à travers le groupe ; `+PM` de chaque héros |
| `challenge.failed` | 1 000 ms | runes et cristal deviennent violets |
| `challenge.enigma.consequence` | 2 000 ms | le mécanisme frappe l'esprit du seul héros choisi ; son `−PM` |

- Le groupe est au repos : personne ne vise une énigme avec son arme.
- `enigmaPhase` est préparé par `dungeonChallengeScene.ts` ; rendu dans `EnigmaRunes.tsx`. Une salle terminée ne
  rejoue pas la réponse. Sans animation, texte, jauges et chiffres portent seuls le résultat.
- Les deux places de devant, communes aux six épreuves, sont remontées : leurs chiffres de PM étaient coupés.
- Revue sur de vraies énigmes : `status-effects=riddle`, avec `pack=solved` ou `pack=failed`.

## Le piège — CDI-115

| Étape du résolveur | Durée | À l'écran |
|---|---|---|
| `challenge.hero_selected` | 1 200 ms | le héros choisi s'avance vers le piège |
| `challenge.attempted` | 2 600 ms | les mâchoires se referment cran par cran, il se penche dessus ; rien n'annonce l'issue |
| `challenge.succeeded` | 1 000 ms | les mâchoires retombent ouvertes |
| `challenge.trap.resolved` | 2 000 ms | le piège reste ouvert pendant la lecture |
| `challenge.failed` | 1 000 ms | les mâchoires claquent, le héros recule |
| `challenge.trap.consequence` | 2 000 ms | les mâchoires du piège, reprises de son image, mordent les quatre héros ; tous perdent leurs PV au même moment |

- L'échec retire 5 % des PV actuels de tout le groupe : l'effet touche donc chaque héros, pas seulement celui choisi.
- Aucune image nouvelle : `TrapDevice.tsx` découpe les deux mâchoires dans l'image existante. Un changement de cette
  image demande de reprendre les contours `LEFT` et `RIGHT`, et les axes de rotation du fichier CSS.
- `trapPhase` est préparé par `dungeonChallengeScene.ts`. Une salle terminée garde le piège ouvert ou fermé
  (`trapSettled`) sans rejouer la morsure. Sans animation, les mâchoires montrent seulement l'état final.
- Revue sur de vrais pièges : `status-effects=trap`, avec `pack=solved` ou `pack=failed`.

## L'embuscade — CDI-130

| Étape du résolveur | Durée | À l'écran |
|---|---|---|
| `challenge.hero_selected` | 1 200 ms | le héros choisi s'avance |
| `challenge.attempted` | 2 600 ms | la salle s'assombrit, huit paires d'yeux s'ouvrent une à une autour du groupe ; il regarde autour de lui |
| `challenge.succeeded` | 1 000 ms | il fait un pas vers elles, la lumière revient, les yeux s'éteignent un à un |
| `challenge.ambush.resolved` | 2 000 ms | la salle est éclairée pendant la lecture |
| `challenge.failed` | 1 000 ms | les yeux se plissent, puis bondissent |
| `challenge.ambush.consequence` | 2 000 ms | des griffes frappent les quatre héros ; tous perdent leurs PV au même moment |

- Aucun ennemi ni tour n'est ajouté. Rien n'annonce l'issue pendant la tentative.
- Pas d'accessoire : l'image de la corde d'alarme est retirée du jeu. Yeux dans `AmbushAttack.tsx` ; griffes de CDI-120
  réutilisées telles quelles, posées par `dungeonChallengeScene.ts`.
- Une salle terminée ne rejoue pas l'attaque. Sans animation, texte, jauges et chiffres portent seuls le résultat.
- **Refusés par l'utilisateur :** flèches dessinées (vilaines, déjà refusées pour CDI-121), corde à cloches (elle ne dit
  pas « embuscade »). Référence des yeux : illustration « Shadows Through the Wood », Paizo ; aucun pixel intégré.
- Revue sur de vraies embuscades : `status-effects=ambush`, avec `pack=solved` ou `pack=failed`.

## Le rituel — CDI-131

| Étape du résolveur | Durée | À l'écran |
|---|---|---|
| `challenge.hero_selected` | 1 200 ms | le héros choisi s'avance vers l'autel |
| `challenge.attempted` | 2 600 ms | il nourrit la flamme ; un cercle de runes se trace autour de l'autel, avec un anneau sous chaque héros |
| `challenge.succeeded` | 1 000 ms | flamme et cercle deviennent bleus et brillent |
| `challenge.ritual.resolved` | 2 000 ms | la lumière monte autour de chacun ; `+PM` de tout le groupe |
| `challenge.failed` | 1 000 ms | le cercle se brise en morceaux, la flamme s'effondre |
| `challenge.ritual.consequence` | 2 000 ms | la flamme aspire le mana du seul héros choisi ; son `−PM` |

- Aucune image nouvelle : `RitualAltar.tsx` sépare la flamme de l'autel dans l'image existante, avec `propParts.ts`,
  partagé avec le piège. Un changement d'image demande de reprendre le contour `FLAME` et l'axe du fichier CSS.
- `ritualPhase` est préparé par `dungeonChallengeScene.ts`. Une salle terminée garde la flamme bleue ou basse
  (`ritualSettled`) sans rejouer le cercle. Sans animation, la flamme montre seulement l'état final.
- Non retenus : grande flamme autour de chaque héros (on croit qu'ils brûlent), colonne de lumière (lue comme un sort).
- Revue sur de vrais rituels : `status-effects=ritual`, avec `pack=solved` ou `pack=failed`.

## L'obstacle — CDI-132

| Étape du résolveur | Durée | À l'écran |
|---|---|---|
| `challenge.hero_selected` | 1 200 ms | le héros choisi s'avance vers le mur |
| `challenge.attempted` | 2 600 ms | il frappe trois fois ; à chaque coup, les pierres se disjoignent un peu plus |
| `challenge.succeeded` | 1 000 ms | un dernier coup : la poutre casse, le mur éclate et retombe des deux côtés |
| `challenge.obstacle.resolved` | 2 000 ms | le passage reste ouvert pendant la lecture |
| `challenge.failed` | 1 000 ms | les deux pierres du haut basculent devant le mur, le héros recule |
| `challenge.obstacle.consequence` | 2 000 ms | de petites pierres du mur tombent sur les quatre héros ; tous perdent leurs PV au même moment |

- Aucune image nouvelle : `ObstacleWall.tsx` découpe le mur en neuf morceaux dans l'image existante. Un changement
  d'image demande de reprendre `PIECES`, `CHIPS` et `HEART` (l'intérieur sombre, visible entre les pierres).
- `obstaclePhase` est préparé par `dungeonChallengeScene.ts`. Une salle terminée garde le mur ouvert ou abîmé
  (`obstacleSettled`) sans rejouer les coups. Sans animation, les morceaux montrent seulement l'état final.
- Non retenus : poutre levée (plus haute que les héros, elle détourne le regard), mur renversé (il touche presque le
  héros d'en face).
- Revue sur de vrais obstacles : `status-effects=obstacle`, avec `pack=solved` ou `pack=failed`.

## La négociation — CDI-133

| Étape du résolveur | Durée | À l'écran |
|---|---|---|
| `encounter.started`, `challenge.hero_selected` | — | un marchand encapuchonné sort de l'ombre, face au héros choisi |
| `challenge.attempted` | 2 600 ms | il ouvre son manteau plein de babioles ; le héros se penche ; trois bulles se répondent |
| `challenge.succeeded` | 1 000 ms | il sort une bourse et la lance au héros |
| `challenge.negotiation.resolved` | 2 000 ms | il s'incline |
| `challenge.failed` | 1 000 ms | il referme son manteau, furieux |
| `challenge.negotiation.consequence` | 2 000 ms | il arrache une bourse au héros et disparaît dans l'ombre ; sans or perdu, il part les mains vides |

- **Demandé par l'utilisateur** : un marchand louche plutôt qu'un objet, puis des bulles sans aucun mot, avec une langue
  inventée et des emotes. `NegotiationTalk.tsx` les dessine ; elles sont décoratives (`aria-hidden`) et le résultat reste
  dans le résumé.
- Personnage de décor seulement : ni choix, ni dialogue interactif, ni acteur de la scène. Les montants viennent du
  résolveur ; `negotiationLoss` n'est vrai que si de l'or a été perdu.
- `NegotiationMerchant.tsx` change de pose comme les images d'un sprite. Les cinq poses tiennent dans une seule image
  ([prompts](../../assets/design/dungeon-2d/negotiation-merchant-v2.prompt.md)).
- **Refusés par l'utilisateur** : la table avec un contrat flottant scellé ou déchiré. Non retenus : pièces poussées,
  balance, bourse tendue et reprise, pile ou face.
- Revue sur de vraies salles : `status-effects=negotiation`, avec `pack=solved`, `pack=failed` ou `pack=poor`.

## Budgets et validation

`check-dungeon-visuals` contrôle l'inventaire exact, les dimensions, un fond
réellement transparent, les coins alpha et le plafond de 2 MiB par scène. Les
scènes mesurées vont de 284 551 octets (`ambush`, décor seul) à 905 085 octets
(`negotiation`), décor compris.

Les tests du modèle couvrent les six types, le héros choisi, les pertes de PV,
la perte/récupération de PM, l'or et l'absence de faux wipe. Le harness
`integrated=1&challenge=<kind>&outcome=<victory|defeat>` passe par le vrai
`CurrentEncounterPanel`. La suite Playwright comporte les douze branches et le
mode mouvements réduits ; son exécution et la validation artistique restent en
attente de l'autorisation navigateur de l'utilisateur.

Validation technique du 12 septembre 2026 : 1 121 tests Vitest dans 134
fichiers, typage, lint strict, build, budget JS, manifeste visuel et workboard
passent. Le bundle complet mesure 252 080 octets gzip, sous le plafond inchangé
de 250 KiB.
