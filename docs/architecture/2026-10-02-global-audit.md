# Audit transversal du 2 octobre 2026

**Réévaluation de pertinence du 5 octobre 2026 :** le défaut de Double entaille
et les cinq assertions navigateur obsolètes sont corrigés dans CDI-118. Les
reproductions isolées session/transport ne démontrent pas deux incidents joueur :
leur priorité initiale et la recommandation de les traiter avant CDI-118 sont
retirées. La CI allégée est une décision documentée à préserver. Les défauts du
workflow manuel backend sont déjà suivis dans le runbook, avant sa réutilisation.
Le poids du JavaScript ne justifie pas une optimisation prioritaire.

Cet audit porte sur l'arbre de travail local, qui comprend les changements
CDI-118 non publiés. Aucun commit, push ou déploiement pendant la revue.

## Périmètre et profondeur

Relecture des circuits centraux : démarrage React, authentification, cache
IndexedDB, projection canonique, file des commandes, synchronisation entre
onglets, automatisations, transport Supabase, handlers Edge, autorité
temporelle, résolution des combats et présentation des rencontres. Revue des
contrats, domaines héros/inventaire/forge/ville/donjon, chargement des assets,
scripts de contrôle, configurations de tests et workflows de publication.

L'inventaire couvre environ 591 fichiers de code, tests, migrations et outils.
Ce n'est pas une lecture exhaustive ligne par ligne de ces 591 fichiers : les
circuits sensibles ont été suivis de bout en bout, les autres sont couverts
par l'inventaire, des lectures ciblées et les contrôles automatiques. Les
migrations historiques n'ont pas toutes été relues intégralement. Aucun audit
exhaustif de l'équilibrage, test de pénétration ou essai sur matériel peu
puissant n'est revendiqué.

## Écarts, priorité et suite

| ID | Priorité | Constat | Utilité de la correction | État |
| --- | --- | --- | --- | --- |
| A1 | Priorité retirée | Une réponse tardive restaure la projection dans un montage de hooks isolés. | Bénéfice joueur non établi : le test omet les protections du parcours réel. | Observation technique conservée ; aucun correctif planifié. |
| A2 | Hors priorité du chantier | Le délai maximal HTTP s'arrête avant la lecture du corps. | Durcissement possible, sans incident de transfert constaté dans le jeu. | Limite technique conservée ; aucun correctif planifié. |
| A3 | P1 pour clôturer CDI-118 | Un deuxième impact vise une cible déjà tuée par le premier. | Forte : respecter le contrat visuel validé. | Corrigé localement dans CDI-118. |
| A4 | P2 | Cinq tests navigateur attendent encore les anciens libellés/timings. | Forte : retrouver une preuve de régression exploitable. | Corrigé et revérifié localement. |
| A5a | Aucun ajout automatique prescrit | Les contrôles de disposition et d'assets ne sont pas dans la CI courante. | Leur ajout demande un besoin et un coût mesuré ; l'allègement reste applicable. | Compromis de couverture à distinguer d'un défaut du jeu. |
| A5b | P2 avant réutilisation | Préparation insuffisante du workflow manuel backend. | Forte avant sa prochaine utilisation, sans alourdir la CI courante. | Déjà tracé dans le runbook au 1er octobre ; pas un blocage de CDI-118. |
| A6 | P3 | Un décor mobile caché est téléchargé sur PC ; deux panneaux pèsent environ 3,58 Mo. | Économie réseau possible ; faible urgence au regard des bugs. | Mesuré ; optimisation différée. |

Les preuves du 2 octobre restent conservées ci-dessous ; leur existence ne vaut
pas priorité produit. La réévaluation du 5 octobre est une lecture du code, des
tests existants et des décisions historiques, sans nouvelle exécution de tests,
navigation dans l'application ou modification applicative. Aucun nouveau ticket
ni changement de workflow n'est créé. Un test supplémentaire doit couvrir un
parcours accessible et une conséquence utile à prévenir ; forcer un état interne
ne suffit pas à justifier un chantier de correction.

### A1 — Réponse tardive après déconnexion

Dans [useAuthoritativeCommandDispatch](../../src/hooks/useAuthoritativeCommandDispatch.ts),
la commande capture l'utilisateur puis applique et publie sa réponse sans
revérifier que cette session est toujours active. Dans
[useCanonicalSnapshot](../../src/hooks/useCanonicalSnapshot.ts), vider la
projection n'invalide pas ces réponses en vol.

