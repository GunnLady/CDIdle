# API et commandes

## Forge, inventaire et recyclage

- `inventory.add` et `inventory.remove` ne font plus partie du contrat client.
- `forge.start({ recipeId, heroId? })` vérifie Forge, publication, plan, héros,
  or et matériaux avant tout tirage. L'objet prend le niveau du héros, plafonné
  par la Forge. La commande tire la rareté proposée, consomme le coût et persiste une preview
  v4 avec `offeredRarity`, `itemLevel` et `powerModelId`.
- `forge.finalize({ previewId, acceptUpgrade, chosenModifierStat })` ne tire
  aucun RNG. Il produit la rareté minimale si l’offre est refusée, ou paie et
  applique la qualité proposée jusqu’à légendaire si elle est acceptée.
- `forge.cancel({ previewId })` est la seule annulation sans objet final et ne
  rembourse pas le coût de fabrication.
- Les 131 identifiants de plans historiques sont migrés vers leurs 48 familles
  `level-bands-v1`. Ils ne publient pas de recette fixe concurrente ; seule une
  preview historique déjà payée peut encore finaliser son objet original.
- `hero.equip({ heroId, instanceId })` et
  `inventory.recycle({ instanceId })` ciblent une instance exacte. Le serveur
  resout seul son modele, son `itemLevel`, son `powerModelId`, sa rarete et ses
  modificateurs.
- `inventory.recycle_many({ instanceIds })` recycle 1 a 500 objets differents en
  un seul ordre : un objet absent ou protege annule tout. La page Coffre utilise
  cette commande.
- `inventory.lock({ instanceIds, locked })` protege ou libere des objets du
  coffre. Le champ facultatif `locked` suit l'objet quand il est equipe puis
  retire ; un objet protege n'est jamais recycle (`ITEM_LOCKED`).
- Les payloads du perimetre refusent les champs inconnus et les identifiants
  vides avant dispatch.

`src/domain/commands.ts` définit le contrat partagé entre le client et le futur dispatcher serveur.

- `GameCommand` est une union discriminée : chaque mutation possède un `type` stable et des paramètres explicites.
- `CommandEnvelope` impose `commandId`, `idempotencyKey` et `expectedRevision`.
- `CommandResult` distingue une réponse réussie (`revision`, état canonique, `replayed`) d'une erreur structurée.
- `validateCommandEnvelope` est pur et ne fait aucun accès réseau.

Le traitement transactionnel, la déduplication persistée et la limite de débit
sont appliqués par le chemin temporel CDI-061.

## Transition temporelle (CDI-061)

- `load_game_transition` lit dans PostgreSQL l'état, la révision,
  `last_processed_at` et `serverTime`.
- Une commande calcule idle puis métier depuis ce même snapshot et
  `commit_game_transition` persiste état, temps, révision, RNG, événements et
  idempotence dans une transaction unique.
- `claim_game_transition` réserve d'abord `(userId, commandId)`. Une requête
  identique déjà active retourne `COMMAND_IN_PROGRESS`; un replay déjà commité
  recharge l'état sans rappeler l'autorité métier. Une réservation abandonnée
  peut être reprise après 30 secondes.
- Le commit compare ensemble la révision et `last_processed_at`. Un perdant
  concurrent reçoit `REVISION_CONFLICT` et recharge l'état canonique.
- Une commande métier refusée n'appelle aucun RPC d'écriture.
- Bootstrap et replay peuvent utiliser `commit_idle_transition`; ce commit
  incrémente lui aussi la révision.
- La limite glissante de 60 commandes par minute est sérialisée par joueur
  dans PostgreSQL et ne dépend pas de la table d'idempotence, limitée aux 50
  réponses les plus récentes.
- Une réponse autoritaire réussie expose `serverTime`, `lastProcessedAt`,
  `revision` et l'état du commit effectif.
