---
name: cdidle-ci-monitor
description: Surveiller sans bloquer les workflows GitHub Actions de CDIdle après un push, un déploiement, une relance ou une demande de suivi CI. Utiliser dès qu'un run GitHub doit être suivi jusqu'à son état terminal pendant que la session poursuit un autre travail utile.
---

# Surveiller GitHub Actions en arrière-plan (Claude Code)

Version Claude Code du skill Codex `.agents/skills/cdidle-ci-monitor/`. Les règles
de compte rendu sont identiques ; seul le mécanisme d'attente change.

## Démarrage

1. Résoudre le dépôt, le workflow, le `run_id`, l'URL et le SHA attendu avec
   `gh`. Ne jamais sélectionner un run uniquement par son titre :

   ```powershell
   gh run list --repo GunnLady/CDIdle --commit <sha> --json databaseId,workflowName,status,conclusion,event --jq '.[] | "\(.databaseId) \(.workflowName) \(.event) \(.status) \(.conclusion)"'
   ```

   Le run peut n'apparaître que quelques secondes après le push ; relister
   plutôt que conclure à son absence. Sous PowerShell 5, préférer `--jq` à
   `ConvertFrom-Json`, qui aplatit mal les tableaux.
2. Vérifier `gh auth status` seulement si l'authentification n'est pas déjà
   établie dans la conversation.
3. Lancer l'attente comme commande d'arrière-plan (`run_in_background`), une
   seule par run, en lecture seule :

   ```powershell
   gh run watch <run_id> --repo GunnLady/CDIdle --exit-status --interval 30 *> $null; $code=$LASTEXITCODE; gh run view <run_id> --repo GunnLady/CDIdle --json status,conclusion,headSha,url,jobs --jq '"run: \(.status) \(.conclusion) \(.headSha[0:7]) \(.url)", (.jobs[] | "  \(.name): \(.conclusion)")'; "exit $code"
   ```

4. Continuer immédiatement le travail utile. La notification de fin de tâche
   réveille la session : ne pas sonder le fichier de sortie ni attendre en
   boucle.

## À la notification

- Lire la sortie de la tâche et confirmer que `headSha` correspond au SHA
  attendu.
- Succès : statut, conclusion, jobs et lien du run.
- Échec : récupérer `gh run view <run_id> --repo GunnLady/CDIdle --log-failed`,
  isoler l'étape et l'erreur actionnable, puis présenter l'écart avant toute
  correction, sauf si une demande `corrige` couvre déjà ce périmètre.
- Signaler explicitement un run annulé, expiré, introuvable ou associé à un
  autre SHA.
- Ne jamais relancer, annuler ou modifier un workflow sans demande distincte.

## Coordination

- S'il ne reste aucun travail utile après le lancement, rendre la main avec le
  `run_id`, son URL et la mention, une seule fois, que la surveillance continue.
- L'utilisateur peut poursuivre avec une autre demande pendant la surveillance ;
  intégrer le rapport terminal dès que la notification arrive.

## Compte rendu terminal

Distinguer :

- CI ou déploiement vérifié par l'agent via GitHub ;
- preuve rapportée par l'utilisateur ;
- validation visuelle ou fonctionnelle non réalisée.

Ne déclarer la réussite qu'après `status: completed` et `conclusion: success`.
Inclure le lien direct du run.
