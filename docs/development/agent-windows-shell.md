# Pièges du shell Windows pour les agents

Constats du poste de développement CDIdle (Windows 11, Windows PowerShell 5.1,
Git Bash disponible). Ils valent pour tout agent qui exécute des commandes
locales. Les incidents propres au sandbox Codex restent dans
[`codex-elevation.md`](codex-elevation.md).

## Windows PowerShell 5.1

- **Surcharges entières de `[math]`.** `[math]::Min(1, $x)` ou
  `[math]::Max(0, $x)` avec un littéral entier peut sélectionner la surcharge
  `int` et arrondir le résultat flottant. Écrire `1.0` / `0.0`. Incident du
  28 novembre 2026 : progression des feuilles figée et fondu des éclats
  supprimé dans les générateurs d'atlas CDI-119.
- **`for` dans une expression.** `( for (...) { } )` est une erreur
  d'analyse. Utiliser `$( for (...) { } )` ou `@( for (...) { } )`.
- **Messages de commit multilignes.** Passer un here-string PowerShell à
  `git commit -F -` peut être interprété comme un chemin. Utiliser un heredoc
  Git Bash (`git commit -F - <<'EOF'`) ou un fichier de message temporaire.
  Vérifier ensuite `git log -1` avant tout push.
- **`&&` et `||`** n'existent pas en PowerShell 5 : chaîner avec `;` et tester
  `$?` ou `$LASTEXITCODE`.
- **JSON de `gh`.** Préférer `--jq` à `ConvertFrom-Json` pour lister des runs.
- **Encodage.** `Set-Content` écrit par défaut dans la page de code ANSI :
  passer `-Encoding utf8`, ou `[IO.File]::WriteAllText` avec un encodage UTF-8
  explicite pour un fichier sans BOM.

## Vite et serveurs locaux

- **Téléchargements dans la racine.** Un navigateur qui télécharge dans
  `D:\codex\CDIdle` crée un fichier `.crdownload` verrouillé ; le watcher Vite
  échoue alors en `EBUSY` et arrête le serveur. Télécharger dans `tmp/`
  (ignoré par Git), puis relancer le serveur si nécessaire.
- **Port 3001.** `npm.cmd run test:layout-browser` démarre son propre serveur
  sur `127.0.0.1:3001` et refuse de réutiliser un serveur déjà lancé par
  `npm.cmd run dev:layout-browser`. Arrêter le serveur de démonstration avant
  ces tests, puis le relancer pour l'utilisateur.

## Outils disponibles

- Python, ffmpeg et ImageMagick ne sont pas installés.
- Pour décoder des GIF, composer des planches de frames ou capturer une page de
  comparaison locale, utiliser Playwright (Chromium) depuis `node_modules`. Le
  décodeur `ImageDecoder` exige un contexte sécurisé : servir la page via
  `page.route` sur une URL `https://` fictive plutôt que `setContent`.
- Pour juger un mouvement, `node scripts/capture-scene.mjs <url locale> <sortie.png>` filme une page locale et pose
  ses images datées sur une planche (options en tête du script).
- `System.Drawing` (PowerShell) suffit pour assembler ou générer des atlas PNG ;
  voir `scripts/build-*-atlas*.ps1`.