- Le client `cdi-061` publie ce snapshot exact aux autres onglets du même
  compte via un `BroadcastChannel` isolé par `userId`. Les onglets récepteurs
  l'appliquent dans leur file de commandes uniquement s'il est plus récent ;
  ils ne relancent pas `bootstrap` et ne créent donc aucune révision idle
  supplémentaire pour se synchroniser.
- À l'ouverture du canal, chaque onglet publie également son dernier snapshot
  de bootstrap initial. Un bootstrap initial terminé plus tard ne peut donc
  pas laisser le futur onglet maître sur une révision silencieusement périmée.
- Les commandes, réconciliations temporelles, synchronisations manuelles et resets propagent
  leur snapshot. Un conflit affiche une réussite de resynchronisation
  uniquement si le rechargement canonique a réellement abouti.
- Le frontend sérialise toutes les opérations canoniques dans une file unique.
  Une commande utilisateur non démarrée passe avant les synchronisations
  d'arrière-plan encore en attente, sans interrompre une opération déjà
  envoyée. Une réconciliation temporelle de fond n'est pas ajoutée lorsque
  cette file est occupée ; une prochaine échéance ou reprise visible la
  replanifie.
- Les mutations déterministes fréquentes sont projetées immédiatement dans
  l'onglet maître, sans bandeau de succès ni d'attente. Elles sont limitées à
  cinq clics par seconde et par famille, puis condensées : les deltas sont
  sommés, tandis que sélections et interrupteurs conservent la dernière valeur.
  Une famille garde au plus une requête en vol et un lot suivant. La
  déconnexion, le reset et la suppression du compte restent verrouillés tant
  qu'une mutation est en attente.
- Une projection optimiste n'est ni persistée dans le cache, ni diffusée aux
  onglets observateurs. Le succès intègre silencieusement l'état serveur. Un
  refus ou une panne restaure le dernier état confirmé et informe l'utilisateur.
  Un conflit recharge l'état canonique, retente une fois la mutation courante,
  puis rejoue visuellement les lots suivants encore valides.
- Un `401` provoque un renouvellement silencieux de la session puis un unique
  renvoi du même envelope, avec le même `commandId`, la même clé d'idempotence,
  la même révision et le même corps. Un second refus suit le traitement d'erreur
  normal ; aucun retry supplémentaire n'est lancé.
- `building.upgrade.levels` condense jusqu'à cinq améliorations dans une seule
  transition atomique. Tous les coûts, plafonds et prérequis sont validés avant
  commit ; un échec annule le lot entier.
- Combat, butin, recrutement et qualité de forge restent entièrement
  autoritaires : le frontend ne projette jamais de résultat aléatoire.
- Une sélection d'étage stoppe immédiatement l'auto-exploration visuelle. Si
  une rencontre ou son transcript est en cours, la sélection finale attend la
  fin de cette séquence avant son envoi, évitant `ENCOUNTER_ACTIVE`.
- Le bootstrap initial, la reconnexion, le transfert de contrôle, les snapshots
  inter-onglets et les commandes partagent ce même ordonnanceur. Les mesures
  frontend distinguent `queueWaitMs`, `networkMs` et `operationMs` afin de ne
  pas confondre attente locale, latence Supabase et application du snapshot.
  Ces métriques sont écrites dans la console uniquement avec Vite en mode
  développement ; les builds alpha et production n'émettent pas ces logs.
- Un verrou navigateur exclusif, isolé par `userId`, désigne un seul onglet
  maître pour toutes les mutations, les commandes automatiques de donjon et
  les réconciliations temporelles. Les autres onglets sont des observateurs sans
  contrôles de mutation et affichent les snapshots sans écrire.
- Un observateur peut demander `Prendre le contrôle`. Le maître termine sa
  commande courante, libère le verrou, puis le demandeur recharge un snapshot
  canonique avant de déverrouiller l'interface. La fermeture du maître
  transfère automatiquement le verrou à un observateur.