Preuve : montage des deux vrais hooks, envoi d'une commande avec réponse
différée, `clearCanonicalSnapshot()`, passage de `currentUserId` à `null`, puis
résolution de l'ancienne réponse. La projection attendue vide contient de
nouveau la ville du compte précédent. Ce test ne démontre pas une écriture
serveur dans un autre compte ni un contournement de l'authentification.

**Réévaluation du 5 octobre :** ce montage contourne le parcours utilisateur.
[AccountPage](../../src/components/account/AccountPage.tsx) bloque la fermeture
de session pendant une commande interactive ou une synchronisation ; le bouton
est désactivé et son callback vérifie aussi le verrou. Ce comportement possède
déjà un test dans `tests/components/canonicalStateRecovery.test.tsx`.
[App](../../src/App.tsx) affiche uniquement l'authentification en l'absence
d'utilisateur. [Le bootstrap](../../src/hooks/useCanonicalSessionBootstrap.ts)
vide l'état aux changements d'utilisateur, ignore ses réponses périmées et
recharge la sauvegarde. La connexion Google passe par une redirection OAuth.
Le pont inter-onglets est fermé au changement de session.

Ces protections ne prouvent pas l'impossibilité de toute réponse tardive :
l'auto-exploration utilise notamment des commandes non interactives. Elles
invalident cependant le raccourci entre « projection restaurée dans deux hooks »
et « bug joueur P1 ». Aucun affichage après déconnexion, contamination d'une
autre partie ou contournement serveur n'a été démontré. Les mécanismes concernés
préexistent à CDI-118 (hooks extraits les 6 et 9 août).

**Décision :** retirer le P1 et la correction prioritaire. Aucun test spéculatif
supplémentaire ni extension générale des hooks n'est justifié par cette preuve.
**Condition de reprise :** incident ou scénario accessible via le vrai parcours,
avec conséquence observable malgré les protections existantes. Si établi,
borner alors le correctif et son test aux chemins effectivement concernés.

### A2 — Timeout interrompu aux en-têtes HTTP

Dans [supabase.ts](../../src/lib/supabase.ts), `clearTimeout` et le retrait du
listener d'annulation précèdent `response.json()`.

Preuve : `fetch` retourne immédiatement un HTTP 200, puis le corps reste en
attente. Après `GAME_API_REQUEST_TIMEOUT_MS + 1` (10 001 ms), le signal n'est
pas annulé et la promesse reste pendante. La file canonique peut donc rester
occupée malgré le délai prévu.

**Réévaluation du 5 octobre :** le test remplace le transport par une promesse
de corps volontairement bloquée. Le [handler réel](../../supabase/functions/game-api/index.ts)
sérialise tout le JSON avant de construire la réponse ; il ne démarre pas un
flux en attendant de finir le calcul du jeu. Un blocage réseau après les
en-têtes reste possible, mais aucun incident ni fréquence en production n'est
établi. Le timeout couvre déjà l'attente de `fetch` ; les tests ordinaires
couvrent timeout, annulation et panne réseau. La limite existe depuis l'ajout
du timeout le 27 juillet (`ed80c62`), sans lien avec CDI-118 ou les timeouts CI.

**Décision :** conserver le constat comme limite de robustesse, sans correction
prioritaire ni blocage de CDI-118. **Condition de reprise :** commande réellement
bloquée pendant la lecture du corps, changement vers une réponse en flux, ou
travail explicitement demandé sur le transport. Un correctif éventuel maintient
le délai existant jusqu'à la fin de lecture et préserve les erreurs/annulations ;
il n'augmente pas les délais et n'ajoute pas de retry automatique.

### A3 — Double entaille après le premier coup létal

Le vrai [résolveur partagé](../../shared/domain/authoritative-dungeon.ts)
conserve les deux jets dans `hitResults`. La
[projection](../../src/domain/encounterSceneProjection.ts) les transformait tous
en impacts, même après arrivée des PV à zéro.

Preuve déterministe : Voleur, `double_cut`, dégâts physiques 13, RNG constant
à zéro, première salle des Bas-Fonds. Un rat à 16 PV reçoit une trace de deux
jets critiques à 17. Le deuxième impact projeté allait de 0 à 0 PV : deuxième
slash/flash sans dégâts appliqués. L'ancienne fixture létale ne contenait
qu'un jet et ne permettait pas de détecter ce cas.

