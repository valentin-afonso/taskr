# 2026-11-17 — My tasks et top contributors

## Demande (verbatim)

> Je souhaite ajouter deux nouvelle feature :
> -Mes tâches en cours, ou l'utilisateur peut voir se taches a faire (de la journée ou autre, a voir)
> -Dans l'overview d'un projet, j'aimerai voir la liste des utilisateurs qui ont réalisé le plus d'activité sur ce
> projet. Un top 3 avec leur avatar, nom, et stat sur les tahes réalisé.
>
> comment implémenterai tu cela ? Et a tu des idée d'amélioration pour ces deux features ? /grilling /grill-me

Session de grilling en deux tours : le porteur a répondu « oui à tout » aux deux tours, donc accepté chaque
recommandation, puis « oui, go » au récapitulatif. Décisions : [D-68](../decisions/decision-log.md) (My tasks),
[D-69](../decisions/decision-log.md) (top contributors). Choix de détail : P-36.

## État des lieux (avant)

- Une task a un seul assigné (`assignee_id`, D-08), des dates `start_date` / `due_date`, une colonne de catégorie
  `todo` / `in_progress` / `done`. Pas de priorité, pas de notion de « journée ».
- `task_event` porte déjà le crédit des complétions (`completed` + `credited_user_id`, D-08) et l'activité de chaque
  acteur (D-58) : aucune migration n'est nécessaire.
- Les owners / admins du workspace voient tous les projets (BR-003) sans forcément être dans `project_member`.
- Les tasks d'une version released sont toutes terminées (BR-045) : My tasks ne contient pas de task verrouillée.
- Le modèle de démo donne au visiteur des tasks ouvertes très variables selon le jour d'ancrage (sondé sur 7 jours :
  certains jours, ni retard ni task en cours).

## Questions et réponses

Tour 1 (toutes acceptées) :

| # | Question | Réponse |
|---|---|---|
| Q1 | Périmètre de My tasks | Workspace courant, page `/w/$ws/my-tasks` dans la sidebar |
| Q2 | Tasks « miennes » | Assigné = moi, non supprimées, hors done |
| Q3 | « De la journée » | Groupes calculés depuis l'échéance (pas de « My day » manuel) |
| Q4 | Interaction | Statut modifiable sur place, titre vers la task |
| Q5 | Critère du top | Tasks terminées créditées, puis activité |
| Q6 | Fenêtre du top | 30 jours glissants |
| Q7 | Qui est classé | Personnes avec un accès actuel |
| Q8 | Présentation | Carte sobre « Top contributors » au-dessus de « About » |
| Q9 | Améliorations My tasks | Badge sidebar, ⌘K + `g m`, filtre par projet, section *In progress* |
| Q10 | Améliorations du top | Sparkline par contributeur, ligne « You » |

Tour 2 (toutes acceptées) :

| # | Question | Réponse |
|---|---|---|
| Q11 | Ordre et exclusivité des groupes | Overdue → In progress → Today → Next 7 days → Later → No date, une task une fois |
| Q12 | « This week » | « Next 7 days », glissant |
| Q13 | `start_date` | N'intervient pas dans le groupement |
| Q14 | Éligibles au top | Membres du projet + owners / admins du workspace |
| Q15 | Calculs du top | 30 jours, sparkline par jour du viewer, une complétion par task et par jour, égalités : activité puis nom |
| Q16 | Ligne « You » | Seulement avec au moins 1 task terminée et hors du top |
| Q17 | Badge | *Overdue* + *Today*, pas les tasks seulement en cours ; rafraîchi après chaque changement |
| Q18 | Task passée en done | Reste barrée jusqu'au rechargement, toast, sans Undo |
| Q19 | Démo | Garantir au visiteur des tasks *Overdue*, *Today*, *In progress* |
| Q20 | Organisation | `features/tasks` et `features/activity`, D-68 / D-69, tests, deux commits sur `main` sans push |

## Ce qui est fait

