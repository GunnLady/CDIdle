---
name: cdidle-image-generator
description: Dessiner ou transformer une image de CDIdle en local et gratuitement avec ComfyUI et FLUX.2 klein 4B. Utiliser pour obtenir une version abîmée, ouverte ou modifiée d'un accessoire ou d'un décor existant, ou un essai d'image nouvelle. Ne pas utiliser pour les sprites de garde combat_idle, confiés à Codex.
---

# Générer une image en local

ComfyUI est installé dans `C:\ComfyUI`, hors du dépôt, sur ce poste uniquement. Il est gratuit, sans compte ; rien ne
quitte l'ordinateur. Le modèle est sous licence Apache 2.0. L'agent fait tout, sans copier-coller pour l'utilisateur.

## Avant de dessiner

Découper et animer l'image existante suffit souvent, et garde exactement le style : voir `propParts.ts` et
`ObstacleWall.tsx`. Générer seulement si une matière ou une forme manque vraiment.

## Démarche

1. Partir d'une image du jeu. Poser le sprite transparent sur un fond magenta uni :

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .claude/skills/cdidle-image-generator/scripts/prepare-reference.ps1 -InputPath <sprite.png> -OutputPath tmp/<essai>/reference.png
   ```

2. Écrire un prompt court, en anglais, dans un fichier. Le commencer par « Edit image 1: » et décrire le changement.
   Ne jamais décrire la lumière : « golden light from the upper left » a peint un soleil et une ombre dans le fond.
   Ce modèle de prompt a bien fonctionné :

   ```text
   Edit image 1: <le changement voulu, une phrase>. Keep exactly the painting style, colors, textures, shading and camera angle of image 1. The object is an isolated cut-out on a plain flat solid magenta #ff00ff background: every background pixel has the same color, right up to the edges of the object. No light source, no glow, no gradient, no shadow on the background, no floor, no black outlines, no text.
   ```
3. Dessiner, avec les dimensions de la référence :

   ```powershell
   node .claude/skills/cdidle-image-generator/scripts/draw.mjs --prompt-file tmp/<essai>/prompt.md --ref tmp/<essai>/reference.png --out tmp/<essai>/image-1.png --seed 1 --width 1152 --height 768 --transparent
   ```

   `--transparent` retire le fond magenta et rend un vrai PNG transparent, à la même taille. Pour une image déjà
   dessinée : `node .claude/skills/cdidle-image-generator/scripts/cutout.mjs <image.png> <sortie.png>`. Un objet rose
   ou violet serait abîmé.

4. Regarder l'image : style, objets inventés, défauts. Changer `--seed` ou le prompt si elle ne convient pas.
5. Montrer le candidat à l'utilisateur. Rien n'entre dans le jeu avant son accord.
6. Après accord, ramener l'image à la taille des autres du même type. `scripts/assets/prepare-dungeon-accessory.ps1` fait
   ce travail pour un accessoire, à partir de l'image encore magenta ; vérifier les coins du résultat.
   Consigner prompt, seed et modèle dans `assets/design/`, puis lancer `npm.cmd run check:dungeon-visuals`.

## Constats du 28 décembre 2026 (mur de l'obstacle)

- **Modifier** l'image existante garde très bien la peinture, la pierre, le bois et la lumière.
- Demander des objets nouveaux « dans le style de » donne un dessin animé aux contours épais, avec des pièces oubliées.
- Des défauts restent possibles : éclats blancs, sangles sans raison, demande suivie à moitié. Un autre `--seed` suffit souvent.

## En cas d'échec

Lire `C:\ComfyUI\last-run.log`. La carte (RTX 3080, 10 Go) est partagée avec les jeux en cours : une image à la fois.
Si `C:\ComfyUI` manque, le dire ; la réinstallation pèse environ 18 Go et demande l'accord de l'utilisateur.