**Correction :** arrêter la projection des impacts dès que la cible n'a plus
de PV. Le domaine partagé, le nombre de tirages aléatoires et la trace
canonique restent inchangés. Un test utilisant le vrai résolveur vérifie un
seul contact, un seul flash, une seule valeur et deux ennemis survivants ;
l'entrée canonique n'est pas modifiée. La fixture navigateur conserve
désormais les deux jets pour exercer réellement le filtrage visuel.

Preuves : [tests de contact](../../tests/unit/dungeonContactProfile.test.ts),
[fixture](../../tests/browser/fixtures/contactFamiliesRecord.ts) et
[tests du lecteur](../../tests/browser/dungeonContactFamilies.responsive.browser.spec.ts).

### A4 — Assertions navigateur devenues obsolètes

Le lancement complet a donné **128 réussites, 5 échecs, sur 133 tests**.
Les cinq échecs concernaient les coûts compacts, les marqueurs ajoutés à
Esquive/CRIT et la séquence de récupération après repos.

Correction dans
[dungeonChallenges](../../tests/browser/dungeonChallenges.responsive.browser.spec.ts)
et [dungeonCombatScene](../../tests/browser/dungeonCombatScene.responsive.browser.spec.ts) :
vérifier séparément valeur affichée et libellé accessible complet ; prendre
en compte le portail des PM et le rythme Normal. Les résultats durent 800 ms
et se succèdent ici toutes les 1 200 ms : l'ancienne assertion exigeant deux
bulles simultanées n'est plus le contrat retenu. Les cinq tests corrigés
passent. Il ne s'agit pas d'une nouvelle validation esthétique.

### A5 — Couverture CI et préparation du déploiement backend

[ci.yml](../../.github/workflows/ci.yml) exécute les tests unitaires, SQL et
le smoke navigateur, mais pas `test:layout-browser` ni
`check:dungeon-visuals`. Les cinq échecs précédents n'auraient donc pas été
détectés par ce workflow.

[deploy.yml](../../.github/workflows/deploy.yml) lance `npm run check` avant
d'avoir démarré Supabase local et installé Chromium, alors que cette commande
exécute les suites SQL et navigateur. L'étape de sauvegarde appelle aussi
`supabase` avant `supabase/setup-cli` : la disponibilité du binaire global à
cet instant n'est pas assurée par le workflow.

Ce sont des écarts constatés dans le YAML, pas le résultat d'une exécution
distante consultée aujourd'hui. Aucun déploiement n'a été lancé pour les
reproduire.

**Réévaluation du 5 octobre :** deux sujets avaient été regroupés à tort.
La [séparation qualité/simulations du 5 septembre](../development/ci-quality.md)
(`e3f88b0`) répond à un timeout réel de calibration sous couverture et retire
aussi une double exécution de tests. Elle reste applicable. L'absence des
contrôles de disposition/assets n'est pas en soi un bug : leur ajout à chaque
push ne se justifie qu'avec un besoin de couverture et un coût mesuré, en tenant
compte des validations locales. Aucun ajout n'est prescrit par cet audit révisé.

Les défauts du workflow manuel backend sont, eux, déjà tracés dans le
[runbook au 1er octobre](../deployment/cdi-035-runbook.md). **Clôture avant
réutilisation de ce workflow :** préparer les dépendances avant tests/sauvegardes
et respecter les critères de validation du runbook. Ce suivi n'impose ni remise
des simulations dans la CI courante, ni déploiement, ni blocage de CDI-118.

## Chargement et fluidité : mesures, pas hypothèses

Build de production réel, Chromium headless en 1440 × 1 000, arrivée sur
Donjon puis premier combat. API et session locales synthétiques : aucune
mesure de latence du backend de production. Serveur local avec gzip
HTML/JS/CSS/SVG, images et police locale inchangées, cache immutable pour les
assets. Un échantillon par profil ; débit simulé par Chromium à 10 Mbit/s et
latence 40 ms, CPU sans ralentissement artificiel.

Les requêtes HTTPS externes sont bloquées : **les polices Google externes sont
exclues des octets mesurés**. La police locale Grenze est comprise lorsqu'elle
est chargée. Les totaux de combat correspondent à une fenêtre d'observation
au début du combat, pas à la totalité des assets du jeu.

