# 2026-11-18 — Profil : sidebar complète et mise en page

## Demande (verbatim)

> lorsque l'on vas sur la page profile, les liens de la sidebar disparaisse , il ne reste que la search et le select
> workspace. Il faut que tout les liens reste affiché.
> De plus j'aimerai revoir le design de la page profile. Je souhaite l'avatar et le nom centré sur la page avec le nom
> en dessous de l'avatar et l'avatar en plus grors.
> La grid doit également être centré sans border sur son container et le select des projets plus petits et discret.

Décision : [D-70](../decisions/decision-log.md). Choix de détail : P-37 (PROPOSED).

## État des lieux (avant)

- `/u/$userId` est hors du layout `_authed/w/$workspace` : `AppShell` y était rendu sans workspace ni projets, donc la
  sidebar n'avait que le sélecteur, Search et le compte (choix du 2026-11-17, D-67).
- Aucun « workspace courant » n'était mémorisé : `/w` redirige vers le premier workspace.
- Le profil : avatar de 40 px et nom sur une ligne, à gauche ; grid dans une carte avec un sélecteur « Show » de taille
  normale.

## Ce qui est fait

- `src/lib/last-workspace-cookie.ts` : cookie `last_workspace`, écrit par le layout du workspace (`useEffect`), lu de
  façon isomorphe comme `sidebar_state`.
- Loader du profil : charge, en parallèle du profil, le workspace mémorisé (`getWorkspace`, `listProjectNav`, badge de
  My tasks) ; si le viewer n'en est plus membre ou sans cookie, le premier workspace. La sidebar a donc Projects,
  My tasks, Settings et les projets. Le fil d'Ariane reste « Profile » (`useShellLocation().onProfile`).
- Page : avatar de 96 px (`UserAvatar` accepte `size` et `fallbackClassName`), nom dessous, « You » sur son propre
  profil, centrés ; grid centrée sans carte, avec son titre et un sélecteur de 28 px sans bordure au-dessus, à la
  largeur de la grid ; carte « Time zone » centrée (48rem au plus).

## Vérifications

- `pnpm check`, `pnpm typecheck`, `pnpm test` (269 tests), `pnpm build` : OK.
- Navigateur : **non fait** dans cette session (rendu, rail replié, 320 px et axe à revoir avant push).

## Constats

- Intent toujours absent (`npm exec --no -- intent list` : « could not determine executable to run »).
- ⌘K ne connaît toujours pas de workspace sur le profil (il suit les matches de route, D-64) : hors demande, inchangé.

## Second tour : cards, série et types (grilling)

### Demande (verbatim)

> Ok, déplace le select des projets en dessous la grid à l'opossé de la légendes.
> Retire le text "0 tasks completed in the last year Credited to the assignee.", a la place ajoute deux card en dessous
> la grid :
> -1 card avec le nombre de tastk complété ( tasks completed in the last year Credited to the assignee) le chiffre
> change en fonction du select des projets.
> -1 card qui dit le nombre de jours d'affilé que le'utilisateur à complété des task
> En dessous des cards j'aimerai un chart qui montre le type de task que l'utilisateur fait le plus (feat, fix,ect),
> j'imaginait un radial chart ou un radar chart, a voir ce qui rend le mieux
>
> /grilling

### Faits relevés avant les questions

- 6 types (`task_type`) ; `task_event` ne porte pas le type : jointure sur `task`, sans type pour une task purgée.
- Aucune lib de charts : grid, sparkline et Gantt faits main en SVG.
- Les jours de la grid sont déjà chargés : la série se calcule sans requête.

### Questions et réponses

Un tour, réponse « oui à tout » (toutes les recommandations), puis « ok implémente tout » au récapitulatif.

| # | Question | Réponse |
|---|---|---|
| Q1 | Place du select, titre | Sous la grid à gauche, légende à droite ; titre `sr-only` seulement |
| Q2 | Portée du select | Grid, cards et chart |
| Q3 | Card du total | Total, « completed in the last year. Credited to the assignee. », mention de visibilité chez les autres |
| Q4 | Série | En cours + « Longest », aujourd'hui ne casse pas la série, fuseau du viewer |
| Q5 | Disposition des cards | Côte à côte à la largeur de la grid, empilées sur mobile |
| Q6 | Chart | Radar avec le nombre à chaque axe |
| Q7 | Type de quelle task | Type actuel, tasks purgées exclues, sans migration |
| Q8 | Style | Monochrome, glyphes |
| Q9 | Contenant | Card « Completed by type » : radar + liste (nombre, %) |
| Q10 | Implémentation | SVG maison, requête dans le `db.batch`, série en règle pure |
| Q11 | États vides | 0 partout ; radar vide avec message ; filtre inconnu : message seul |

→ [D-71](../decisions/decision-log.md), BR-170, BR-171 ; détails P-38.

### Ce qui est fait

- `streaksOf` (`activity.rules.ts`) et `fillTypeCounts` (`profile.rules.ts`), testés unitairement.
- `userTypesQuery` (`activity/server/activity.ts`) dans le `db.batch` de `findProfile`, qui renvoie `streaks` et
  `types`. Test d'intégration (crédit, une fois par task et par jour, task purgée exclue, filtre projet). La fixture
  `task` accepte un `type`.
- `ContributionGrid` accepte `controls` (à gauche de la légende) ; `taskTypeIcons` exporté de `task-badges.tsx`.
- `TaskTypeBreakdown` (radar + liste, survol partagé) et `StatCard` dans la page profil.

### Vérifications

- `pnpm check`, `pnpm typecheck`, `pnpm test` (276 tests), `pnpm build`, test d'intégration du profil (7 tests) : OK.
- Navigateur : **non fait** (aucun outil de navigateur dans la session) : rendu du radar et des libellés à 320 px,
  survol et axe à revoir avant push.