- **My tasks** : `my-tasks.rules.ts` (groupes, tri), `server/my-tasks.ts` (liste + colonnes, compte du badge),
  `my-tasks.functions.ts` (`listMyTasks`, `getMyDueCount`, `workspaceMiddleware`), queries `myTasksQuery` /
  `myDueCountQuery`, route `/_authed/w/$workspace/my-tasks` (`?project=`, skeleton), page `my-tasks-page`,
  entrée « My tasks » de la sidebar avec badge (nombre, point dans le rail), fil d'Ariane, raccourci `g m`
  (+ aide « ? »), entrée ⌘K. `MutationCache` dans `src/router.tsx` : toute mutation invalide `['my-tasks']`.
- **Top contributors** : `rankContributors` et `contributorStart` dans `activity.rules.ts`, `findTopContributors`
  (un `db.batch` de trois requêtes), `getTopContributors`, carte `top-contributors-card`, branchée dans la vue
  d'ensemble et son skeleton. `ActivitySparkline` accepte un libellé (`label`, `hoverLabel`) : la carte de projet
  garde ses textes par défaut.
- **Démo** : `visitorAgenda` sur ORB (todo due J-2, todo due J, en cours due J+3, toujours assignées au visiteur,
  jamais passées à quelqu'un d'autre) ; `DEMO_TEMPLATE_VERSION` = 2, donc le job `deploy` réécrit le modèle.
- **Tests** : `my-tasks.rules.test.ts`, `rankContributors` dans `activity.rules.test.ts`, `g m` dans
  `command.rules.test.ts`, agenda du visiteur sur 4 ancres dans `template-data.test.ts` ; intégration
  `my-tasks.int.test.ts` (périmètre, projets cachés, autre workspace, colonnes, badge et fuseau) et
  `top-contributors.int.test.ts` (accès, doublons du jour, fenêtre, égalités, fuseau, ligne « You »). Fixture
  `task` : `dueDate`, `deletedAt`.

## Choix à valider (P-36)

- **Fenêtre du top en jours du viewer** : 30 jours calendaires dans son fuseau, aujourd'hui compris, et non
  `now() - 30 jours` comme dans ma recommandation de Q15. Raison : le total affiché est alors la somme de la courbe,
  et le reste de l'app compte en jours du viewer (D-23). **Écart à la réponse de Q15, à confirmer.**
- **Badge = tasks ouvertes dues aujourd'hui ou avant, quelle que soit la colonne.** Q17 disait « Overdue + Today, sans
  In progress » ; une task en cours due aujourd'hui est rangée dans *In progress* (Q11) mais elle est due, donc
  comptée. Le badge peut ainsi dépasser la somme des groupes *Overdue* + *Today*. **À confirmer.**
- « Activité » = tasks distinctes touchées sur la fenêtre (et non la somme par jour) ; rangs ordinaux.
- Date en retard en noir et gras, pas en rouge (D-66 : rouge réservé au destructif).
- Sélecteur de projet affiché à partir de 2 projets (ou quand un filtre est actif) ; filtre dans le navigateur.
- 500 tasks au plus sur la page, avec un message au-delà.

## Vérifications

- `pnpm check`, `pnpm typecheck`, `pnpm build` : OK.
- `pnpm test` : 269 tests passent. `pnpm test:integration` (branche `dev`) : 131 tests passent, dont les 7 nouveaux.
- **Non vérifié** : rendu dans un navigateur (parcours, rail, reflow à 320 px, axe), lecteur d'écran, prod. Le
  parcours aurait demandé de réécrire le modèle de démo sur `dev` (`pnpm db:seed-template`), refusé par le
  classifieur de permissions de la session : à faire par le porteur avant ou après le push (le job `deploy`
  réécrira le modèle en prod, version 2).

## Constats en cours de route

- **Intent absent** : `npm exec --no -- intent list` ne trouve pas l'exécutable (ni `pnpm exec intent`). Signalé,
  rien téléchargé (AGENTS.md).
- Le modèle de démo change avec le jour d'ancrage (le tirage dépend des jours de semaine) : une garantie de contenu
  passe par des tasks fixes, pas par le hasard.
- `ActivitySparkline` était liée aux 12 semaines de la carte de projet (libellés) : rendue paramétrable plutôt que
  dupliquée.
