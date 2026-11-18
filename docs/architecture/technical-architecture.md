# Architecture technique

> Statuts : voir [../INDEX.md](../INDEX.md#statuts-utilisés-partout). Schéma de données :
> [data-model.md](data-model.md). Justifications : [../decisions/decision-log.md](../decisions/decision-log.md).
>
> ⚠️ La majorité des choix d'implémentation ci-dessous sont **PROPOSED**. Ils font partie du plan approuvé
> globalement le 2026-11-14, mais n'ont pas été validés individuellement.

## 1. Contraintes de stack (brief initial) — VALIDATED

| Technologie | Statut dans le brief |
|---|---|
| TanStack Start **déployé sur Cloudflare** | **non optionnel** |
| Better-auth | **non optionnel** |
| PostgreSQL avec **Neon** | **non optionnel** |
| TailwindCSS + shadcn/ui | listé (pas marqué « non optionnel ») |
| Zod (validation) | listé |
| TypeScript | listé |
| DrizzleORM | listé |
| pnpm | listé |

> Seuls les trois premiers éléments ont été marqués « non optionnel » par le porteur. Les autres sont des choix
> exprimés, mais n'ont pas été déclarés intangibles.

Contraintes transverses (VALIDATED) : coût minimal (plan Workers **Free**, Workers Paid REJECTED à Q4), objectifs
« optimisé, rapide, sécurisé, bonnes pratiques ».

## 2. État du repo au 2026-11-14 (constats, commit `c2ede62 chore: init project`)

Faits observés en lisant les fichiers. Ce ne sont pas des décisions.

| Constat | Fichier(s) | Conséquence proposée |
|---|---|---|
| Le repo utilise **npm** (`package-lock.json`, pas de `pnpm-lock.yaml`) alors que la stack demande pnpm. Le README décrit les commandes npm du template. | `package-lock.json`, `README.md` | Migrer vers pnpm (P-02). Conflit C-04. |
| `package.json` contient déjà un bloc `pnpm.onlyBuiltDependencies` et un champ `"intent": { "skills": ["*"] }`. | `package.json` | — |
| **Deux clients DB concurrents** : `src/db.ts` (`@neondatabase/serverless`, client HTTP, inutilisé) et `src/db/index.ts` (`drizzle-orm/node-postgres` + `pg`, client global au module). | `src/db.ts`, `src/db/index.ts` | Un seul client `drizzle-orm/neon-http` (P-01). Justification H-08. |
| **Better-auth sans adapter DB** : `betterAuth({ emailAndPassword: { enabled: true }, plugins: [tanstackStartCookies()] })`. Aucun utilisateur n'est enregistré. | `src/lib/auth.ts` | Ajouter `drizzleAdapter` + plugins (§5). |
| `vite-plugin-neon-new` crée une base **jetable** (Neon Launchpad) et la remplit avec `db/init.sql` (todos). | `neon-vite-plugin.ts`, `vite.config.ts`, `db/init.sql` | À retirer (P-02) : le porteur a sa propre base Neon. |
| Schéma de démo `todos` uniquement. | `src/db/schema.ts` | À remplacer (data-model.md). |
| `drizzle-kit` est dans `dependencies` au lieu de `devDependencies`. | `package.json` | P-02. |
| `wrangler.jsonc` : `name: "tanstack-start-app"`, `compatibility_date: "2025-09-02"`, `nodejs_compat`, `main: "@tanstack/react-start/server-entry"`. | `wrangler.jsonc` | Renommer en `taskr`, ajouter un cron et un point d'entrée custom (P-02, P-15). |
| Router : `defaultPreload: 'intent'`, `defaultPreloadStaleTime: 0`, `scrollRestoration: true`. | `src/router.tsx` | Compatible avec TanStack Query (P-03). |
| La route `/api/auth/$` délègue GET / POST à `auth.handler`. | `src/routes/api/auth/$.ts` | À conserver. |
| `.cursorrules` : installer les composants shadcn avec `pnpm dlx shadcn@latest add <comp>`. | `.cursorrules` | À respecter. |
| **L'outil `intent` exigé par `AGENTS.md` n'est pas installé** : `npm exec --no -- intent list` → `npm error could not determine executable to run`. | `AGENTS.md` | Dépendance manquante à signaler (C-13, O-24). |
| Il n'existe pas de `CLAUDE.md`. `AGENTS.md` sert d'instructions d'agent. | — | Pointeur vers `docs/INDEX.md` ajouté dans `AGENTS.md`. |
| Skills d'agent installés : `.claude/skills/grill-me` (source `mattpocock/skills`, via `skills-lock.json`) et `.claude/skills/grilling`. Leurs fichiers `agents/openai.yaml` sont des métadonnées **OpenAI Codex**, ignorées par Claude Code. | `.claude/skills/*`, `skills-lock.json` | — |

## 2 bis. État du repo après la phase 0 (2026-11-14, D-33)

| Changement | Fichier(s) |
|---|---|
| pnpm 12 : `pnpm-lock.yaml` importé depuis `package-lock.json` (supprimé), `packageManager: pnpm@12.18.0`. Les builds autorisés passent de `package.json → pnpm.onlyBuiltDependencies` (plus lu par pnpm 12) à `pnpm-workspace.yaml → allowBuilds`. Champ npm `overrides` retiré. | `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` |
| Client DB unique : `drizzle({ client: neon(DATABASE_URL), schema })` via `drizzle-orm/neon-http`, erreur explicite si `DATABASE_URL` manque. Schéma vide (plus de `todos`). | `src/db/index.ts`, `src/db/schema.ts` |
| Supprimés : `src/db.ts`, `neon-vite-plugin.ts`, `db/init.sql`, `public/drizzle.svg` (asset du template, inutilisé), deps `pg`, `@types/pg`, `vite-plugin-neon-new`. | — |
| `drizzle-kit` en devDependencies. Script `db:push` retiré (D-31 / R-31a), et aussi `db:pull`. | `package.json` |
| Ajoutés : `zod`, `drizzle-zod` ; en dev : `@biomejs/biome`, `vitest`. | `package.json` |
| Biome 2 (lint + format ; quotes simples, sans point-virgule ; **Markdown exclu**). `.gitattributes` force LF pour que Biome donne le même résultat sous Windows et en CI. | `biome.json`, `.gitattributes` |
| Vitest dans une config séparée (Node, sans les plugins Cloudflare / Start), `passWithNoTests` tant qu'il n'y a pas de tests. | `vitest.config.ts` |
| Scripts : `check`, `check:fix`, `typecheck`, `test`, `test:watch` ; `deploy` passe par pnpm. | `package.json` |
| CI GitHub Actions (push sur `main` et PR) : install figé, `check`, `typecheck`, `test`, `build`. Node 24. | `.github/workflows/ci.yml` |
| `wrangler.jsonc` : `name: taskr`. Titre HTML « Taskr ». README réécrit pour Taskr. `.env.example` : `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`. | — |
| Corrections relevées par les nouveaux outils : erreur `tsc` préexistante dans `drizzle.config.ts` (`url` possiblement `undefined`) ; lint CSS (ordre des `@import`, `background-color` écrasé par `background`) ; `type="button"`. | `drizzle.config.ts`, `src/styles.css`, `src/integrations/better-auth/header-user.tsx` |

Reporté (D-33) : `drizzleAdapter` → phase 1 ; cron + `src/server.ts` → phase 9 ; Playwright → phase 10 ; libs front →
phase qui les utilise. Non fait : `intent` (C-13, O-24).

## 2 ter. État du repo après la phase 1 (2026-11-14, D-39)

| Changement | Fichier(s) |
|---|---|
| Better Auth branché sur Drizzle (`drizzleAdapter`, provider `pg`), plugins `organization`, `captcha` (Turnstile sur `/sign-up/email`), `tanstackStartCookies` ; rate limit en base ; IP lue dans `cf-connecting-ip`. | `src/lib/auth.ts` |
| Hash PBKDF2-SHA256 WebCrypto, format `pbkdf2$<iter>$<salt>$<hash>`, 10 000 itérations, comparaison à temps constant (D-11, D-38). Tests unitaires. | `src/lib/password.ts`, `src/lib/password.test.ts` |
| Tables Better Auth écrites à la main d'après `getAuthTables` (la CLI Better Auth n'a pas pu être lancée) : colonnes snake_case, `timestamptz`, index sur les FK, unicité `member (organization_id, user_id)`. Première migration. | `src/db/auth-schema.ts`, `src/db/schema.ts`, `drizzle/0000_auth.sql` |
| Session côté serveur (`readSession` via `createServerOnlyFn`, `authMiddleware`) et server functions : `getCurrentUser`, `getTurnstileSiteKey`, `listMyWorkspaces`, `getWorkspace` (404 si absent ou non membre), `getInvitationDetails`. | `src/lib/session.ts`, `src/lib/workspace.functions.ts` |
| Règles partagées : schémas Zod du nom / slug de workspace, `slugify`, `canManageWorkspace` (D-37), `parseInvitationId`, `safeRedirect` (pas d'open redirect). Tests unitaires. | `src/lib/workspace.ts`, `src/lib/workspace.test.ts` |
| Routes : `/`, `/sign-up`, `/sign-in`, `/invite/$id`, layout `_authed` (garde de navigation), `/onboarding`, `/w`, `/w/$workspace`, `/w/$workspace/settings`. | `src/routes/**` |
| UI : composants shadcn `button`, `input`, `label`, `card` (dépendance `radix-ui`) ; widget Turnstile maison (sans dépendance) ; en-tête avec sélecteur de workspace. Composant `header-user.tsx` du template supprimé. | `src/components/**` |
| Variables : `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` (clés de test Cloudflare en local). | `.env.example` |

Constats : la CLI shadcn a résolu l'alias `#/lib/utils` en un paquet npm `cn` (retiré, imports corrigés). La CLI
Better Auth est maintenant le paquet npm `auth` ; son téléchargement a été bloqué par l'outil de l'agent, d'où le
schéma écrit à la main. Bundle du Worker : 714 Kio gzip (H-16).

## 2 quater. État du repo après la réorganisation du code (2026-11-14, D-40)

| Changement | Fichier(s) |
|---|---|
| `src/db/` → `src/server/db/` (`client.ts`, `schema/index.ts`, `schema/auth.ts`) ; `drizzle.config.ts` pointe sur le nouveau schéma (`db:generate` : aucune migration). | `src/server/db/**`, `drizzle.config.ts` |
| `src/lib/{auth,session,password}.ts` → `src/server/auth/` ; `authMiddleware` sorti de `session.ts` vers `features/auth/auth.middleware.ts` (un middleware est isomorphe). | `src/server/auth/**`, `src/features/auth/auth.middleware.ts` |
| `src/lib/workspace.ts` découpé en `workspace.schemas.ts`, `workspace.rules.ts` et `features/auth/redirect.ts` ; tests répartis (43 tests, inchangés). | `src/features/**` |
| `getCurrentUser`, `getTurnstileSiteKey` déplacés de `workspace.functions.ts` vers `features/auth/auth.functions.ts`. | `src/features/auth/auth.functions.ts` |
| UI sortie des routes vers des composants `…Page` dans les features ; `FormError` → `src/components/form-error.tsx`. | `src/routes/**`, `src/features/**/components/**` |
| Import protection de Start (`**/*.server.*`, `**/server/**` refusés côté client) et règles Biome `noRestrictedImports` par dossier. Les deux ont été testées avec un import interdit ajouté exprès, puis retiré. | `vite.config.ts`, `biome.json` |

## 2 quinquies. État du repo après la phase 2 (2026-11-15, D-49)

| Changement | Fichier(s) |
|---|---|
| Tables du domaine : `project`, `project_member` (sur `member.id`, D-41), `task_status`, `version` (nom généré, D-46), `tag`, `task`, `task_tag`, `subtask`, `comment`, `task_event`. Enums `project_role`, `status_category`, `version_status`, `task_type`, `task_event_type`. Clés d'ordre en `text COLLATE "C"`. | `src/server/db/schema/{columns,project,task,activity}.ts`, `drizzle/0001_domain.sql` |
| Triggers de désassignation (D-42) | `drizzle/0002_access_triggers.sql` |
| `can(role, action)`, `effectiveProjectRole`, `canDelete`, `assertCan` / `ForbiddenError` (matrice D-17, une seule fois) | `src/features/projects/project.rules.ts` (+ test) |
| `projectRefSchema` (`{ workspace, project }`, objet « loose » : le reste de l'entrée passe au validateur de la server function) | `src/features/projects/project.schemas.ts` |
| `resolveProjectAccess` : session + workspace + projet + rôle effectif en **une** requête ; `ProjectContext` (D-48) | `src/features/projects/server/project-access.ts` (+ test d'intégration) |
| `projectMiddleware` (D-25) : 404 sans accès, `context.project` ensuite ; `getProject`, première server function qui l'utilise | `src/features/projects/project.{middleware,functions}.ts` |
| Tests d'intégration sur la branche Neon `dev` : `pnpm test:integration` (config séparée ; `pnpm test` et la CI restent sans base). Données créées puis supprimées par `createFixtures()`. | `vitest.integration.config.ts`, `vitest.integration.setup.ts`, `src/server/db/fixtures.ts`, `src/**/*.int.test.ts` |

Bundle du Worker : 763 Kio gzip (`wrangler deploy --dry-run`, contre 714 Kio en phase 1).

## 2 sexies. État du repo après la phase 3 (2026-11-15, D-50, D-51)

| Changement | Fichier(s) |
|---|---|
| `workspaceMiddleware` + `resolveWorkspaceAccess` (membre du workspace de l'URL, 404 sinon) | `src/features/workspaces/workspace.middleware.ts`, `src/features/workspaces/server/workspace-access.ts` |
| Projets : `listProjects`, `createProject` (projet + 5 colonnes en un `db.batch`), `updateProject`, `deleteProject` (D-50), `getProject` étendu (description, dernière release) ; `ProjectAccess.workspaceRole` | `src/features/projects/project.functions.ts`, `server/projects.ts`, `server/project-access.ts` |
| Membres du projet : `listProjectMembers`, `setProjectMember` (upsert), `removeProjectMember` | `src/features/projects/server/project-members.ts` |
| Nouveaux domaines : `statuses/` (colonnes : création, modification, ordre, suppression avec transfert), `tags/`, `versions/` (planned : création, renommage, suppression) | `src/features/{statuses,tags,versions}/**` |
| Règles pures + tests : `suggestProjectKey`, `canCreateProject`, `canDeleteProject`, semver (`parseSemver`, `compareSemver`, `latestRelease`, `nextPlanned`), `transferTargets`, `neighborsAfterStep` | `*.rules.ts`, `*.test.ts` |
| Résultat d'action attendu (`{ ok: false, error }`, message pour l'utilisateur) vs erreur levée (message générique côté UI) ; hook `useAction` (pending, erreur, `router.invalidate()`) | `src/lib/action-result.ts`, `src/lib/use-action.ts` |
| Palette de couleurs (colonnes, tags), `ColorDot`, `ColorPicker`, `NativeSelect` ; shadcn `textarea` | `src/lib/colors.ts`, `src/components/**` |
| Codes d'erreur Postgres à travers `DrizzleQueryError` (`isUniqueViolation`, `isForeignKeyViolation`) | `src/server/db/errors.ts` |
| Routes : `/w/$ws` (liste + création), `/w/$ws/p/$KEY` (layout + vue d'ensemble), `/versions`, `/settings` (P-06 en partie, D-50) | `src/routes/_authed/w/$workspace/**` |
| Dépendance : `fractional-indexing` 4.0.0 (D-50) | `package.json` |
| Tests d'intégration : projets, membres, colonnes (dont transfert atomique), versions, tags | `src/features/**/server/*.int.test.ts` |

Constats : voir [../history/2026-11-15-phase-3.md](../history/2026-11-15-phase-3.md) (sous-requêtes corrélées de
Drizzle, CLI shadcn). Bundle du Worker : 790 Kio gzip (contre 763 Kio en phase 2).

## 2 septies. État du repo après la phase 4 (2026-11-15, D-52, D-53)

| Changement | Fichier(s) |
|---|---|
| TanStack Query : un `QueryClient` par routeur (donc par requête SSR), `setupRouterSsrQueryIntegration`, contexte du routeur `{ queryClient }`, `defaultPreloadStaleTime: 0` (D-52) | `src/router.tsx`, `src/routes/__root.tsx` |
| Domaine `tasks/` : règles pures (`diffTask`, `completionChange`, `describeTaskEvent`, verrou, plafonds), schémas Zod (création, modification, filtres d'URL), server functions (tasks, sub-tasks, commentaires), `queryOptions` | `src/features/tasks/*.ts` (+ tests) |
| Code serveur : liste filtrée, détail + historique, création (`db.batch` avec `task_seq`), modification (un événement par champ, garde « task modifiable » dans chaque écriture), soft delete / restauration, sub-tasks et commentaires plafonnés | `src/features/tasks/server/{tasks,subtasks,comments,task-guards}.ts` (+ test d'intégration) |
| UI : vue liste (TanStack Table v9 : tri ; groupement par statut / version ; statut et assigné modifiables), filtres, création, détail en Sheet et en page, description Markdown, sub-tasks, commentaires (envoi optimiste, polling 5 s), historique | `src/features/tasks/components/**` |
| Routes : `/w/$ws/p/$KEY/tasks` (`validateSearch`, `loaderDeps`, Sheet `?task=`) et `/w/$ws/p/$KEY/tasks/$number` ; onglet « Tasks » | `src/routes/_authed/w/$workspace/p/$project/tasks/**` |
| Composants génériques : `Markdown` (sans HTML brut, D-19), `MarkdownEditor` (écriture / aperçu), `Toaster` / `toast` (« Undo »), `DateTime` ; shadcn `sheet` | `src/components/**` |
| `useQueryAction` : pendant de `useAction` pour les pages en TanStack Query (erreur attendue vs levée, invalidation des requêtes) | `src/lib/use-query-action.ts` |
| Dépendances : `@tanstack/react-query` 5.107.1, `@tanstack/react-router-ssr-query` 1.167.3, `@tanstack/react-table` 9.3.1, `react-markdown` 10.1.0 | `package.json` |

Constats : voir [../history/2026-11-15-phase-4.md](../history/2026-11-15-phase-4.md) (TanStack Table v9, CSRF des server
functions, garde des écritures). Bundle du Worker : 987 Kio gzip (contre 790 Kio en phase 3).

## 2 octies. État du repo après la phase 5 (2026-11-15, D-54, D-55)

| Changement | Fichier(s) |
|---|---|
| Règles pures du board : `columnItems`, `columnOf`, `moveToColumn`, `reorderInColumn`, `placeOf`, `isSamePlace`, `stepMove`, `moveToEnd`, `applyMove` (mise à jour optimiste), limites par colonne (100, 2 000 au plus) | `src/features/tasks/kanban.rules.ts` (+ test) |
| Schémas : `boardSchema` (filtres + `limits`), `moveTaskSchema` (une task n'est pas son propre voisin), `taskViews` (`list`, `kanban`) | `src/features/tasks/task.schemas.ts` |
| Serveur : `findBoard` (CTE `row_number()` / `count(*) over (partition by status_id)`, une requête), `moveTask` (clé entre les voisins, sinon fin de colonne ; événements au changement de colonne), `filterConditions` partagé par la liste et le board, `completionUpdate` partagé avec `editTask` | `src/features/tasks/server/tasks.ts` (+ test d'intégration) |
| Server functions `getBoard`, `moveTask` ; `boardQuery` et clés `taskKeys.boards` / `board` | `src/features/tasks/task.{functions,queries}.ts` |
| UI : `KanbanBoard` (`DndContext` à id fixe, capteurs souris / tactile / clavier, annonces, `DragOverlay`), `KanbanColumn` (zone de dépôt, « + », « Load more »), `SortableTaskCard` / `TaskCard` (poignée clavier, menu de déplacement), `useMoveTask` (optimiste, retour en arrière, invalidation après le dernier déplacement) | `src/features/tasks/components/kanban/**` |
| Sélecteur de vue List / Board, liste dans son propre composant (le board ne la charge pas), création avec une colonne présélectionnée (dans la Sheet du détail depuis le 2026-11-16) ; loader de `/tasks` selon la vue | `src/features/tasks/components/{tasks-page,create-task-form}.tsx`, `src/routes/_authed/w/$workspace/p/$project/tasks/index.tsx` |
| Composant `UserAvatar` (initiales) ; shadcn `avatar` | `src/components/user-avatar.tsx`, `src/components/ui/avatar.tsx` |
| Dépendances : `@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0, `@dnd-kit/utilities` 3.2.2 | `package.json` |

Constats : voir [../history/2026-11-15-phase-5.md](../history/2026-11-15-phase-5.md). Bundle du Worker : 1 017 Kio gzip
(contre 987 Kio en phase 4).

## 2 nonies. État du repo après la phase 6 (2026-11-15, D-56, D-57)

| Changement | Fichier(s) |
|---|---|
| Colonne `version.notes` (Markdown, D-56) ; migration appliquée sur la branche `dev` | `src/server/db/schema/project.ts`, `drizzle/0003_release_notes.sql` |
| Release (`db.batch` : UPDATE gardé de la version + CTE qui déplace les tasks non terminées et écrit `version_changed`), aperçu de release, dé-publication, notes ; `findVersions` compte aussi les tasks terminées | `src/features/versions/server/versions.ts` (+ `release.int.test.ts`) |
| Server functions `getReleasePreview`, `releaseVersion`, `unreleaseVersion`, `updateVersionNotes` ; règles `releaseTargets`, `defaultReleaseTarget` ; schémas de release et de notes | `src/features/versions/version.{functions,rules,schemas}.ts` (+ tests) |
| UI des versions : fenêtre de release (tasks non terminées, cible, notes), « Unrelease », éditeur de notes, progression « n/m done » | `src/features/versions/components/{versions-page,release-dialog,version-notes-form}.tsx` |
| Nouveau domaine `changelog/` : règles pures (`buildChangelog`, mapping D-13, URL publique, `Cache-Control`), lecture en un `db.batch`, `getChangelog`, `getPublicChangelog` (sans session, 404 sinon), `setChangelogPublic` | `src/features/changelog/**` (+ tests unitaires et d'intégration) |
| Pages : changelog privé (onglet « Changelog »), changelog public (SSR, `headers` de la route, meta SEO / Open Graph), carte « Public changelog » dans les réglages ; `getProject` renvoie `changelogPublic` | `src/routes/_authed/w/$workspace/p/$project/changelog.tsx`, `src/routes/changelog.$workspace.$project.tsx`, `src/features/projects/**` |
| shadcn `dialog`, `switch` | `src/components/ui/{dialog,switch}.tsx` |

Constats : voir [../history/2026-11-15-phase-6.md](../history/2026-11-15-phase-6.md). Bundle du Worker : 1 034 Kio gzip
(contre 1 017 Kio en phase 5).

## 2 decies. État du repo après la phase 7 (2026-11-15, D-58, D-59)

| Changement | Fichier(s) |
|---|---|
| Colonne `user.timezone` (D-23), dans les `additionalFields` de Better Auth (lue dans la session, `input: false`) ; migration appliquée sur la branche `dev` | `src/server/db/schema/auth.ts`, `src/server/auth/auth.ts`, `drizzle/0004_user_timezone.sql` |
| Nouveau domaine `activity/` : règles pures (jours `YYYY-MM-DD`, `todayIn`, fenêtre de 53 semaines, niveaux par quartiles, mise en page de la grid), requêtes des grids projet et user, `getProjectActivity`, composant `ContributionGrid` (SVG, grille ARIA navigable aux flèches, légende, info-bulle) | `src/features/activity/**` (+ tests unitaires et d'intégration) |
| Nouveau domaine `stats/` : `findProjectStats` (statut, type, retard, vélocité en un `db.batch`), `getProjectStats`, règles de vélocité, cartes de la vue d'ensemble | `src/features/stats/**` (+ tests) |
| Nouveau domaine `profile/` : `getProfile` (visibilité D-58, filtres, grid user en un `db.batch`), `updateMyTimeZone` (contrôle `pg_timezone_names`), page profil, carte « Time zone », `TimeZoneSync` (détection au premier passage) | `src/features/profile/**` (+ tests) |
| `viewerProjectIds` / `viewerProjectList` : projets visibles d'un utilisateur, jumeau SQL de `effectiveProjectRole` ; `workspaceManagerRoles` partagé avec `canManageWorkspace` | `src/features/projects/server/project-access.ts`, `src/features/workspaces/workspace.rules.ts` |
| Vue d'ensemble du projet : progression de la version courante, grid, 4 blocs de stats, barres par version, liens vers les profils de l'équipe ; `VersionProgress` sorti de la page des versions | `src/features/projects/components/project-overview-page.tsx`, `src/features/versions/components/version-progress.tsx` |
| Routes : `/u/$userId?workspace=&project=` (profil) ; layout `_authed` avec `TimeZoneSync` ; loader de la vue d'ensemble (4 server functions en parallèle) | `src/routes/_authed.tsx`, `src/routes/_authed/u/$userId.tsx`, `src/routes/_authed/w/$workspace/p/$project/index.tsx` |
| En-tête : nom de l'utilisateur → son profil ; sans workspace courant (profil), lien « Workspaces » | `src/features/workspaces/components/app-header.tsx` |
| Fixture `event()` (événements antidatés) | `src/server/db/fixtures.ts` |

Constats : voir [../history/2026-11-15-phase-7.md](../history/2026-11-15-phase-7.md). Bundle du Worker : 1 048 Kio gzip
(contre 1 034 Kio en phase 6), sans nouvelle dépendance.

## 2 undecies. État du repo après la phase 8 (2026-11-15, D-60, D-61)

| Changement | Fichier(s) |
|---|---|
| Colonne `version.target_date`, contrainte `task_dates_check` (start ≤ due) précédée d'un échange des dates inversées ; migration appliquée sur la branche `dev` | `src/server/db/schema/{project,task}.ts`, `drizzle/0005_gantt.sql` |
| Helpers de jours (`YYYY-MM-DD`) sortis de `activity.rules.ts` vers `src/lib/days.ts` (+ `daysBetween`, `addMonths`, formats), importés par activity, stats, profile et le Gantt | `src/lib/days.ts` (+ test) |
| Règles pures du Gantt : forme d'une task (barre, barre ouverte, losange), plage et échelle de la frise, graduations, géométrie, glisser (`draggedDates`), description des dates, retard, jalons | `src/features/tasks/gantt.rules.ts` (+ test) |
| `datesInOrder` (BR-066) : Zod (création, modification), serveur (`editTask`, contre la date enregistrée) | `src/features/tasks/task.{rules,schemas}.ts`, `server/tasks.ts` |
| Serveur : `findGantt` (`db.batch` : tasks datées, non planifiées avec total, versions avec jour de release dans le fuseau du viewer) ; `filterConditions` et `listColumns` exportés de `tasks.ts` ; server function `getGantt`, `ganttQuery`, clés `taskKeys.gantts` / `gantt` | `src/features/tasks/server/gantt.ts` (+ test d'intégration), `task.{functions,queries}.ts` |
| UI : `GanttView` (chargée en `lazy`), `GanttChart` (frise, en-tête, jalons, aujourd'hui, zoom, légende), `GanttBar` (pointer events, clavier, annonces), `useScheduleTask` (optimiste, via `updateTask`) ; vue « Gantt » dans le sélecteur ; `?view=gantt&zoom=` | `src/features/tasks/components/gantt/**`, `components/tasks-page.tsx`, route `tasks/index.tsx` |
| Versions : `updateVersionTargetDate` (admin, version planned), formulaire « Target date », date cible affichée | `src/features/versions/**` |
| Détail d'une task : `min` / `max` sur les champs Start / Due | `src/features/tasks/components/task-properties.tsx` |

Constats : voir [../history/2026-11-15-phase-8.md](../history/2026-11-15-phase-8.md). Bundle du Worker : 1 056 Kio gzip
(contre 1 048 Kio en phase 7), sans nouvelle dépendance ; chunk client du Gantt : 5 Kio gzip.

## 2 duodecies. État du repo après la phase 9 (2026-11-15, D-62, D-63)

| Changement | Fichier(s) |
|---|---|
| Colonnes `user.is_anonymous` (plugin `anonymous`) et `user.is_bot` (D-24), index partiel pour la purge ; tables `demo_template` et `demo_sandbox` ; **clé étrangère de `task_event.task_id` supprimée** (P-09 → D-62) ; migrations appliquées sur la branche `dev` | `src/server/db/schema/{auth,activity,demo}.ts`, `drizzle/0006_demo.sql` |
| Fonctions SQL de la démo : `clone_demo_workspace(user_id, max)` (plafond, copie, remappage des ids et des `payload`, décalage des dates) ; trigger `BEFORE DELETE` sur `user` qui supprime les sandboxes du visiteur | `drizzle/0007_demo_functions.sql` (écrite à la main) |
| Nouveau domaine `demo/` : règles (plafond, durée de vie, temps restant), schéma du jeton, générateur déterministe du modèle (pur, testé), écriture du modèle, clonage, `startDemo` (Turnstile → `auth.api.signInAnonymous` → clonage), composants `TryDemo`, `DemoBanner`, `EndDemoButton`, `DemoExitNotice`, `DemoGonePage` | `src/features/demo/**` (+ tests unitaires et d'intégration) |
| Script `pnpm db:seed-template` (réécrit le modèle seulement si la version du générateur change) ; étape du job `deploy` après les migrations | `scripts/seed-demo-template.ts`, `package.json`, `.github/workflows/ci.yml` |
| Better Auth : plugin `anonymous` (nom « Demo visitor »), `captcha` aussi sur `/sign-in/anonymous`, création de workspace refusée à un visiteur ; vérification Turnstile côté serveur pour la démo ; `anonymousClient` | `src/server/auth/{auth,turnstile}.ts`, `src/features/auth/auth-client.ts` |
| Entrée du Worker `src/server.ts` (`fetch` de Start + `scheduled`), purge horaire (`purgeExpired` : visiteurs de plus de 24 h, tasks supprimées depuis plus de 30 j, invitations expirées), Cron Trigger `0 * * * *` | `src/server.ts`, `src/server/cron/purge.ts` (+ test d'intégration), `wrangler.jsonc` |
| UI : bouton « Try the demo » sur la landing (« Back to the demo » pour un visiteur), bandeau de démo dans le layout `_authed`, « End demo » à la place de « Sign out », avertissement sur `/sign-in` et `/sign-up` (accessibles à un visiteur), page dédiée à l'onboarding d'un visiteur sans sandbox ; `getCurrentUser` renvoie `isAnonymous` et `createdAt` | `src/routes/{index,_authed,sign-in,sign-up}.tsx`, `src/routes/_authed/onboarding.tsx`, `src/features/{landing,auth,workspaces}/**` |

Constats : voir [../history/2026-11-15-phase-9.md](../history/2026-11-15-phase-9.md). Bundle du Worker : 1 065 Kio gzip
(contre 1 056 Kio en phase 8), sans nouvelle dépendance ; le générateur du modèle n'est pas dans le Worker.

## 2 terdecies. État du repo après la phase 10, en partie (2026-11-16, D-64, D-65)

Périmètre : ⌘K, raccourcis et accessibilité. **Reportés** (D-65) : e2e Playwright et previews par PR (C-15).

| Changement | Fichier(s) |
|---|---|
| Nouveau domaine `command/` : règles pures (lecture de la requête `ORB-42` / `42` / `#42`, échappement ILIKE, filtre des pages, table des raccourcis, résolution d'une touche), schéma, server function `searchTasks` (workspace middleware), requête de recherche (projets visibles, tasks vivantes, 20 au plus) | `src/features/command/command.{rules,schemas,functions}.ts`, `server/search.ts` (+ tests unitaires et d'intégration) |
| Palette (`cmdk` 1.1.1 via shadcn, `vimBindings` coupés), fenêtre d'aide, écoute globale des raccourcis, état ouvert / fermé partagé (store de module) | `src/features/command/components/{command-palette,shortcuts-help,command-center,command-store}` , `src/components/ui/command.tsx` |
| Montage dans le layout `_authed` (contexte : workspace et projet par les matches, recherche de `/tasks` par la location) ; bouton « Search » dans l'en-tête | `src/routes/_authed.tsx`, `src/features/workspaces/components/app-header.tsx` |
| `?new` dans les recherches de `/tasks` : ouvre le formulaire de création, retiré à la fermeture | `src/features/tasks/task.schemas.ts`, `components/tasks-page.tsx` |
| Accessibilité transverse (§7.10) : lien d'évitement et annonce des changements de page, `id="main"` sur chaque `<main>`, focus visible, couleur des liens dans la couche `base`, `--muted-foreground` plus foncé, mouvements réduits, toasts en pause, titres de page, reflow à 320 px (en-tête, vue d'ensemble, barre des tasks) | `src/components/{route-announcer,kbd,toast,color-picker}.tsx`, `src/styles.css`, `src/routes/**`, `src/features/{projects,tasks,landing,auth,changelog}/**` |
| `projects/server/projects.ts` : condition `visibleProjectsOf(ws)` partagée par la liste des projets et la recherche | `src/features/projects/server/projects.ts` |

Constats : voir [../history/2026-11-16-phase-10.md](../history/2026-11-16-phase-10.md). Bundle du Worker : 1 080 Kio
gzip (contre 1 065 Kio en phase 9 ; `cmdk`).

## 3. Runtime Cloudflare : contraintes et hypothèses

| Sujet | Contenu | Statut |
|---|---|---|
| Plan | Workers **Free** | VALIDATED (coût) |
| CPU | 10 ms CPU par requête sur le plan Free. Cela conditionne le hash des mots de passe, le SSR et le seed de la démo. | HYPOTHESIS H-01 |
| Bundle | ≤ 3 Mo compressé (plan Free) | HYPOTHESIS H-16 |
| Connexions DB | Réutiliser une connexion TCP d'une requête à l'autre est interdit sur Workers | HYPOTHESIS H-08 |
| Cache | Le Cache API est local à chaque datacenter et inopérant sur `*.workers.dev` | HYPOTHESIS H-11 |
| Cron | Cron Triggers gratuits ; TanStack Start permet un point d'entrée exportant `fetch` + `scheduled` | HYPOTHESIS H-15 (point d'entrée vérifié en phase 9) |
| Observabilité | Suivi du CPU time via Workers Observability | PROPOSED (P-23) |

## 4. Accès aux données

| Élément | Statut | Réf. |
|---|---|---|
| Driver `drizzle-orm/neon-http` (une requête HTTP par query, sans état, utilisable au niveau module). Suppression de `pg`, `@types/pg` et `src/db.ts`. | VALIDATED, fait en phase 0 | D-33 (P-01) |
| Atomicité : `neon-http` ne gère pas les transactions interactives → `db.batch([...])` (transaction non interactive) ou une **CTE** quand une instruction dépend du résultat d'une autre. | PROPOSED (mais `db.batch()` est cité dans l'option validée D-21) | P-01, H-09, H-19 |
| Branches Neon `main` (prod) et `dev` (local + previews). | VALIDATED | D-31 |
| Migrations générées par `drizzle-kit generate`, versionnées dans `drizzle/`, appliquées par `migrate` en CI avant le déploiement. **Jamais de `db:push` en prod.** | VALIDATED | D-31 |
| Schémas Zod dérivés du schéma Drizzle (`drizzle-zod`) et partagés entre client et serveur. | PROPOSED | P-03, P-12 |
| IDs du domaine en `uuid` v7 générés côté application ; IDs Better-auth en `text` ; dates en `timestamptz`. | PROPOSED | P-07 |
| Sous-requête corrélée dans un `select` : `db.$count(table, filtre)` ou une sous-requête construite avec le query builder, **jamais** un `` sql`(select … ${col} …)` `` brut (Drizzle y rend les colonnes sans table : `"id"` serait résolu sur la table intérieure). | Constat (phase 3) | — |

## 5. Authentification (Better-auth)

| Élément | Statut | Réf. |
|---|---|---|
| Email / mot de passe seul, sans vérification d'email (v1) | VALIDATED | D-04 |
| GitHub OAuth (v2) | VALIDATED (report) | D-04 |
| `drizzleAdapter` + tables Better-auth (écrites à la main d'après `getAuthTables`, §2 ter) | VALIDATED, **fait en phase 1** | D-33 (P-02), D-39 |
| Plugin `organization` (workspaces, membres, invitations) | VALIDATED | D-02, D-10 |
| Invitations : callback `sendInvitationEmail` sans effet, l'UI affiche le lien ; expiration 7 j | VALIDATED | D-10 |
| Plugin `anonymous` (démo) | VALIDATED, **fait en phase 9** (D-63) : nom « Demo visitor », création de workspace refusée, anonyme supprimé à l'inscription ou à la connexion | D-03, D-62 |
| Plugin `captcha` avec Cloudflare Turnstile sur l'**inscription** et la **démo** | VALIDATED | D-30 |
| Turnstile également sur la **connexion** | PROPOSED (pas mentionné dans D-30) | P-18 |
| `rateLimit.storage = 'database'` (le stockage mémoire est inopérant sur Workers) | VALIDATED | D-30, H-10 |
| Override `password.hash` / `verify` en **PBKDF2-SHA256 WebCrypto**, itérations calibrées sur le budget CPU | VALIDATED | D-11 |
| Format de hash versionné `pbkdf2$<iter>$<salt>$<hash>` pour pouvoir augmenter les itérations plus tard ; compromis OWASP documenté dans le README ; 10 000 itérations | VALIDATED, fait en phase 1 | D-38 (P-17) |
| Pas de réinitialisation du mot de passe en v1 | VALIDATED | D-36 |
| Invitations liées à l'email saisi par l'admin (comportement du plugin) | Constat | C-16 |
| Workspace actif déduit de l'URL, pas de `session.activeOrganizationId` | PROPOSED | P-13 |
| Cookies httpOnly, Secure, SameSite=Lax ; `trustedOrigins` configurés | PROPOSED | P-18 |

## 6. Back-end : logique serveur

### 6.1 Server functions et validation
- `createServerFn` + validation Zod de chaque entrée (longueurs bornées, ids validés en uuid). VALIDATED (D-48).

### 6.2 Contrôle d'accès — VALIDATED dans son principe (D-25)
- Contrôle **applicatif** (pas de RLS Postgres). RLS REJECTED (R-25a) : il faudrait transmettre l'identité à chaque requête, ce qui se marie mal avec `neon-http`.
- `authMiddleware` : session via `auth.api.getSession({ headers })`. PROPOSED (détail).
- `requireProject(role)` / `projectMiddleware` : résout session + projet + rôle effectif **en une seule requête** et injecte le contexte. VALIDATED (texte de l'option D-25), fait en phase 2 : `projectMiddleware`, entrée `{ workspace, project }` (slug et clé de l'URL).
- Projet inaccessible → **404** (pas 403) pour ne pas révéler son existence. VALIDATED (D-48), fait en phase 2.
- Action refusée à un membre du projet (ex. un member qui gère les versions) → `assertCan` lève `ForbiddenError`.
- `can(role, action)` : matrice pure, testée unitairement. VALIDATED (D-17), fait en phase 2. Isomorphe (`features/projects/project.rules.ts`) : l'UI s'en sert pour masquer ce qui est interdit, le serveur pour le refuser.
- Couche d'accès aux données : chaque fonction reçoit `ctx { userId, projectId, role }` (`ProjectContext`) et filtre **toujours** par `project_id`. VALIDATED (D-48). Ces fonctions vivent dans `features/<domaine>/server/` (D-40), pas dans un dossier `repos/`.

### 6.3 Opérations clés (PROPOSED, sauf mention)
| Opération | Logique |
|---|---|
| Création de task | Une CTE : `UPDATE project SET task_seq = task_seq + 1 RETURNING` → `INSERT task` → `INSERT task_event`. Le compteur atomique `UPDATE … RETURNING` est **VALIDATED** (D-20) ; la CTE est P-11. **Fait** (phase 4, D-53) : `db.batch` [UPDATE `task_seq` ; INSERT task avec `number` = sous-requête ; tags ; événements]. |
| Mise à jour de task | Calcul du diff → batch [update task, insert des événements]. Refus de **toute** modification si la task appartient à une version released ; commentaires permis (D-45). **Fait** (phase 4) : l'UPDATE porte la garde `editableTask` (task vivante, version non released) ; les autres écritures du lot (tags, événements) sont conditionnées par `updated_at = <horodatage de cette écriture>`, donc ne s'appliquent que si l'UPDATE a eu lieu. |
| `moveTask({taskId, statusId, beforeId, afterId})` | Le serveur relit les positions des voisins et génère la clé fractionnaire (`generateKeyBetween`). Passage en done → `completed_at` + événement `completed` avec `credited_user_id = assignee_id` (crédit **VALIDATED** D-08). Sortie de done → `completed_at = NULL` + `reopened`. (P-04) **VALIDATED** (D-54). **Fait** (phase 5, D-55) : entrée `{ taskId, statusId, previousId, nextId }` ; voisins disparus ou hors de la colonne → fin de colonne ; les deux à null → fin de colonne ; `db.batch` [UPDATE gardé par `editableTask` ; événements conditionnés par `updated_at`] ; sortie de done sans `reopened` (P-08 a minima). |
| `releaseVersion` (admin) | Batch atomique : déplace les tasks non terminées (version cible ou backlog), passe la version en released, écrit les événements. **VALIDATED** (D-21). **Fait** (phase 6, D-57) : `db.batch` [UPDATE de la version gardé (encore planned, cible encore planned) ; CTE `update task … returning` → `insert task_event` conditionnée par `released_at` = horodatage de la release]. Deux releases simultanées : une seule passe. |
| Grids | Agrégation SQL sur `task_event` (data-model.md §3). **VALIDATED** (D-16, D-12, D-23). |
| Statistiques | Agrégats `COUNT … FILTER`, une requête par bloc. **VALIDATED** (D-28). |

### 6.4 Démo
- Bouton démo → vérification Turnstile → utilisateur anonyme → clonage de la sandbox. **VALIDATED** (D-03, D-30).
- Plafond d'environ 200 sandboxes : au-delà, la plus ancienne est supprimée. **VALIDATED** (D-30).
- Mécanisme : fonction PL/pgSQL `clone_demo_workspace(user_id)` qui copie un **workspace modèle** en décalant
  toutes les dates de (now − ancre du modèle), en **un seul aller-retour** pour économiser le CPU du Worker.
  Modèle généré une fois par `pnpm db:seed-template` (script Node, déterministe). **VALIDATED** (P-14 → D-62).
- **Fait** (phase 9, D-63) :
  - `startDemo` (server function publique) : session existante → visiteur renvoyé vers sa sandbox (un compte réel
    n'est pas déconnecté) ; sinon vérification Turnstile (`siteverify`), `auth.api.signInAnonymous` (cookie posé par
    `tanstackStartCookies`), puis `clone_demo_workspace(user_id, 200)`. En cas d'échec du clonage, le visiteur est
    supprimé. Le plugin `captcha` couvre `/sign-in/anonymous` pour les appels HTTP directs.
  - Le clonage applique d'abord le plafond (les visiteurs les plus anciens au-delà de 199 sont supprimés), puis copie
    le modèle : ids remappés par `md5(nouveau workspace || ancien id)` mis au format UUID v4 (sans table de
    correspondance ; version et variante forcées par `0008_demo_uuid_v4`, sinon `z.uuid()` rejette ≈ 7 ids sur 8), ids des
    `payload` d'événements remappés (colonnes, versions, tags, assigné), visiteur substitué au « visiteur » du modèle,
    bots partagés, horodatages décalés de `now() - ancre`, dates de planification du même nombre de jours UTC.
  - **Une sandbox vit aussi longtemps que son visiteur** : un trigger `BEFORE DELETE` sur `user` supprime ses
    sandboxes (projets d'abord, pour que les triggers D-42 n'aient rien à réécrire). Toutes les sorties passent par
    là : cron, plafond, « End demo » (`deleteAnonymousUser`), inscription ou connexion depuis la démo (D-62).
  - Mesures (branche `dev`) : clonage 164 à 178 ms aller-retour, `startDemo` ≈ 0,7 s en local, ≈ 1,2 Mo par sandbox.

### 6.5 Cron (Cloudflare Cron Trigger)
- Purges : sandboxes de plus de 24 h (D-03), tasks soft-deleted de plus de 30 j (D-22), invitations expirées. **VALIDATED** sur le fond.
- Fréquence horaire (`0 * * * *`) et point d'entrée custom `src/server.ts` exportant `fetch` + `scheduled`. **VALIDATED** (P-15 → D-62).
- **Fait** (phase 9) : `purgeExpired` (`src/server/cron/purge.ts`), un `db.batch` de trois `DELETE` (visiteurs
  anonymes créés il y a plus de 24 h, tasks avec `deleted_at` de plus de 30 j, invitations dont `expires_at` est
  passé) ; le résultat est écrit dans les logs (`{"event":"purge",…}`). Les événements d'une task purgée restent
  (`task_event.task_id` sans clé étrangère, D-62). En local : `/cdn-cgi/handler/scheduled?cron=0+*+*+*+*`.

### 6.6 Sécurité transverse
| Mesure | Statut | Réf. |
|---|---|---|
| Markdown rendu par `react-markdown` **sans HTML brut** | VALIDATED | D-19 |
| Sans `rehype-raw` ; liens en `rel="noopener nofollow"` | PROPOSED. **Fait** (phase 4) : `rel="noopener noreferrer nofollow"`, `target="_blank"`, `skipHtml` (`src/components/markdown.tsx`) | P-18, D-53 |
| Headers : CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'` | PROPOSED | P-18 |
| Grids filtrées par accès commun | VALIDATED | D-12 |
| Anti-abus : Turnstile, plafond de sandboxes, rate limit | VALIDATED | D-30 |

### 6.7 Changelog public : cache
- SSR + mise en cache : **VALIDATED** (D-15). Formulation de D-15 : « Cache-Control et invalidation à chaque release », remplacée en partie par D-56.
- `Cache-Control: public, s-maxage=60, stale-while-revalidate=600` **sans purge** (P-16), seulement sur une page trouvée (pas sur le 404), via l'option `headers` de la route. **VALIDATED** (D-56, résout C-05). **Fait** (phase 6). La page ne dépend pas du visiteur (pas de session lue, pas de `Set-Cookie`), donc un cache partagé peut la garder.
- Un cache edge effectif nécessiterait un domaine personnalisé (H-11) : pas de domaine pour l'instant (O-17 → D-56).

## 7. Front-end

### 7.1 Bibliothèques
| Bibliothèque | Usage | Statut |
|---|---|---|
| shadcn/ui + Tailwind | Composants et style | VALIDATED (stack) |
| TanStack Query + `@tanstack/react-router-ssr-query` | Cache, loaders `ensureQueryData`, mises à jour optimistes | VALIDATED (D-52), installé en phase 4 ; utilisé par les pages des tasks (les pages des phases 1 à 3 gardent loaders + `router.invalidate()`) |
| TanStack Table (v9) | Vue liste | VALIDATED (D-52), installé en phase 4 |
| TanStack Form + Zod partagés | Formulaires | PROPOSED (P-03) |
| `@dnd-kit/core` + `@dnd-kit/sortable` (+ `@dnd-kit/utilities`) | Kanban | VALIDATED (D-54), installé en phase 5 |
| `fractional-indexing` | Ordre des colonnes (phase 3) et des cartes (une seule ligne modifiée par déplacement) | VALIDATED (D-50), installé en phase 3 |
| ~~`date-fns`~~ | Calculs de dates (Gantt) | REJECTED (R-60b, D-60) : helpers maison dans `src/lib/days.ts` |
| `react-markdown` | Rendu Markdown | VALIDATED (D-19), installé en phase 4 |
| `cmdk` (via shadcn) | Palette ⌘K | VALIDATED (fonction D-27, `cmdk` cité dans l'option), installé en phase 10 (1.1.1) |
| shadcn Sidebar, Collapsible, Breadcrumb, Tooltip (sur `radix-ui`, déjà installé) | Navigation de l'app | VALIDATED (D-67), ajoutés le 2026-11-17, sans nouvelle dépendance npm |
| `uuidv7` | IDs | PROPOSED (P-07) |

### 7.2 Routes (PROPOSED, P-06, sauf le préfixe validé en D-29, les routes du projet validées en D-50, `/tasks` validée en D-52 et le profil validé en D-58)
Faites en phase 4 : `/w/$ws/p/$KEY/tasks?view=list&status=&type=&tag=&assignee=&version=&task=42` (filtres validés par
Zod, valeurs invalides retirées de l'URL) et `/w/$ws/p/$KEY/tasks/$number`. Faite en phase 5 : `?view=kanban` (D-55 ;
sans `view`, la liste). Faite en phase 8 : `?view=gantt&zoom=day|month` (D-60 ; sans `zoom`, la semaine).
Faites en phase 3 : `/w/$ws` (projets), `/w/$ws/p/$KEY` (vue d'ensemble), `/w/$ws/p/$KEY/versions`,
`/w/$ws/p/$KEY/settings` (général, changelog public, membres, colonnes, tags, suppression). Faites en phase 6 :
`/w/$ws/p/$KEY/changelog` et `/changelog/$ws/$KEY` (D-56). Faite en phase 7 : `/u/$userId?workspace=&project=` (D-58, hors
layout du workspace). Le layout du projet n'existe pas encore
sous la forme `_app` ci-dessous : les pages restent sous `_authed/w/$workspace`.
Sidebar faite le 2026-11-17 (D-67, P-34) sans changer d'URL : `AppShell` est rendu par les layouts
`_authed/w/$workspace` (avec `listProjectNav` dans son loader) et `_authed/u/$userId` ; son état ouvert / replié est
lu dans le cookie `sidebar_state` par le `beforeLoad` de `_authed`, donc rendu par le serveur. Depuis le 2026-11-18
(D-70, P-37), le profil montre la sidebar complète du **dernier workspace ouvert** : le layout du workspace écrit son
slug dans le cookie `last_workspace` (`src/lib/last-workspace-cookie.ts`), le loader du profil le lit et charge
`getWorkspace`, `listProjectNav` et le badge de My tasks en parallèle du profil ; workspace quitté ou cookie absent :
le premier workspace. `useShellLocation().onProfile` garde le fil d'Ariane « Profile ».
My tasks faite le 2026-11-17 (D-68) : `/w/$ws/my-tasks?project=KEY` (filtre appliqué dans le navigateur). La liste et
le badge de la sidebar sont des queries TanStack (`myTaskKeys`) : le loader du workspace charge le badge pour le
premier rendu, et un `MutationCache` (`src/router.tsx`) invalide les deux après **toute** mutation, car un
changement de task dans n'importe quelle vue peut les modifier. Les actions en `useAction` (`router.invalidate()`)
ne les rafraîchissent pas : elles touchent peu les tasks ouvertes du viewer, et les queries se rafraîchissent au
retour sur l'onglet.
```
/                         landing (Try demo, sign in / sign up)
/sign-in  /sign-up  /onboarding  /invite/$id
_app (layout protégé : garde d'auth dans beforeLoad, sidebar, sélecteur de workspace, ⌘K)
  /w/$ws                  projets du workspace
  /w/$ws/settings         membres, liens d'invitation
  /w/$ws/my-tasks         tasks ouvertes assignées au viewer (D-68, ?project=KEY)
  /w/$ws/p/$KEY           vue d'ensemble (progression, stats, grid, top contributors D-69)
  /w/$ws/p/$KEY/tasks?view=kanban|list|gantt&status=&type=&tag=&assignee=&version=&task=42
  /w/$ws/p/$KEY/versions  /changelog  /settings (général, membres, tags, colonnes)
  /u/$userId              profil + grid             (D-58 ; fait en phase 7, visible avec un workspace commun)
/changelog/$ws/$KEY       changelog public            (D-56, résout C-06 ; fait en phase 6)
```
- Une seule route `/tasks` : la vue est un paramètre de recherche, les filtres validés par Zod (`validateSearch`) sont partagés entre les vues.
- Détail de task : Sheet via `?task=42` (board monté) **et** route canonique `/w/$ws/p/$KEY/tasks/$number` (VALIDATED D-47, résout C-07).

### 7.3 Kanban (VALIDATED, D-54 ; fait en phase 5, D-55)
- dnd-kit : `SortableContext` par colonne, `DragOverlay`, `KeyboardSensor` (accessibilité).
- Carte : clé, titre, badge de type, tags, avatar de l'assigné, barre des sub-tasks, échéance.
- Mise à jour optimiste du déplacement ; au-delà de 100 cartes dans une colonne, bouton « load more ».
- Détails de la mise en œuvre (phase 5) :
  - Souris : glisser depuis n'importe où sur la carte, après 5 px (un clic ouvre toujours la Sheet). Tactile : appui
    de 200 ms (un balayage fait défiler le board). Clavier : depuis la **poignée** seulement, pour que le lien du titre
    et le menu gardent leurs touches.
  - Menu de la carte : Move up / Move down / Move to `<colonne>` (fin de la colonne). Une task verrouillée (version
    released, D-45) n'a ni poignée ni menu, et affiche un cadenas.
  - Pendant le glisser, l'ordre est tenu en état local ; au lâcher, la mise à jour optimiste est écrite dans le cache
    **dans le gestionnaire d'événement** (pas dans `onMutate`, qui s'exécute après un tick : la carte reviendrait une
    image à son ancienne place), et l'état local est gardé jusqu'à ce que le cache change.
  - Après un déplacement, les requêtes des tasks sont invalidées seulement à la fin du **dernier** déplacement en cours,
    pour qu'une réponse ancienne n'annule pas un déplacement plus récent.
  - Un filtre de statut n'affiche que sa colonne. Avec d'autres filtres, la carte est placée entre ses voisins
    **visibles**.
- Pleine largeur depuis le 2026-11-17 (demande du porteur, voir 7.8) : les colonnes se partagent la largeur (18 à
  26rem chacune) et le board défile sous les marges de la page (`--page-gutter`). La zone de défilement est
  `relative` : sans cela, les textes `sr-only` (en absolu) des cartes hors champ élargissaient la page.

### 7.4 Liste (PROPOSED, P-03)
- TanStack Table : tri, groupement par statut ou version, édition inline du statut. L'assigné est en lecture seule
  depuis le 2026-11-17 (demande du porteur) : avatar à initiales et hover card (nom, email) ; il se change dans le
  détail de la task.
- Task verrouillée (version released, D-45) depuis le 2026-11-17 (demande du porteur) : cadenas devant la clé, statut
  en texte (plus de select grisé), version en puce noire avec cadenas (comme le badge « Released » de la page des
  versions) ; en groupement par version, l'en-tête d'une version released l'indique.
- Une ligne par task depuis le 2026-11-17 (demande du porteur, voir 7.8) : tags à la suite du titre, colonne du titre
  qui prend la place restante, autres colonnes à la taille de leur contenu. Colonne « Sub-tasks » (triable) seulement
  si la table fait au moins 72rem (container query `@6xl`) ; plus étroite, la progression suit les tags.

### 7.4 bis Page des versions
- Depuis le 2026-11-17 (demande du porteur) : un switch « Released » par version remplace les boutons « Release » et
  « Unrelease » (activer ouvre la fenêtre de release, désactiver demande une confirmation sous la ligne) ; les
  formulaires « Notes », « Target date » et « Rename » s'ouvrent dans un Sheet ; la suppression est une icône
  (corbeille, tooltip), toujours confirmée sous la ligne.

### 7.5 Gantt (fait maison, VALIDATED D-60 ; fait en phase 8, D-61)
- Pourquoi pas une lib : H-22 n'est qu'en partie vraie (frappe-gantt et SVAR React Gantt sont MIT). Le choix tient à
  l'intégration (SSR, thème, filtres partagés, Sheet, mise à jour optimiste, verrou D-45), à des besoins simples (pas de
  dépendances, R-27a) et à la démonstration de compétences.
- Liste à gauche (réutilise les colonnes de la Table), frise en CSS grid avec en-tête figé et zoom jour / semaine / mois.
- Barres positionnées en absolu de start à due ; une task qui n'a qu'une échéance s'affiche en losange.
- Glisser pour déplacer ou redimensionner (pointer events, calé sur le jour) → mutation `updateTaskDates`.
- Ligne « aujourd'hui », jalons de version (VALIDATED D-07 ; date cible des versions planned : D-60), section « Unscheduled » (VALIDATED D-07).
- **Fait** (phase 8) : une seule zone de défilement (grille CSS à deux colonnes : tasks `sticky` à gauche, frise à droite ;
  en-tête `sticky` de trois lignes : mois / jours, semaines ou mois / jalons). Fond de la frise en dégradés CSS (une
  ligne par jour ou par semaine, week-ends grisés au zoom jour), lignes de mois en éléments au zoom mois. Plage :
  tasks et jalons + marge, aujourd'hui inclus, alignée sur la semaine ou le mois, bornée de 2 ans avant à 3 ans après
  aujourd'hui (au-delà, la barre est coupée et marquée d'un chevron). La liste de gauche ne réutilise pas les colonnes
  de la Table (clé + titre seulement).
- Glisser : souris et stylet (`setPointerCapture`, seuil de 4 px, un clic ouvre la Sheet, Échap annule) ; corps =
  déplacer, bords = début / échéance. Au toucher, pas de glisser (un balayage fait défiler) : on ouvre la task.
  Clavier : flèches / Maj + flèches, enregistré 800 ms après la dernière touche (ou à la perte du focus), annonce
  `aria-live`, focus rendu à la barre si sa ligne change de place après rechargement.
- 2026-11-17 (pleine largeur, voir 7.8) : lignes de 40 px, colonne des tasks de 22rem à partir de `xl`. Correctif : la
  grille est `w-max` ; elle n'avait que la largeur de la zone de défilement, donc la colonne `sticky` (qui reste dans
  son parent) partait avec la frise au-delà d'environ 1 000 px de défilement, ce qui arrivait à l'ouverture sur
  aujourd'hui avec un an de données.

### 7.6 Grid de contribution (P-19 ; fenêtre VALIDATED D-58 ; fait en phase 7)
- Grille SVG 53 × 7, 5 niveaux d'intensité (quantiles), tooltip, `aria-label` par case, navigable au clavier.
- L'API renvoie des données creuses `{ day, count }[]` ; un seul composant pour le projet et l'utilisateur.
- **Fait** (phase 7) : `ContributionGrid` (`features/activity/components`). Semaines du lundi ; une ligne ARIA par jour
  de la semaine, une case par semaine ; Tab entre sur aujourd'hui, flèches / Home / End pour se déplacer ; `<title>` au
  survol et ligne de détail sous la grid ; légende Less / More ; défilement horizontal calé sur la fin sur petit écran.
  Rampe d'une teinte (emerald), contrôlée (contraste ≥ 2:1 du premier niveau, luminosité monotone) en clair et sombre.

### 7.6 bis Courbe d'activité des cards de projet
- Depuis le 2026-11-17 (demande du porteur : « une line chart très simple, épurée et minimaliste qui représente
  l'évolution de l'activité ») : chaque card de la liste des projets finit par une courbe sans axe ni légende.
- Choix de Claude (PROPOSED, non validés) : même mesure que la grid du projet (tasks distinctes touchées par une
  personne, D-58), par **semaine glissante** de 7 jours finissant aujourd'hui dans le fuseau du viewer (D-23), sur
  **12 semaines** (comme la vélocité, BR-182). Pas des semaines calendaires : la dernière, à peine entamée, faisait
  toujours plonger la courbe en début de semaine (constaté sur la démo).
- Données : `listProjects` → `findProjectList` (`projects/server/projects.ts`), la liste et la requête
  `projectsTrendQuery` (`activity/server/activity.ts`, groupée par projet et `weeksAgo`) en un seul `db.batch` ;
  `fillTrend` (`activity.rules.ts`) complète les semaines vides. Index `task_event (project_id, created_at)`.
- `ActivitySparkline` (`activity/components`) : polyline SVG étirée (`preserveAspectRatio="none"`, trait de 1,5 px
  non déformé), gris `--chart-3` (≈ 4,3:1 sur blanc), noir au survol de la card, point noir sur la dernière semaine ;
  ligne plate `--chart-4` sans point si aucune activité. Pour les lecteurs d'écran, `role="img"` et un `aria-label`
  qui donne les 7 derniers jours et la moyenne hebdomadaire.
- Étiquette au survol (demandes du porteur, 2026-11-17) : « Activity, last 12 weeks », une ligne (moins de texte),
  au-dessus de la courbe **à l'endroit de la souris** (pas le tooltip Radix, ancré au centre du déclencheur) ; décalée
  de la même part de sa largeur que sa position (`translateX(-x%)`), elle reste dans la courbe aux deux bouts. En
  hauteur, elle est à 4 px au-dessus du point le plus haut de la ligne sur la largeur qu'elle couvre : au plus près
  de la ligne, sans jamais la masquer.
  Souris seulement : la card entière est le lien focusable.
- Vérifié sur le build de prod (`vite preview`, démo) : rendu à 1280 et 390 px, pas de défilement horizontal, aucune
  erreur dans la console. Non vérifié : axe, la prod.

### 7.7 Performance (PROPOSED, P-24)
- SSR, découpage du code par route, `defaultPreload: 'intent'`, Gantt et aperçu Markdown en `lazy`. Gantt en `lazy` : fait en phase 8 (rendu aussi en SSR).

### 7.7 bis Chargements lents : skeletons et barre de progression (2026-11-17, PROPOSED P-35)
- Demande du porteur : du loading, du Suspense et des skeletons là où il le faut, **seulement si le chargement est
  trop long**, sans « rebond » de quelques millisecondes entre un loader inutile et la page
  ([session](../history/2026-11-17-loading.md)).
- **Règle de temps unique** (`lib/loading.ts`) : rien avant **500 ms** (`loadingDelayMs`), puis l'indicateur reste au
  moins **400 ms** (`loadingMinMs`). Appliquée au router (`defaultPendingMs` / `defaultPendingMinMs`,
  `router.tsx`) et aux chargements internes par `useDelayedLoading` (`lib/use-delayed-loading.ts`). Un chargement
  rapide passe directement de l'ancienne page à la nouvelle, comme avant.
- **Barre de progression** (`components/navigation-progress.tsx`, dans `__root`) : 2 px en haut de la fenêtre pendant
  une navigation lente (`status === 'pending'` du router) ; couvre ce que les skeletons ne couvrent pas : le
  `beforeLoad` de `/_authed` (un aller-retour serveur à chaque navigation), les filtres et la vue des tasks, le
  profil, le rafraîchissement après une action (`router.invalidate()`). Les préchargements au survol ne l'affichent
  pas. Mouvement réduit : barre fixe.
- **Skeletons de page** (`pendingComponent` de la route, à la forme de la page) : layout du workspace
  (`AppShellSkeleton`, shell entier : autre workspace), accueil du workspace, layout du projet (en-tête + page),
  vue d'ensemble, versions, changelog, paramètres du projet, page d'une task. Le router ne les montre que si le
  chargement de la page est lent ; un rafraîchissement après une action (même match) ne les montre pas.
- **Page des tasks** : pas de `pendingComponent`. Le router l'afficherait aussi quand seule la query string change
  (filtre, vue, Sheet, `loaderDeps`), et le skeleton remplacerait la barre de filtres et ferait perdre le focus.
  Constats : la suspension (`use()`) dans le `pendingComponent` ne garde pas la page (le router publie l'état pending
  par un store synchrone, hors transition React, et le fallback remonte au layout du projet) ; et le délai du router
  part du début de la navigation, `beforeLoad` compris. Le layout du projet (`ProjectOutlet`) affiche donc lui-même
  le skeleton des tasks, à la forme de la vue de l'URL, **seulement en arrivant d'un autre chemin**, avec la même
  règle de temps. Dans la page, un changement lent garde la page affichée (et le focus), avec la barre.
- **Chargements internes** (skeleton après 500 ms, gardé 400 ms) : détail de la task dans la Sheet, commentaires,
  aperçu des tasks non terminées dans le dialogue de release. Le board sans données (repli qui ne devrait pas
  s'afficher, le loader le remplit) montre `KanbanSkeleton`.
- **Gantt** : le loader de `/tasks` attend aussi le chunk (`preloadGanttView`), et une fois chargé `GanttView` est rendu
  sans `React.lazy` (qui suspendait une fois de plus et montrait « Loading… » une image) ; le repli du Suspense est
  `GanttSkeleton`.
- Accessibilité : chaque skeleton est dans un `LoadingRegion` (`role="status"`, `aria-busy`, libellé `sr-only`
  « Loading the … ») ; blocs gris sans texte (`bg-muted`, `animate-pulse`, arrêté par la règle de mouvement réduit).
- Non couverts volontairement (barre seulement) : landing, connexion, inscription, invitation, onboarding,
  changelog public (pages SSR, peu de navigation client), profil (son filtre change la query string, même problème que
  les tasks), paramètres du workspace (pas de loader).

### 7.8 Divers
- UI en anglais, textes centralisés (VALIDATED D-26).
- Largeur des pages (2026-11-17, demande du porteur : tasks en pleine largeur, plus aérées) : 72rem au plus, sauf la
  page des tasks (liste, board, Gantt), en pleine largeur avec des marges de 16 / 24 / 32 px (`--page-gutter` sur
  `<main>`, `AppShell`). Valeurs d'espacement (lignes, cartes, colonnes) choisies par Claude.
- Thème clair / sombre (PROPOSED P-29).
- Raccourcis : `c` (nouvelle task), `/` (recherche), `g k` / `g l` / `g g` (vues) (PROPOSED P-20). **VALIDATED D-64**,
  avec `?` (aide) ; fait en phase 10 (BR-151).

### 7.9 Palette ⌘K et raccourcis (VALIDATED D-27, D-64 ; fait en phase 10, D-65)
- `CommandCenter` est monté dans le layout `_authed` : la palette, la fenêtre d'aide et un seul écouteur `keydown`
  sur `document`. La route lui passe le contexte (utilisateur, workspace, workspaces, projet et son rôle, recherche
  de `/tasks` quand c'est la page courante). La recherche de `/tasks` est lue dans la **location**, mise à jour dès
  le début d'une navigation ; les matches ne changent qu'après les loaders (« g k » puis « c » perdaient la vue).
- Palette : `shouldFilter={false}`. Les pages, projets et actions sont filtrés dans le navigateur (`matchesQuery` :
  chaque mot, sans casse ni accents). Les tasks viennent de `searchTasks` après 200 ms sans frappe. Le nombre de
  résultats est annoncé (`aria-live`). `vimBindings` coupés : cmdk prenait Ctrl+K dans le champ.
- Raccourcis : ⌘K / Ctrl+K partout (ouvre ou ferme). Lettres seules ignorées dans un champ, avec un modificateur
  autre que Maj (« ? » et « / » demandent Maj en AZERTY), ou quand une fenêtre, une Sheet ou un menu Radix est ouvert
  (`[data-state="open"]`). Séquence « g » : 1,5 s pour la seconde touche.
- `c` : `?new` sur `/tasks` du projet ; la page retire `?new` quand le formulaire se ferme. Le formulaire s'ouvre dans
  la même Sheet que le détail (2026-11-16) : `c` est donc ignoré tant qu'il est ouvert, et la task créée remplace le
  formulaire dans la Sheet (le formulaire reste affiché jusqu'à la fin de la navigation vers `?task=n`, pour que la
  Sheet ne se ferme pas entre les deux).

### 7.10 Accessibilité (WCAG 2.2 AA, D-64 ; fait en phase 10)
- **Lien d'évitement** « Skip to content » (premier arrêt de Tab) vers `<main id="main" tabIndex={-1}>`, présent sur
  chaque page.
- **Changement de page annoncé** : `RouteAnnouncer` lit le nouveau titre dans une région `aria-live` quand le
  chemin change (pas pour un filtre ou la Sheet).
- **Focus visible** : `:focus-visible { outline: 2px solid var(--focus) }` hors couche, pour passer devant les
  anneaux pâles des composants shadcn (`ring-ring/50`). Bleu `#2563eb` (5,2:1 sur blanc).
- **Liens** : la règle `a { color }` est dans `@layer base`. Hors couche, elle écrasait les classes de couleur (un
  bouton-lien primaire avait un texte sarcelle). Couleur `#246f76` (5,8:1).
- **Contrastes** : `--muted-foreground` passe de `oklch(0.552 …)` à `oklch(0.5 …)` (les initiales des avatars
  faisaient 4,39:1 sur `--muted`).
- **Titres de page** uniques : les pages d'un projet portent sa clé (`Tasks · ORB · Taskr`).
- **Reflow à 320 px** : l'en-tête passe à la ligne, les grilles de la vue d'ensemble ont `grid-cols-1`, la barre
  d'outils des tasks passe à la ligne. Le board, le Gantt et les tableaux gardent leur défilement horizontal
  (contenu en deux dimensions, permis).
- **Toasts** : la minuterie s'arrête au survol ou au focus et repart ensuite (2.2.1) ; bouton de fermeture de
  24 × 24 px (2.5.8) ; la section seule est la région `aria-live`.
- **Mouvements réduits** : animations et transitions coupées sous `prefers-reduced-motion: reduce`.
- **Vérification** (2026-11-16) : axe-core 4.10 (règles WCAG 2.0 / 2.1 / 2.2 A et AA) dans Edge sans interface, sur 18
  pages et états (landing, connexion, inscription, vue d'ensemble, projets, réglages, liste, board, Gantt, Sheet,
  page de task, versions, changelogs, profil, palette, aide) : **0 violation**. Le contraste en thème sombre n'est
  pas vérifié (pas de thème sombre en v1, P-29).

### 7.11 Mobile : sensation d'app native (VALIDATED D-72 ; moyens PROPOSED P-39 ; fait le 2026-11-18)
- **Seuils** : `md` (768 px) pour la navigation (sidebar au-dessus, barre d'onglets en dessous), `sm` (640 px) pour
  les dialogs (bottom sheet en dessous). Un téléphone en paysage dépasse `md` : il a la sidebar.
- **Viewport** (`__root.tsx`) : `viewport-fit=cover` (la page passe sous l'encoche, sinon `env()` vaut 0),
  `interactive-widget=resizes-content` (Android : le clavier réduit la page) ; zoom autorisé (WCAG 1.4.4), les champs
  font 16 px sur téléphone, ce qui évite le zoom d'iOS au focus. `theme-color` blanc et `color-scheme: light` (D-66).
  `manifest.webmanifest` (`standalone`, `start_url` `/w`) et icônes PNG générées depuis le logo (`public/`).
- **Zones sûres** (`styles.css`) : `--safe-top/right/bottom/left` = `env(safe-area-inset-*)`. `AppShell` : colonne
  décalée de `--safe-top` et bande opaque fixe dessus (`SafeAreaTop`), marges de page ≥ zones latérales
  (`--page-gutter`), bas de page = 32 px + `--tab-bar-height` + `--safe-bottom` (`shellMainClass`). Sidebar de bureau
  élargie de `--safe-left` (paysage). Sheets, dialogs, toasts, barre de progression, landing, pages d'auth et
  changelog public paddés de la même façon.
- **Barre d'onglets** (`app-tab-bar.tsx`, `md:hidden`) : Projects, My tasks (badge, même query que la sidebar),
  Search (⌘K), Menu. `--tab-bar-height` vaut 3.5rem sous `md` quand elle existe (`:root:has([data-slot=tab-bar])`),
  0 sinon : la page, les toasts et le menu finissent au-dessus. Masquée sur écran tactile quand un champ texte a le
  focus (règle `:has` dans `styles.css`).
- **Menu pleine largeur** (`Sidebar`, branche `isMobile` de `sidebar.tsx`) : Dialog Radix **non modal** (la barre
  d'onglets doit rester utilisable : `onInteractOutside` ignore ses taps), `SidebarInset` `inert` tant qu'il est
  ouvert ; une navigation le ferme (`AppSidebar`) ; le focus revient à ce qui l'a ouvert (pas de `DialogTrigger`).
  Les tooltips de la sidebar restent fermés hors du rail : ouverts même masqués, ils prenaient le premier Échap.
- **En-tête** (`AppTopBar`) : collant sous `md` (`top: var(--safe-top)`), translucide, sur une ligne ; le changelog
  garde sa colonne collante au-dessus de `md` seulement.
- **Couche plateforme** (`styles.css`) : pas de surbrillance au toucher, `text-size-adjust: 100%`,
  `overscroll-behavior: none` sur `html:has([data-slot=sidebar-wrapper])` (l'app, pas les documents publics),
  `touch-action: manipulation`, pas de sélection du libellé des contrôles, `a:hover` sous `@media (hover: hover)`
  (les `hover:` de Tailwind v4 le sont déjà). États pressés `active:` (boutons, items de menu et de sidebar) et
  `pointer-coarse:active:scale-[0.97]` sur les boutons.
- **Vues** : board colonne par colonne sous `md` (`snap-x snap-mandatory`, coupé pendant un glisser, `activeId`),
  carte sans sélection ni menu contextuel au toucher ; onglets du projet en bande défilante (`data-slot=tab-strip`,
  ligne en ombre interne), l'onglet actif centré.
- **Vérification** (2026-11-18) : voir la [session](../history/2026-11-18-mobile.md).
- **Landing sur téléphone** (VALIDATED D-74 ; moyens PROPOSED P-41 ; fait le 2026-11-18) : seulement `max-sm:`,
  `pointer-coarse:` ou la branche portrait de `hero-grid.tsx`, pour ne rien changer au bureau. Titre fluide
  (`12.5vw`), actions du hero à parts égales en 44 px (`actionClassName` de `TryDemo`), zones de tap élargies par
  `::after` au toucher, footer sur une ligne, visuels des features sans case fixe. Shader : uniform `u_header`
  (pas d'activité derrière l'en-tête en portrait, neutre sur écran large), foyer mesuré entre l'en-tête et le texte,
  « écran large » sur la largeur de `<main>` (zones sûres comprises). Liens en bouton sans sélection ni aperçu au
  toucher (`styles.css`). Vérification : voir la [session](../history/2026-11-18-landing-mobile.md).

## 8. Organisation du code (D-40)

> VALIDATED le 2026-11-14 (D-40). Remplace l'ancienne arborescence cible P-21 (découpage par couche, R-40a).

Trois principes :
1. **Par domaine, pas par couche.** Un domaine du produit = un dossier dans `src/features/`, qui contient son UI, ses
   schémas, ses règles et ses server functions. Ajouter ou supprimer une fonctionnalité ne touche qu'un dossier.
2. **La frontière serveur / client se lit dans le nom du fichier, et l'outil la vérifie.** Tout fichier `*.server.*`
   ou situé dans un dossier `server/` est refusé dans le bundle client (import protection de TanStack Start,
   `vite.config.ts`).
3. **Des routes minces.** Un fichier de route déclare l'URL (params, `validateSearch`, `beforeLoad`, `loader`, `head`)
   et affiche un composant de feature. Il ne contient pas l'UI métier.

### 8.1 Arborescence
```
src/
  routes/                     routing seulement (TanStack Router, fichiers)
    api/                      routes HTTP serveur (ex. /api/auth/$) : seules routes autorisées à importer #/server
  features/
    auth/                     inscription, connexion, session
      components/             auth-shell, turnstile, sign-in-page, sign-up-page
      auth.functions.ts       getCurrentUser, getTurnstileSiteKey
      auth.middleware.ts      authMiddleware
      auth-client.ts          client Better Auth (navigateur) + errorMessage
      redirect.ts             safeRedirect (+ test)
    workspaces/               workspaces, membres, invitations, onboarding
      components/             layout de l'app (D-67) : app-shell, app-shell-skeleton, app-sidebar, app-top-bar,
                              app-tab-bar (barre d'onglets mobile, D-72), user-menu, use-shell-location,
                              workspace-switcher ; onboarding-page, create-workspace-form,
                              join-workspace-form, invitation-page,
                              workspace-settings-page, members-card, invitations-card, copy-link
      workspace.schemas.ts    schémas Zod partagés (nom, slug) (+ test)
      workspace.rules.ts      règles pures : slugify, canManageWorkspace, invitableRoles, parseInvitationId (+ test)
      workspace.middleware.ts workspaceMiddleware (phase 3)
      workspace.functions.ts  listMyWorkspaces, getWorkspace, getInvitationDetails, type WorkspaceDetails
      server/                 workspace-access.ts : resolveWorkspaceAccess, WorkspaceContext
    projects/                 projets, droits, membres du projet (phases 2-3)
      components/             project-list-page, create-project-form, project-header, project-overview-page,
                              project-settings-page, project-general-card, project-members-card,
                              delete-project-card, project-key-badge, project-nav (projets de la sidebar),
                              project-outlet (page sous l'en-tête, skeleton des tasks), project-skeletons
      project.rules.ts        can(), effectiveProjectRole, canDelete, assertCan, canCreateProject,
                              canDeleteProject, suggestProjectKey (+ tests)
      project.schemas.ts      projectKeySchema, newProjectKeySchema, projectRefSchema, create / update / membres
      project.middleware.ts   projectMiddleware (D-25)
      project.functions.ts    listProjects, listProjectNav (sidebar), createProject, getProject, updateProject, deleteProject,
                              listProjectMembers, setProjectMember, removeProjectMember
      server/                 project-access.ts, projects.ts, project-members.ts (+ tests d'intégration)
    statuses/                 colonnes du kanban (phase 3) : status.{rules,schemas,functions}.ts,
                              server/statuses.ts, components/columns-card
    tags/                     tags du projet (phase 3) : tag.{schemas,functions}.ts, server/tags.ts, components/tags-card
    versions/                 versions (phase 3 ; release en phase 6) : version.{rules,schemas,functions}.ts,
                              server/versions.ts (+ release.int.test.ts), components/ (versions-page,
                              release-dialog, version-sheet, version-notes-form, version-rename-form,
                              version-progress, version-target-date-form, versions-skeleton)
    changelog/                changelog privé et public (phase 6) : changelog.{rules,schemas,functions}.ts,
                              server/changelog.ts, components/ (changelog-page, changelog-versions,
                              public-changelog-page, public-changelog-card, changelog-skeleton)
    tasks/                    tasks (phase 4) : task.{rules,schemas,functions,queries}.ts, subtask.functions.ts,
                              comment.functions.ts, server/{tasks,subtasks,comments,task-guards}.ts,
                              components/ (tasks-page, task-table, task-filters, create-task-form, task-detail,
                              task-properties, task-description, subtask-list, comment-thread, task-history,
                              task-page, task-badges, task-view-switch, task-skeletons) ; kanban (phase 5) :
                              kanban.rules.ts (+ test),
                              components/kanban/ (kanban-board, kanban-column, kanban-card, use-move-task) ;
                              Gantt (phase 8) : gantt.rules.ts (+ test), server/gantt.ts (+ test d'intégration),
                              components/gantt/ (gantt-view, gantt-chart, gantt-bar, use-schedule-task) ;
                              My tasks (D-68) : my-tasks.{rules,functions}.ts (+ test), server/my-tasks.ts (+ test
                              d'intégration), components/my-tasks-page (skeleton dans task-skeletons) ; queries
                              myTasksQuery / myDueCountQuery dans task.queries.ts
    activity/                 grids de contribution (phase 7) : activity.{rules,functions}.ts (+ test),
                              server/activity.ts (requêtes des grids, de la courbe des cards et du top
                              contributors D-69, + tests d'intégration activity et top-contributors),
                              components/ (contribution-grid, activity-sparkline, top-contributors-card)
    stats/                    statistiques du projet (phase 7) : stats.{rules,functions}.ts (+ test),
                              server/stats.ts (+ test d'intégration), components/project-stats
    profile/                  page profil et fuseau du viewer (phase 7) : profile.{rules,schemas,functions}.ts
                              (+ test), server/profile.ts (+ test d'intégration), components/ (profile-page,
                              time-zone-card, time-zone-sync)
    landing/components/       landing-page (bouton « Try the demo » de la phase 9, footer), hero-grid (fond du
                              hero en shader WebGL, D-73), landing-features (section features, D-73)
    command/                  palette ⌘K et raccourcis (phase 10) : command.{rules,schemas,functions}.ts (+ test),
                              server/search.ts (+ test d'intégration), components/ (command-center,
                              command-palette, shortcuts-help, command-store)
    demo/                     sandbox démo (phase 9) : demo.{rules,schemas,functions}.ts (+ test), server/ (template-data
                              (générateur déterministe, + test), template (écriture du modèle), sandbox (clonage,
                              + test d'intégration), start-demo), components/ (try-demo, demo-banner, end-demo-button,
                              demo-exit-notice, demo-gone-page)
  server/                     infrastructure serveur transverse, sans logique métier
    db/                       client.ts (neon-http), schema/{index,auth,columns,project,task,activity,demo}.ts,
                              fixtures.ts (données des tests d'intégration), errors.ts (codes Postgres)
    auth/                     auth.ts (instance Better Auth), password.ts (+ test), session.ts (readSession),
                              turnstile.ts (vérification serveur d'un jeton Turnstile)
    cron/                     purge.ts : purge horaire (+ test d'intégration)
  components/
    ui/                       shadcn (généré : `pnpm dlx shadcn@latest add <comp>` ; vérifier l'import de `cn`, la CLI
                              le résout en paquet npm `cn`)
    form-error.tsx, color-dot.tsx, color-picker.tsx, select-field.tsx (select Radix stylé, remplace
    native-select.tsx le 2026-11-17), markdown.tsx, markdown-editor.tsx,
    toast.tsx, date-time.tsx, user-avatar.tsx, user-hover-card.tsx, kbd.tsx,
    route-announcer.tsx (+ lien d'évitement), navigation-progress.tsx, loading.tsx (LoadingRegion,
    TextSkeleton, CardSkeleton, PageSkeleton)    composants génériques, sans métier
  lib/                        utilitaires isomorphes sans métier : cn, colors, action-result, use-action,
                              use-query-action, use-debounced-value, days (jours YYYY-MM-DD, fuseaux),
                              use-mobile (hook shadcn ; alias `hooks` de components.json), sidebar-cookie,
                              last-workspace-cookie (dernier workspace ouvert, D-70),
                              loading (délais des indicateurs de chargement), use-delayed-loading
  router.tsx  styles.css  routeTree.gen.ts
  server.ts                   entrée du Worker : fetch de Start + scheduled (cron)
drizzle/                      migrations versionnées
scripts/                      scripts Node (tsx) : seed-demo-template.ts
```

### 8.2 Gabarit d'un domaine
| Fichier | Rôle | Importable côté client ? |
|---|---|---|
| `components/*.tsx` | UI du domaine | oui |
| `<x>.schemas.ts` | Schémas Zod partagés client / serveur | oui |
| `<x>.rules.ts` | Règles métier pures (BR-xx), testées unitairement | oui |
| `<x>.functions.ts` | `createServerFn` : validation, middleware, puis appel du code serveur. Le compilateur de Start retire le corps des handlers du bundle client. | oui (RPC) |
| `<x>.middleware.ts` | `createMiddleware` (ex. `authMiddleware`, puis le middleware projet de D-25). Un middleware est **isomorphe** : les server functions le référencent côté client, seul son `.server()` est retiré. Il ne doit donc **jamais** être dans `server/` (constat du 2026-11-14 : le build échouait). | oui |
| `<x>.server.ts` ou `server/` | Requêtes Drizzle, opérations atomiques (`db.batch`, CTE) | **non, refusé au build** |
| `<x>.queries.ts` | `queryOptions` TanStack Query (D-52) | oui |
| `*.test.ts` | À côté du fichier testé | — |
| `*.int.test.ts` | Test d'intégration (base Neon `dev`), lancé par `pnpm test:integration` | — |

Quand un domaine grossit, on crée des sous-dossiers **dans** le domaine (`features/tasks/components/kanban/`,
`features/tasks/server/move-task.ts`), pas de nouveau dossier à la racine de `src/`.

### 8.3 Règles de dépendance (sens unique)
```
routes            →  features, components, lib        (routes/api/** : aussi server)
features          →  components, lib, autres features (leurs .functions / .schemas / .rules)
features/**/*.functions.ts, *.middleware.ts, *.server.ts, server/  →  #/server
components, lib   →  jamais features ni server
server            →  jamais features
```
- **Routes minces** : le composant de route lit ses données (`Route.useLoaderData()`, `useSearch()`, `useParams()`)
  et les passe en props à un composant `…Page` de la feature. Les composants de feature ne dépendent donc pas d'une
  route précise.
- Un type de retour de server function se déclare à côté d'elle (`export type WorkspaceDetails = Awaited<ReturnType<typeof getWorkspace>>`)
  et s'importe avec `import type`.
- **Pas de barrel `index.ts`** dans les features : un barrel qui réexporte du code serveur et du code client fait
  entrer du code serveur dans le bundle client, et il gêne le tree-shaking.
- Fichiers en kebab-case ; imports absolus via l'alias `#/`.

### 8.4 Ce qui fait respecter ces règles
| Règle | Outil | Échoue dans |
|---|---|---|
| Pas de code serveur (`*.server.*`, `**/server/**`) dans le bundle client | Import protection de TanStack Start (`vite.config.ts`) | `pnpm build`, CI |
| Sens des dépendances entre dossiers (§8.3) | Biome `noRestrictedImports` par dossier (`overrides` dans `biome.json`), avec un message qui dit où mettre le code | `pnpm check`, CI |
| Le reste (gabarit, routes minces, pas de barrel) | Ce document, référencé par `AGENTS.md` | Revue |

## 9. Environnements, CI/CD et qualité

| Élément | Statut | Réf. |
|---|---|---|
| Branches Neon `main` (prod) / `dev` (local + previews) | VALIDATED | D-31 |
| Biome (lint + format), `tsc --noEmit` | VALIDATED | D-32 |
| Vitest : tests unitaires + intégration sur la base Neon de dev (`pnpm test` / `pnpm test:integration`, phase 2) | VALIDATED | D-32 |
| Playwright : parcours e2e (démo, kanban, release → changelog) | VALIDATED | D-32 |
| GitHub Actions ; déploiement automatique sur `main` ; previews Cloudflare par PR | VALIDATED | D-32 |
| Déploiement prod : job `deploy` (`needs: check`, push sur `main`) → `pnpm db:migrate` (dès qu'une migration existe) → `pnpm run deploy`. **En place** depuis le 2026-11-14. Previews par PR : pas encore (C-15). | VALIDATED | D-35 |
| Tests de droits prioritaires (`can`, `requireProject`) | VALIDATED (texte de l'option D-32) | D-32 |
| Intégration CI sur une **branche Neon éphémère** (`neondatabase/create-branch-action`) | PROPOSED (D-32 dit « branche Neon dev ») | P-23, H-20 |
| Contrôle de la taille du bundle (`wrangler deploy --dry-run`), Lighthouse ≥ 95, suivi du CPU en prod | PROPOSED | P-23 |

## 10. Ordre d'implémentation (PROPOSED, P-22)
0. Remise au propre du scaffold (P-02) + CI de base (Biome, tsc, Vitest). ✅ **Faite le 2026-11-14** (D-33, §2 bis).
1. Auth + workspaces + onboarding + invitations + PBKDF2 + Turnstile + rate limit. ✅ **Faite le 2026-11-14** (D-39, §2 ter).
2. Schéma du domaine + migrations + couche d'accès + middlewares + `can()` + **tests de droits**. ✅ **Faite le 2026-11-15** (D-49, §2 quinquies).
3. Projets : CRUD, membres, colonnes par défaut, tags, versions. ✅ **Faite le 2026-11-15** (D-50, D-51, §2 sexies).
4. Tasks : création, détail (Sheet), sub-tasks, commentaires, événements, vue liste. ✅ **Faite le 2026-11-15** (D-52, D-53, §2 septies).
5. Kanban. ✅ **Faite le 2026-11-15** (D-54, D-55, §2 octies).
6. Release + changelog privé et public. ✅ **Faite le 2026-11-15** (D-56, D-57, §2 nonies).
7. Grids + vue d'ensemble du projet + profil. ✅ **Faite le 2026-11-15** (D-58, D-59, §2 decies).
8. Gantt. ✅ **Faite le 2026-11-15** (D-60, D-61, §2 undecies).
9. Sandbox démo (modèle, fonction de clonage, cron, plafond). ✅ **Faite le 2026-11-15** (D-62, D-63, §2 duodecies).
10. ⌘K, raccourcis, accessibilité, e2e Playwright, previews et déploiement prod. ⌘K, raccourcis et accessibilité :
    ✅ **faits le 2026-11-16** (D-64, D-65, §2 terdecies). Déploiement prod : déjà en place (D-35). e2e Playwright et
    previews par PR : **reportés** à la demande du porteur (D-65), avec C-15.

**Préalable à toute implémentation** : trancher les questions ouvertes de la phase concernée
([../open-questions.md](../open-questions.md#à-trancher-avant-quelle-phase)), et respecter la procédure `intent` d'`AGENTS.md`
(outil actuellement absent, C-13 ; phase 0 faite sans lui, D-33).

## 11. Vérification (PROPOSED, P-23)
- `pnpm biome check`, `pnpm tsc --noEmit`, `pnpm vitest` :
  - unitaires : `can()`, semver, mapping du changelog, diff → événements, PBKDF2 ;
  - intégration : services sur une branche Neon.
- Tests de droits pour chaque rôle (owner, admin et member du workspace ; admin et member du projet ; non-membre ;
  anonyme d'une autre sandbox) × chaque server function → 404 / refus / succès. Vérifier aussi que la grid user ne
  compte pas les projets inaccessibles.
- Playwright sur la preview : démo → kanban (drag vers done) → grid incrémentée → release → la task apparaît dans le
  changelog public ; invitation par lien ; soft delete + Annuler.
- `pnpm dev` (workerd local via `@cloudflare/vite-plugin`) ; `wrangler deploy --dry-run` (bundle < 3 Mo).
- En prod : CPU time (Workers Observability), stockage et compute Neon, Lighthouse ≥ 95 (landing, changelog public).