- Les RPC historiques `commit_idle_state` et `commit_game_command` restent
  présents pour l'historique de migration mais ne sont plus exécutables par
  `service_role`.

## Choix canonique de vocation (CDI-072)

- Une vocation seule dans la fenêtre d'affinité est appliquée automatiquement.
  La commande ci-dessous concerne une prière à plusieurs candidats ou une
  attente historique déjà persistée.
- `hero.choose_vocation({ heroId, classType })` n'accepte qu'une classe
  présente dans la `pendingClassTransition` persistée pour ce héros.
- Le choix lui-même ne consomme aucun tirage. Compétences et équipement sont
  ensuite tirés avec le RNG canonique dans la même transition atomique.
- La réponse supprime l'attente, persiste classe, compétences, équipement,
  coffre et restauration, puis expose l'événement `hero.vocation_chosen`.
- Une prière ne bloque ni le héros ni l'auto-donjon. Le Novice peut continuer
  à progresser et le joueur peut différer son choix.
- Le seuil XP dépend uniquement du niveau, jamais de la classe ou de son tier.
  Une vocation différée conserve donc exactement `xp` et `xpNeeded` : un héros
  de même niveau suit la même courbe avant et après `hero.choose_vocation`.
- Les candidats sont persistés pour le replay, puis réconciliés sans tirage RNG
  au bootstrap et après une construction. Un nouveau bâtiment de classe peut
  donc enrichir ou modifier une prière encore ouverte.
- Le contrat commun valide la classe source avec son tier déclaré, impose un
  tier cible immédiatement supérieur et vérifie que chaque candidat appartient
  à ce tier. La politique disponible reste actuellement `0->1`, mais la forme
  canonique n'est pas limitée à cette transition.

## Commandes donjon autoritaires (CDI-029)

- `dungeon.explore({ floor })` crée un encounter serveur actif pour la salle
  canonique ; le client ne fournit ni monstre, ni dégâts, ni récompenses.
- `dungeon.resolve()` résout l'encounter actif côté serveur, persiste le
  transcript complet, applique le loot et avance la progression en cas de
  victoire.
- `dungeon.retreat()` rappelle immédiatement l'escouade au campement, arrête
  l'exploration automatique et clôt l'encounter actif éventuel sans loot ni
  progression.
- `dungeon.auto_explore({ enabled })` modifie le mode d'exploration uniquement
  par commande authentifiée ; aucune mutation de donjon n'est exécutée hors
  ligne.
- Les montants d'XP sont calculés par la politique canonique
  `level-aligned-v4`. Chaque source produit ses événements autoritaires ; les
  défis réussis attribuent à tous les héros actifs et vivants la part prévue
  par la table de groupe, tandis qu'un échec n'attribue aucune XP. Chaque
  événement d'XP expose explicitement sa `source` et son `floor`.
- La difficulté effective des défis suit `undercity-normal-mode-v5`. Ses
  ancres monotones par type sont interpolées selon l'étage. En farm, le seuil
  ajoute `2` points par niveau entier du groupe au-dessus du niveau 20. Cette
  calibration applique aussi un décalage global de `+2`, sans modifier la
  sélection probabiliste du meilleur héros ni l'unique tirage RNG de la
  tentative.

Les cinq commandes sont idempotentes via l'enveloppe commune et leurs
événements sont commités avec l'état canonique.

## RNG canonique (CDI-050)

- `state.rngState` est restauré avant une mutation stochastique.
- Le nouvel instantané RNG est commité dans `state` par
  `commit_game_transition`, avec le temps, la révision et les événements.
- Replay et conflit sont résolus avant l’appel de l’autorité métier.
- Un conflit PostgreSQL tardif `P0002/STALE_TEMPORAL_STATE` est également traduit en
  `REVISION_CONFLICT`, puis la révision canonique est rechargée.
- Une commande rejetée ne produit aucun état à committer.
- La résolution de donjon refuse de fonctionner sans RNG injecté.