| Profil | Bouton Explorer utilisable | Transfert local initial | Cumul observé au premier combat |
| --- | ---: | ---: | ---: |
| Local, cache froid | 385 ms | 9,66 Mo | 11,55 Mo |
| Local, cache chaud | 202 ms | 13,6 Ko | 30,7 Ko |
| 10 Mbit/s, 40 ms, cache froid | 5,36 s | 9,80 Mo | 12,01 Mo |
| 10 Mbit/s, 40 ms, cache chaud | 341 ms | 13,6 Ko | 30,7 Ko |

Unités décimales, transfert rapporté par Resource Timing. La collecte initiale
attend aussi le calme réseau ; elle n'est pas exactement simultanée au bouton
utilisable. Sur le profil limité à froid, la collecte arrive à 9,28 s,
incluant l'attente de calme réseau. Les variations d'assets tardifs expliquent
que les deux totaux à froid ne soient pas identiques.

- JavaScript demandé au chargement : **244 642 octets transférés**, dont
  243 442 octets de corps compressés ; quatre fichiers.
- Build final après correction : **263 671 octets gzip pour tous les JS** ;
  plus gros fichier 118 258 octets. Plafond conservé à **10 000 000 octets**.
  Ce plafond est un garde-fou sur le JS, pas sur l'ensemble des images du jeu.
- Les images dominent le transfert initial. Deux panneaux représentent
  environ 3,58 Mo ; le décor mobile caché sur le viewport PC représente
  environ 799 Ko transférés. Une sélection d'image selon le viewport serait
  une piste ciblée avant de réduire la qualité des images.
- Échantillons `requestAnimationFrame` de trois secondes : p95 entre 33,3 et
  33,4 ms, aucun intervalle strictement supérieur à 50 ms. Cela ne prouve ni
  60 FPS, ni la fluidité sur tous les appareils, ni l'absence de saccade sur
  toute une session.

**A6, clôture éventuelle :** éliminer le téléchargement mobile sur PC sans
régression responsive ; mesurer avant/après à froid et à chaud. Toute
compression des décors reste dépendante d'une validation visuelle utilisateur.
Aucune réduction de poids ou qualité d'image appliquée pendant cet audit.

## Validations et limites restantes

- Suite avec couverture avant correction : **1 182 tests, 135 fichiers,
  réussis**. Seuils de couverture validés.
- Après correction de la projection : **97 tests ciblés réussis**, puis
  **1 183 tests applicatifs réussis** lors du contrôle des reproductions.
  Les deux tests supplémentaires A1/A2 échouent parce que les défauts restent
  présents ; ils sont conservés hors de la suite ordinaire comme reproductions.
- Navigateur : lancement complet 128/133, puis les cinq échecs corrigés et
  revérifiés avec succès. **34 tests du lecteur de contact réussis** après
  mise à jour de la fixture létale.
- Typecheck, lint, build final et budget JS : réussis.
- Contrôles secrets, logs, migrations additives, déterminisme et assets :
  réussis pendant la revue. Le scanner de secrets porte sur les fichiers
  suivis par Git ; il ne constitue pas une preuve pour tous les fichiers
  locaux non suivis. Workboard : 157 tickets, aucune erreur au contrôle initial.
- **SQL et parcours avec Supabase réel non exécutés** : Docker Desktop
  n'était pas démarré. Les 18 migrations passent le garde statique, ce qui ne
  remplace pas un test PostgreSQL. CI distante non consultée pendant cet audit.

Les preuves de travail locales (ignorées par Git) sont
`.tmp/global-audit.test.tsx`, `.tmp/audit-vitest.config.ts`,
`.tmp/measure-global-audit.mjs`, `.tmp/audit-performance.json` et les journaux
`.tmp-audit-*.log`. Les chiffres, scénarios et limites ci-dessus sont conservés
dans ce rapport même si ces fichiers temporaires sont supprimés ultérieurement.
Les reproductions locales s'exécutent avec
`npm.cmd exec --offline -- vitest run --config .tmp/audit-vitest.config.ts` ;
deux échecs restent attendus sur ces reproductions isolées. Ils ne constituent
pas un contrôle bloquant du chantier ; leur pertinence est réévaluée plus haut.

Suite révisée le 5 octobre : finaliser CDI-118 selon ses propres critères et
preuves. A1/A2 ne justifient pas de détour préalable ; les conditions de reprise
sont précisées ci-dessus. Préserver la CI allégée et consulter le suivi du
workflow backend avant sa réutilisation. Les tests SQL/connectés non exécutés
restent une limite des preuves du 2 octobre, pas un défaut démontré. La
compression du JavaScript n'est pas une priorité étayée par les mesures.
