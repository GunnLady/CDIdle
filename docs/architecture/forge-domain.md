# Domaine Forge et recyclage

La Forge autoritaire utilise le catalogue partagé, le registre commun des
bâtiments, l'économie partagée `forge-economy.ts` et le RNG canonique. Les
règles ne sont pas recalculées dans React ni dupliquées dans le harness.

## Progression du bâtiment

`FORGE_PROGRESSION_LEVELS` ouvre sept tranches : `1–10`, `11–15`, `16–20`,
`21–25`, `26–30`, `31–35` et `36–40`. Les étages requis pour acheter Forge 1 à 7
sont `6 / 10 / 18 / 35 / 51 / 61 / 76` ; les trois derniers attendent le mode
difficile (CDI-172). La Forge 1 s'ouvre avant le boss de l'étage 10 et la Forge 2
devant sa porte, pour répondre à une défaite. L’étage autorise l’amélioration ; seul
`building.upgrade` la paie et l’applique.

Forge 1 exige aussi Campement 1 et Mine 1. Un lot multi-niveaux revalide chaque
niveau cible dans la boucle et reste atomique. Maxima, coûts et prérequis sont
exposés par `BUILDING_REGISTRY`.

## Recettes et previews

Les six plans initiaux ciblent les bases évolutives épée, dague, hache,
bouclier, tissu et cuir. Le catalogue complet contient 48 familles. Chacun des
131 identifiants de plan historiques est un alias de migration vers la famille
de son archétype ; les doublons fusionnent avec une sémantique OR sur
`unlocked`. Les instances historiques restent intactes, mais un nouveau craft
utilise uniquement une recette `level-bands-v1` active. Une base connue reste
disponible dans toutes les tranches ouvertes.

`forge.start({ recipeId, heroId? })` fabrique pour un héros. L'objet prend son
niveau, plafonné par la Forge ; sans `heroId`, c'est le héros le plus bas. La
commande valide bâtiment, plan, héros, or et matériaux, tire la rareté proposée,
retire l'or et les matériaux, puis persiste `offeredRarity`, `itemLevel` et
`powerModelId`. Une commande refusée ne consomme ni or, ni matériau, ni RNG.

`forge.finalize` et `forge.cancel` ne tirent aucun RNG. Accepter une qualité
supérieure paie son coût et ajoute le bonus compatible ; la refuser produit la
rareté minimale. L’annulation ne rembourse pas le craft. L’instance finale est
`item:forge:<previewId>`, donc stable au replay.

Le [nommage V1](item-naming.md) intervient après finalisation : l’événement
capture `itemName` depuis l’instance définitive, avec la rareté acceptée/refusée
et ses modificateurs. Le recyclage capture également ce nom avant retrait.
Les recettes et l’offre non finalisée restent au nom de catalogue ; le front
ne devine pas un nom individuel avant la décision. Aucun coût ou tirage changé.

## Rareté et économie

Le prix suit chaque niveau d'objet, sans palier (`getForgeCraftCost`) :

| Niveau de l'objet | Or | Débris métalliques | Métal raffiné |
|---:|---:|---:|---:|
| 1 | 5 | 24 | 2 |
| 10 | 40 | 60 | 13 |
| 15 | 360 | 80 | 28 |
| 20 | 3 200 | 100 | 50 |
| 25 | 28 500 | 120 | 78 |

L'or monte de 55 % par niveau jusqu'au niveau 25, puis de 20 % en attendant le
mode difficile. Les signatures du Roi des Rats gardent leur coût propre.

Les probabilités dépendent du niveau de l'objet, pas de celui de la Forge : un
petit objet bon marché ne profite pas des chances d'une grande Forge.

| Niveau de l'objet | Commune | Inhabituelle | Rare | Épique | Légendaire |
|---:|---:|---:|---:|---:|---:|
| 1–10 | 62 % | 29 % | 8 % | 1 % | 0 % |
| 11–15 | 0 % | 84 % | 13 % | 3 % | 0 % |
| 16–20 | 0 % | 76 % | 19 % | 5 % | 0 % |
| 21–25 | 0 % | 66 % | 26 % | 7 % | 1 % |
| 26–30 | 0 % | 52 % | 35 % | 11 % | 2 % |
| 31–35 | 0 % | 37 % | 40 % | 19 % | 4 % |
| 36–40 | 0 % | 25 % | 40 % | 28 % | 7 % |

À partir du niveau 11, l'objet est au moins inhabituel, même si le joueur refuse
l'amélioration (`getForgeBaseRarity`). Un test exhaustif couvre les 35 couples
Forge × rareté et interdit tout cycle fabrication-recyclage profitable.

## Découverte des plans

Chaque modèle porte une politique distincte de sa plage de niveau : `none`,
`initial` ou `random-drop`. Une politique aléatoire déclare sources, bornes
d’étage, poids et éventuellement boss autorisés.

`rollBlueprintReward` est commun aux boss majeurs et aux trésors. Un boss majeur
donne toujours un plan, un trésor une fois sur quatre. Le tirage exclut les plans connus, tire selon les poids et ne donne ni
compensation ni garantie lorsque le pool est vide. Le jet reste indépendant
des objets et des futures signatures.

## Interface de l’atelier

La présentation est décrite dans [Forge : interface de l’atelier](../development/forge-workshop-ui.md).
Le catalogue en cartes, les filtres et les décisions de résultat ne modifient
ni les commandes autoritaires ni les probabilités, les coûts ou les objets.

## Compatibilité des sauvegardes

L’état canonique v4 remplace `pendingForge.upgradeProc` par
`pendingForge.offeredRarity`. La migration v3→v4 convertit et déduplique les
131 identifiants historiques vers leurs 48 familles, conserve les plans
supplémentaires, transforme les
previews existantes et ne modifie aucun objet possédé. Une preview legacy déjà
payée reste finalisable même si sa recette n’est plus publiable pour un nouveau
craft.

Le backfill SQL additif
`20260904020000_forge_progression_v4.sql` applique la même transformation à
`public.games`. La migration additive
`20260904030000_legacy_blueprint_evolution_catalog.sql` reprend les états déjà
en v4 lorsque le mapping est étendu à tout le catalogue. Le test pgTAP
`027_forge_progression_v4.sql` couvre raretés, plans, previews, inventaire et
idempotence.
