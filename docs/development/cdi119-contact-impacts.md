# Impacts de contact du pilote CDI-119

## Source et licence

Super Pixel Effects Gigapack (Free Version) v3.3.0 — Will Tice / unTied Games.
https://untiedgames.itch.io/super-pixel-effects-gigapack

Licence : http://untiedgames.com/files/license.txt. Intégration dans le jeu et
usage commercial autorisés ; attribution requise dans les crédits ; aucune
redistribution autonome du pack, aucun usage comme matériau d'entraînement IA.
Crédit à reprendre dans les crédits du jeu :
« Super Pixel Effects Gigapack - Will Tice / unTied Games ».

Le zip téléchargé et son extraction restent hors Git dans
`tmp/untied-gigapack/`. Seul l'atlas utilisé est versionné.

## Coup neutre — validé le 28 novembre 2026

| Atlas | Source | Cellule | Usage |
| --- | --- | --- | --- |
| `public/assets/dungeon/contact-impacts/neutral-hit.png` | `Impacts/symmetrical_impact_001/symmetrical_impact_001_large_yellow`, frames 0–6 | 96 × 96, 1:1 | Contacts de `rapid_combo` |

`scripts/assets/build-contact-impact-atlases.ps1` assemble les frames sans
redimensionnement ni recoloration, puis ajoute une cellule terminale
transparente pour que `steps()` ne reboucle pas sur la première frame.

Rendu : 6 rem, `image-rendering: pixelated`, centré sur l'ancrage torse/tête de
la cible. Sept frames en 350 ms en Normal, 175 ms en ×2 ; un contact sur deux
garde sa rotation de 25°. Les délais d'impact, PV, valeurs et réactions du
pilote sont inchangés ; deux à trois éclats se recouvrent brièvement.

Verdict utilisateur du 28 novembre 2026 sur le pilote intégré : « combo is
perfect ».

Demande suivante du même jour : varier placement et taille de chaque contact.
Motif fixe, rejoué à l'identique, porté par `data-combo-hit` (index 0–4) :

| Contact | Décalage x / y | Échelle |
| --- | --- | --- |
| 1 | −0,7 / +0,5 rem | 0,85 |
| 2 | +0,8 / −0,8 rem | 1 |
| 3 | −0,3 / −1,6 rem | 0,75 |
| 4 | +0,6 / +0,7 rem | 0,9 |
| 5 (final) | 0 / −0,3 rem | 1,25 |

Un combo interrompu au létal ne montre que ses premiers contacts du motif.
Verdict utilisateur : « perfect ». Contrôle :
`tests/browser/dungeonPugilist.responsive.browser.spec.ts`, 7 tests réussis
(640/1024/1280/1440, ordre des index 0–4, létal Normal/×2, sans animation) ;
typecheck réussi.

Les autres candidats du Gigapack gratuit montrés le même jour (fumées,
éclaboussures, impacts directionnels) n'ont pas été retenus.

## Méthode commune

Une base d'effet est d'abord choisie seule, intégrée en couleur neutre et jugée
dans la scène ; teinte puis éléments thématiques sont ensuite essayés dans des
pages de comparaison locales (`tmp/untied-gigapack/*.html`, hors Git), puis
intégrés. Les éléments dessinés sont générés par script, de façon déterministe,
en atlas horizontaux à cellule terminale transparente.

## Poing de terre — validé le 28 novembre 2026

- Base : `neutral-hit.png`, teinte ocre par filtre CSS
  `sepia(1) saturate(1.8) hue-rotate(-12deg) brightness(0.72)`, 6 rem à
  l'échelle 1,15, centrée sur la cible ; sept frames en 420 ms en Normal.
- Éclats : `earth-shards.png`, 13 frames de 128 px, 30 ms chacune en Normal
  (390 ms), couche de 7 rem centrée. Douze losanges de roche, grands et petits
  alternés, projetés radialement avec forte traînée, gravité faible et fondu
  sur les quatre dernières frames. Chaque éclat pointe dans sa direction
  (huit orientations, rotations par quarts de tour sans rééchantillonnage).
- Générateur : `scripts/assets/build-earth-shard-atlas.ps1`, sans source tierce.
- Écartés après essai utilisateur : terre en carrés CSS, éclaboussures et
  fumées teintées du Gigapack, roches rondes en arc, éclats trop fins.
  Variante retenue dans la page de comparaison : « A4 ».

## Frappe zéphyr — validée le 28 novembre 2026

- Base : l'atlas existant `contact-slashes/diagonal.svg` (CDI-118), choisi par
  l'utilisateur parmi des arcs de balayage, teinté vert par filtre CSS ; 6,8 rem,
  ratio 828/698, placement et retournement des taillades ; sept frames en
  350 ms en Normal.
- Feuilles : `zephyr-leaves.png`, 15 frames de 128 px, 30 ms chacune en Normal
  (450 ms), couche de 7,5 rem centrée. Huit feuilles pixel en trois poses qui
  s'écartent tout autour de l'impact en voletant, puis s'estompent. La couche
  dure plus longtemps que l'arc ; son opacité suit sa propre animation.
- Générateur : `scripts/assets/build-zephyr-leaf-atlas.ps1`, sans source tierce.
  Variante retenue dans la page de comparaison : « G1 ».
- Écartés : impacts directionnels du Gigapack comme base, rafales, spirales,
  anneaux et teintes menthe/ciel.

Les générateurs forcent les surcharges flottantes de `[math]::Min/Max` :
PowerShell choisissait sinon la surcharge entière et arrondissait la
progression et le fondu.

Le mode sans animation et la préférence de mouvements réduits masquent la
marque de contact entière, ses deux couches comprises. L'ancienne étoile CSS
du poing et son animation `fist-impact` sont supprimées : toutes les marques
du style `fist` passent par le combo ou le Poing de terre.
