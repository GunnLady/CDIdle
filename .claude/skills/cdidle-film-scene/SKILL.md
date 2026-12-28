---
name: cdidle-film-scene
description: Filmer une page locale de CDIdle et en tirer une planche d'images datées pour juger un mouvement, un effet ou un écran. Utiliser pendant la conception d'une animation, avant de la montrer à l'utilisateur, après une correction visuelle, ou dès qu'il faut voir l'application plutôt que la deviner.
---

# Filmer une scène locale

`scripts/capture-scene.mjs` ouvre une page locale dans un navigateur invisible et range ses images sur une planche PNG,
chacune avec son instant réel. Depuis le 28 décembre 2026, l'utilisateur autorise l'agent à regarder l'application
locale quand il en a besoin, sans demander à chaque fois.

## Démarche

1. Vérifier que le serveur local répond sur le port 3001 ; sinon lancer `npm.cmd run dev:layout-browser` en
   arrière-plan. L'arrêter avant les tests navigateur, qui utilisent le même port.
2. Filmer une vue d'ensemble, puis chaque moment clé de près. Écrire les planches hors du dépôt ou dans `tmp/` :

   ```powershell
   node scripts/capture-scene.mjs "http://127.0.0.1:3001/tests/browser/fixtures/dungeon-harness.html?combat-scene=1&integrated=1&status-effects=obstacle&pack=failed" <sortie.png> --click Rejouer --from 3000 --to 7400 --every 400 --width 1280 --height 900 --clip "[data-testid=dungeon-combat-scene]"
   ```

3. Ouvrir la planche avec l'outil de lecture d'images et la regarder vraiment. Une planche trop petite ne prouve rien :
   réduire `--columns`, resserrer `--from`/`--to` ou cadrer avec `--clip`.
4. Corriger, puis filmer de nouveau les états touchés. Dire lesquels n'ont pas été refilmés.

## Points à regarder

- Le chiffre et le coup arrivent-ils ensemble ? Un effet en retard semble sans cause.
- L'effet couvre-t-il un visage, des jambes ou une jauge ?
- Que reste-t-il après l'action : ombre, trou noir, morceau sous le sol ?
- Réussite et échec se distinguent-ils sans lire le texte ?

## Limites

- Pages locales uniquement, 80 images au plus. Deux ou trois films à la fois suffisent.
- La planche remplace les contrôles à l'aveugle, pas l'accord visuel de l'utilisateur : le lui demander, et ne
  l'écrire dans un ticket qu'une fois donné.