- Un `rngState` absent sur une sauvegarde ancienne est migre. Un etat present
  mais invalide ou incompatible est refuse avec le code public
  `INVALID_GAME_STATE` et un `requestId`; il n est pas reclasse en panne
  `SERVICE_UNAVAILABLE`.
- Une graine structurellement valide doit aussi correspondre au `userId`,
  controle en lecture et par contrainte SQL.
- Le client conserve le transport en ligne mais verrouille les mutations et
  affiche une alerte de sauvegarde incompatible. Le reset et la suppression du
  compte restent accessibles depuis un bouton direct vers l onglet Compte;
  aucune reparation implicite n ecrase la sauvegarde.

Contrat complet : `docs/architecture/authoritative-rng.md`.

## Présentation et historique des combats (CDI-051)

- L'interface chaîne `dungeon.explore` puis `dungeon.resolve` depuis une seule
  action `Explorer la salle`. La résolution reste une commande interne et
  aucune action manuelle `Résoudre` n'est exposée.
- Le résultat canonique contient le transcript ordonné. L'interface le présente
  ligne par ligne toutes les 400 ms sans recalculer le combat.
- Une compétence multi-frappe expose `hitCount`, `hitResults`,
  `criticalHitCount` et le total. Chaque entrée de `hitResults` contient le
  numéro d'impact, ses dégâts et son résultat critique. Chaque impact consomme
  son propre jet critique canonique et le transcript annonce le détail sans
  recalcul côté client.
- `state.encounterHistory` conserve au plus les 15 derniers combats résolus,
  transcript et récompenses inclus. Le serveur tronque la collection dans la
  même mutation atomique que la résolution.
- Un bootstrap restitue l'historique complet. Une rencontre active interrompue
  est résolue automatiquement à la reprise de la session.
- Une nouvelle exploration, manuelle ou automatique, attend la fin de la
  présentation du transcript courant.

### Restauration fonctionnelle CDI-054

Le transport appelle désormais l'unique moteur autoritaire
`shared/domain/authoritative-dungeon.ts`. CDI-054 porte les rencontres pondérées,
catalogues, compétences, critiques, multi-frappes, esquives, défenses,
récompenses et progressions caractérisées depuis `640f89f`.

Le moteur lit les statistiques persistées des héros. Seul le domaine héros
recalcule les statistiques lors d'un level-up ou d'une évolution de classe.
Toute erreur du RNG canonique fait échouer atomiquement la commande.

Un équipement ou déséquipement déclenche également le recalcul explicite des
statistiques dérivées. Un gain d XP sans niveau les conserve. Un level-up
restaure une seule fois 20 % PV max et 30 % PM max ; une vocation restaure
ensuite intégralement PV et PM.

Lors d’une évolution T0 vers T1, le domaine héros conserve uniquement le
passif Novice et remplace ses actifs. Une classe ordinaire tire un actif et un
passif de classe. Le Mage tire deux sorts élémentaires distincts et un passif.
L’Acolyte reçoit `minor_heal` sans roll, puis tire un autre actif et un passif.
Ces tirages utilisent le RNG autoritaire de la commande et sont persistés dans
la même révision.

Le chargement valide chaque héros canonique avant mutation. Une identité, un
statut, des PV/PM, des compétences, des cooldowns ou des `calculatedStats`
incomplets produisent `INVALID_GAME_STATE`; le moteur de donjon n'invente
aucune statistique de remplacement.

Les anciennes projections locales `currentMonster`, `currentEncounterType` et
`combatTimer` ont été retirées de `DungeonPanel` et de `useDungeonSystem`.

CDI-051 est `Done`. La matrice automatisée et les parcours navigateur sont
consolidés dans CDI-046/CDI-048 ; le smoke Edge/Supabase distant est validé
dans CDI-047.

Audit : `docs/architecture/authoritative-dungeon-parity-audit.md`.
