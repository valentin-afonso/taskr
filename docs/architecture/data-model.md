# Modèle de données (PostgreSQL / Neon, Drizzle)

> Statuts : voir [../INDEX.md](../INDEX.md#statuts-utilisés-partout).
> **Lecture des statuts** : le *concept* d'une table ou d'une colonne est souvent VALIDATED (il découle d'une D-xx),
> alors que le *détail* (nom exact, type, index, contrainte) est **PROPOSED** (P-08), sauf mention contraire.
> **Phase 1 (2026-11-14)** : les tables Better-auth du §2.1 sont écrites dans `src/server/db/schema/auth.ts` (anciennement `src/db/auth-schema.ts`, déplacé par D-40)
> (migration `drizzle/0000_auth.sql`), sauf les champs `timezone`, `is_bot` et `isAnonymous` du `user`, reportés aux
> phases 7 et 9 (D-39).
> **Phase 2 (2026-11-15, D-49)** : les tables du domaine (§2.2 et suivants) sont écrites dans
> `src/server/db/schema/{project,task,activity}.ts` (migration `drizzle/0001_domain.sql`), et les triggers de D-42 dans
> `drizzle/0002_access_triggers.sql`. Les écarts avec la proposition d'origine sont signalés « **Fait** » dans les tableaux.
> **Phase 3 (2026-11-15, D-51)** : **aucune migration**. Le format de la clé de projet est vérifié en Zod seulement ;
> la version du projet (D-50) est calculée (version released la plus haute), sans colonne ; l'ordre des colonnes utilise
> `fractional-indexing` (D-50). Les owners / admins du workspace n'ont pas de ligne `project_member` (le serveur refuse
> de les ajouter : ils sont déjà admins partout).
> **Phase 4 (2026-11-15, D-53)** : **aucune migration**. Le numéro de task est alloué dans un `db.batch` (UPDATE
> `task_seq`, puis INSERT avec `number = (select task_seq …)`) plutôt qu'une CTE (P-11 non validée). Les plafonds de
> D-52 (100 sub-tasks, 1 000 commentaires par task) sont des `INSERT … SELECT … WHERE (select count(*) …) < n`, sans
> contrainte en base. `comment.edited_at` ne sera pas créée (D-52). Le type TypeScript de `task_event.payload` est
> précisé (`from` / `to` : texte, liste d'ids ou NULL), sans changement SQL.
> **Phase 5 (2026-11-15, D-55)** : **aucune migration**. Le board lit les cartes avec `row_number()` / `count(*) over
> (partition by status_id order by position, number)`, servi par `task_board_idx` ; `task.position` est calculée par le
> serveur entre les voisins (D-54).
> **Phase 6 (2026-11-15, D-56, D-57)** : migration `drizzle/0003_release_notes.sql`, `version.notes text NOT NULL DEFAULT ''`
> (notes de release, D-56). La release déplace les tasks non terminées et écrit leurs événements `version_changed` dans
> une CTE (`with moved as (update task … returning id) insert into task_event … from moved`), dans le même `db.batch`
> que l'UPDATE de la version.
> **Phase 7 (2026-11-15, D-58, D-59)** : migration `drizzle/0004_user_timezone.sql`, `user.timezone text` nullable (D-23),
> déclarée dans les `additionalFields` de Better Auth. Aucun index ajouté : la grid projet utilise
> `task_event_project_id_created_at_idx`, la grid user `task_event_credited_idx`. Requêtes des §3.1, §3.2 et §3.4 faites.
> **Phase 9 (2026-11-15, D-62, D-63)** : migration `drizzle/0006_demo.sql` : `user.is_anonymous` et `user.is_bot`
> (`boolean NOT NULL DEFAULT false`, index partiel `user_anonymous_created_at_idx` pour la purge), tables
> `demo_template` et `demo_sandbox` (§2.13), **suppression de la clé étrangère de `task_event.task_id`** (P-09 → D-62).
> Migration écrite à la main `drizzle/0007_demo_functions.sql` : fonction de clonage et trigger sur `user` (§2.13).

## 1. Conventions — PROPOSED (P-07)
- IDs du domaine : `uuid`, générés en **v7** côté application (index ordonnés dans le temps).
  **Fait** (D-49, P-07 non validée) : uuid **v4** par défaut en base (`gen_random_uuid()`).
- IDs des tables Better-auth : `text` (format par défaut de Better-auth). Les FK vers `user.id` sont donc en `text`.
- Dates et heures : `timestamptz`. Dates de planification (`start_date`, `due_date`, `target_date`) : `date`.
- Fichiers de schéma : `src/server/db/schema/*` (auth, project, task, activity ; aides de colonnes dans `columns.ts`).
- Clés d'ordre (`position`) : `text COLLATE "C"` (comparaison octet par octet, indépendante de la collation de la base). **Fait** (D-49).
- Migrations : `drizzle-kit generate` → dossier `drizzle/` versionné → `migrate` en CI (VALIDATED D-31).

## 2. Tables

### 2.1 Tables Better-auth (générées par la CLI Better-auth)
| Table | Contenu | Statut |
|---|---|---|
| `user` | Champs standard + `timezone text` (D-23) + `is_bot bool` (D-24) + `isAnonymous` (plugin anonymous, D-03) | VALIDATED (concept) / PROPOSED (noms). **Fait** (phase 7) : `timezone` (null = UTC tant que le navigateur ne l'a pas fourni). **Fait** (phase 9) : `is_anonymous` (champ du plugin `anonymous`) et `is_bot` (hors Better Auth, lu par Taskr seulement). |
| `session`, `account`, `verification` | Standard Better-auth | PROPOSED (nécessaire) |
| `organization` | **= workspace** : name, slug unique | VALIDATED D-02 |
| `member` | Membres du workspace, `role` owner / admin / member | VALIDATED D-09 |
| `invitation` | Liens d'invitation (rôle, expiration 7 j) | VALIDATED D-10 |
| `rate_limit` | Stockage du rate limit en base | VALIDATED D-30 |

### 2.2 `project`
| Colonne | Type / contrainte | Statut |
|---|---|---|
| id | uuid PK | PROPOSED |
| workspace_id | → `organization.id`, ON DELETE CASCADE | VALIDATED (cascade, D-22) |
| key | varchar, `^[A-Z][A-Z0-9]{1,5}$`, **unique (workspace_id, key)** | VALIDATED (clé, D-20) / PROPOSED (regex P-28). **Fait** : `text`, unicité seule ; la regex n'est pas en base. |
| name, description | text (description en Markdown) | VALIDATED (brief, D-19) |
| task_seq | int default 0 (compteur des numéros de task) | VALIDATED D-20 |
| changelog_public | bool default **false** | VALIDATED D-15 |
| created_by, created_at, updated_at | — | PROPOSED |

### 2.3 `project_member`
| Colonne | Type / contrainte | Statut |
|---|---|---|
| (project_id, user_id) | PK composite | PROPOSED. **Remplacé** par D-41 : voir la ligne suivante. |
| (project_id, member_id) | PK composite ; `member_id → member.id ON DELETE CASCADE` (adhésion au workspace) : seul un membre du workspace a un rôle projet, et quitter le workspace supprime ses rôles projet | VALIDATED D-41 (fait en phase 2) |
| role | enum `admin` / `member` | VALIDATED D-09 |
| created_at | — | PROPOSED |

### 2.4 `task_status` (colonnes du kanban)
| Colonne | Type / contrainte | Statut |
|---|---|---|
| id, project_id | uuid ; FK cascade | PROPOSED |
| name, color | text ; unique (project_id, name) | VALIDATED (concept D-05) / PROPOSED (unicité) |
| category | enum `todo` / `in_progress` / `done` | VALIDATED D-05 |
| position | text (clé fractionnaire) | VALIDATED (D-50, P-04 en partie) |
Règles : colonnes par défaut à la création (VALIDATED D-05) ; au moins une colonne de catégorie done (PROPOSED P-28).
**Fait** : pas d'unicité `(project_id, name)` en base (P-28 non validée) ; index `(project_id, position)`.
Suppression d'une colonne qui contient des tasks : transfert d'abord (D-43), RESTRICT en base.

### 2.5 `version`
| Colonne | Type / contrainte | Statut |
|---|---|---|
| id, project_id | uuid ; FK cascade | PROPOSED |
| name | text, semver validé par Zod | VALIDATED D-14. **Fait** : colonne **générée** `major.minor.patch` (D-46). |
| major, minor, patch | int ; **unique (project_id, major, minor, patch)** ; index de tri décroissant | VALIDATED (tri D-14) / PROPOSED (unicité, index) |
| status | enum `planned` / `released` | VALIDATED D-14 |
| released_at | timestamptz null ; remis à NULL par la dé-publication (BR-044) | VALIDATED D-14 |
| notes | text NOT NULL DEFAULT '' : notes de release en Markdown, ≤ 10 000 caractères (Zod), verrouillées avec la version released | VALIDATED D-56. **Fait** (phase 6). |
| target_date | date null (jalon du Gantt pour les versions planned) | VALIDATED D-60 (P-27). **Fait** (migration `0005_gantt`). |
Pas de pre-release (`-beta.1`) en v1 : VALIDATED D-46. Seule une version planned peut être supprimée (D-44).

### 2.6 `tag`
| Colonne | Type / contrainte | Statut |
|---|---|---|
| id, project_id | uuid ; FK cascade | PROPOSED |
| name, color | unique (project_id, lower(name)) | VALIDATED (tags du projet, brief) / PROPOSED (unicité P-28). **Fait** : sans unicité en base ; index `(project_id)`. |

### 2.7 `task`
| Colonne | Type / contrainte | Statut |
|---|---|---|
| id | uuid PK | PROPOSED |
| project_id | FK cascade | PROPOSED |
| number | int ; **unique (project_id, number)** | VALIDATED D-20 |
| title | varchar(200) | VALIDATED (champ) / PROPOSED (longueur P-12) |
| description | text ≤ 20 000, Markdown | VALIDATED (D-19) / PROPOSED (longueur) |
| type | enum `task_type` (feat, fix, perf, refactor, chore, docs, style, test, ci) | VALIDATED (enum Conventional Commits D-13) / PROPOSED (liste P-26). **Fait** : feat, fix, perf, chore, style, test (D-49). |
| status_id | → `task_status`, ON DELETE RESTRICT | VALIDATED (D-05, D-43) |
| position | text (clé fractionnaire dans la colonne) | VALIDATED (D-54, P-04) |
| version_id | → `version`, **nullable**, ON DELETE SET NULL | VALIDATED (nullable D-01, set null D-44) |
| assignee_id | → `user`, nullable, ON DELETE SET NULL ; remis à NULL par trigger quand l'assigné perd l'accès au projet | VALIDATED (1 assigné D-08, désassignation D-42) |
| created_by | → `user` | PROPOSED (nécessaire pour « supprimer ses tasks », D-17) |
| start_date, due_date | date null ; check `task_dates_check` (start_date ≤ due_date) | VALIDATED D-07 / D-60 (check). **Fait** (check ajouté en phase 8, migration `0005_gantt`). |
| completed_at | timestamptz null, renseignée automatiquement | VALIDATED D-07 |
| deleted_at | timestamptz null (soft delete) | VALIDATED D-22 |
| created_at, updated_at | timestamptz | VALIDATED (created_at, brief) |
Index **partiels** `WHERE deleted_at IS NULL` (le principe est VALIDATED D-22, la liste est PROPOSED) :
(project_id, status_id, position), (project_id, version_id), (assignee_id).
**Fait** : `task_board_idx` partiel (project_id, status_id, position) ; index **complets** sur `status_id`, `version_id`,
`assignee_id` (ils servent aussi les contrôles RESTRICT / SET NULL, qu'un index partiel ne sert pas).

### 2.8 `task_tag`
(task_id, tag_id) PK, cascade des deux côtés. PROPOSED.

### 2.9 `subtask`
| Colonne | Statut |
|---|---|
| id, task_id (cascade), title, done bool, position | VALIDATED (D-06 : `subtask(task_id, title, done, position)`) |
Index (task_id). Progression calculée **par agrégat** à la lecture, sans compteur dénormalisé : PROPOSED (P-10).

### 2.10 `comment`
| Colonne | Statut |
|---|---|
| id, task_id (cascade), author_id, body (≤ 5 000, Markdown), created_at | VALIDATED (concept : brief, D-19) / PROPOSED (longueur) |
| edited_at | PROPOSED (édition des commentaires : OPEN O-16). **Ne sera pas créée** : commentaires non éditables en v1 (D-52). |
Index (task_id, created_at). PROPOSED.

### 2.11 `task_event` (journal append-only) — VALIDATED dans son principe (D-16)
| Colonne | Type | Statut |
|---|---|---|
| id | bigint identity | PROPOSED |
| project_id | FK cascade | PROPOSED |
| task_id | uuid, **sans FK** (pour que la purge à 30 j des tasks soft-deleted n'efface pas l'historique des grids) | PROPOSED P-09 (résout C-08). Phase 2 : FK `ON DELETE CASCADE` (P-09 non validée, D-49). **VALIDATED (D-62), fait en phase 9** : FK supprimée ; les événements partent avec leur projet (`project_id` en cascade). |
| actor_id | → `user`, null = système (ex. désassignation D-42), ON DELETE SET NULL | PROPOSED / fait |
| type | enum : created, updated, status_changed, completed, reopened, commented, subtask_changed, assigned, version_changed, deleted, restored | PROPOSED (P-08) ; événements comptés dans la grid : O-12. **Fait** : created, updated, status_changed, completed, commented, assigned, version_changed (D-49). |
| credited_user_id | text null : **assigné figé** au moment d'un `completed` | VALIDATED D-08 |
| payload | jsonb `{ field, from, to }` | PROPOSED. **Fait** (phase 4) : `from` / `to` = ids, textes courts, dates ou listes d'ids de tags ; la description n'est pas copiée (`null`). |
| created_at | timestamptz default now() | PROPOSED |
Index : (project_id, created_at) ; (credited_user_id, created_at) `WHERE type = 'completed'` ; (task_id, created_at). PROPOSED.

### 2.12 Triggers — VALIDATED (D-42), fait en phase 2
`drizzle/0002_access_triggers.sql` (migration écrite à la main, `drizzle-kit generate --custom`) :
- `unassign_tasks_without_access(workspace_id, user_id)` : met `assignee_id = NULL` sur les tasks des projets du
  workspace auxquels l'utilisateur n'a plus accès (ni owner / admin du workspace, ni ligne `project_member`), et écrit
  un événement `assigned` (`actor_id` NULL, payload `{ field: 'assignee', from, to: null }`).
- Appelée après la suppression d'un `member`, le changement de son `role`, et la suppression d'un `project_member`.
- Raison : couvrir tous les chemins (dont `/organization/leave` de Better Auth, sans hook) dans la même transaction que
  le retrait.

### 2.13 Démo (D-03, D-24, D-30) — VALIDATED (P-14 → D-62), fait en phase 9
| Objet | Contenu |
|---|---|
| `demo_template` | Une ligne au plus (`singleton boolean PK`, `CHECK (singleton)`) : `workspace_id` (→ organization, cascade), `visitor_id` (→ user : l'utilisateur « Demo visitor » du modèle, remplacé par le visiteur dans chaque copie), `version` (version du générateur), `anchored_at` (instant de référence des dates du modèle). |
| `demo_sandbox` | Une ligne par sandbox : `workspace_id` PK (→ organization, cascade), `user_id` (→ user, cascade), `created_at`. Index sur `user_id` et `created_at`. |
| Modèle | Workspace `demo-template` (« Orbit (demo) ») écrit par `pnpm db:seed-template` : 5 utilisateurs `is_bot` sans ligne `account` (4 bots partagés + le « visiteur »), 2 projets, 305 tasks, 2 731 événements, 590 commentaires (v1). v2 (2026-11-17, D-68) : 3 tasks fixes du visiteur dans ORB (en retard, due le jour J, en cours) ; le tirage aléatoire qui suit change, donc les nombres sont à remesurer au prochain seed. |
| `clone_demo_workspace(user_id, max)` | PL/pgSQL, `RETURNS TABLE (workspace_slug, project_key)`. Supprime les visiteurs les plus anciens au-delà de `max - 1` sandboxes, puis copie le modèle : ids `md5(nouveau workspace || ancien id)` mis au format UUID v4 (`demo_uuid` ; version et variante forcées depuis `0008_demo_uuid_v4`, car `z.uuid()` les exige), visiteur substitué (`demo_user`), `payload` des événements remappés (`demo_payload` : colonnes, versions, tags, assigné, dates), horodatages + `now() - anchored_at`, dates + le même nombre de jours UTC ; événements insérés dans l'ordre des ids. |
| Trigger `user_delete_demo_sandboxes` | `BEFORE DELETE ON "user"` : supprime les projets puis les workspaces des sandboxes de l'utilisateur. Une sandbox vit donc aussi longtemps que son visiteur. |

## 3. Requêtes clés

### 3.1 Grid projet — VALIDATED (D-16, D-23)
```sql
SELECT (created_at AT TIME ZONE $tz)::date AS day, COUNT(DISTINCT task_id) AS count
FROM task_event
WHERE project_id = $projectId
  AND created_at >= now() - interval '1 year'      -- fenêtre : P-19 / O-14
GROUP BY day;
```
**Fait** (phase 7, D-58) : `AND actor_id IS NOT NULL` (les événements système ne comptent pas, O-12) ; la fenêtre part
du début du lundi d'il y a 52 semaines **dans le fuseau du viewer** (`($start::date)::timestamp AT TIME ZONE $tz`,
O-14) ; jour rendu en `to_char(…, 'YYYY-MM-DD')`. Le fuseau est un paramètre : Postgres ne voit pas deux paramètres
comme la même expression, donc la requête groupe et trie par position (`GROUP BY 1`).

### 3.2 Grid user — VALIDATED (D-08, D-12, D-23)
```sql
SELECT (created_at AT TIME ZONE $tz)::date AS day, COUNT(DISTINCT task_id) AS count
FROM task_event
WHERE type = 'completed'
  AND credited_user_id = $targetUserId
  AND project_id = ANY($projetsAccessiblesAuViewer)  -- D-12 : confidentialité
  AND created_at >= now() - interval '1 year'
GROUP BY day;
```
`$projetsAccessiblesAuViewer` = projets des workspaces où le viewer est owner ou admin, plus les projets où il figure
dans `project_member` (D-09). Pour sa propre grid, ce sont tous ses projets, avec un filtre optionnel par workspace ou projet.
Comptage double si une task est rouverte puis terminée un autre jour : OPEN O-13. **RÉSOLU → D-58** : chaque jour
compte.
**Fait** (phase 7) : `$projetsAccessiblesAuViewer` est une sous-requête (`viewerProjectIds`, à côté de
`resolveProjectAccess`), y compris pour sa propre grid (projets auxquels on a accès **aujourd'hui** ; choix à valider,
D-59) ; le filtre workspace / projet s'y ajoute (`organization.slug`, `project.key`).
**Profil, D-71** (2026-11-18) : la répartition par type (BR-171) est une requête de plus dans le même `db.batch`
(`userTypesQuery`) : mêmes conditions, `INNER JOIN task` (les tasks purgées sortent), `GROUP BY task.type`,
`COUNT(DISTINCT (task_id, day))` pour compter comme la grid. La série (BR-170) est calculée en TypeScript
(`streaksOf`) à partir des jours de la grid, sans requête.

### 3.3 Changelog — VALIDATED (D-13, D-14)
Versions du projet ; pour chaque version : tasks avec `deleted_at IS NULL`, statut de catégorie `done` et
`type IN ('feat','fix','perf')`, regroupées par type (Features / Bug fixes / Performance). Versions released triées
par (major, minor, patch) décroissants ; versions planned dans « Upcoming » (croissantes : la prochaine en tête).
**Fait** (phase 6) : un `db.batch` en lecture de trois requêtes (projet, versions, tasks terminées visibles) ; le
regroupement est fait en TypeScript (`buildChangelog`). Le changelog **public** (D-56) se limite aux versions released
et résout le projet par une sous-requête (`organization.slug`, `project.key`, `changelog_public = true`).

### 3.4 Statistiques — VALIDATED (D-28)
- Progression de version : `COUNT(*) FILTER (WHERE category = 'done') / COUNT(*)` par version.
- Répartition par statut et par type ; tasks en retard (`due_date < today AND category <> 'done'`).
- Vélocité : nombre d'événements `completed` par semaine sur 12 semaines (depuis `task_event`).
**Fait** (phase 7, D-59) : la progression vient de `findVersions` (phase 6, deux `db.$count` par version). Les quatre
autres blocs sont lus dans un `db.batch` : colonnes avec `count(task.id)` en LEFT JOIN (colonnes vides incluses) ;
`GROUP BY type` ; tasks en retard avec `count(*) over ()` et `LIMIT 5` (`today` = date du jour dans le fuseau du
viewer) ; vélocité en `count(DISTINCT task_id)` par `date_trunc('week', created_at AT TIME ZONE $tz)` (semaines du
lundi), les semaines vides complétées en TypeScript.

### 3.5 Allocation du numéro de task — VALIDATED (compteur D-20) / PROPOSED (CTE P-11)
```sql
WITH seq AS (UPDATE project SET task_seq = task_seq + 1 WHERE id = $p RETURNING task_seq)
INSERT INTO task (..., number) SELECT ..., seq.task_seq FROM seq RETURNING *;
```
(À écrire en Drizzle si les CTE modifiantes sont supportées, sinon avec le template `sql` : H-19.)
**Fait** (phase 4, D-53, P-11 non validée) : un `db.batch` [`UPDATE project SET task_seq = task_seq + 1` ;
`INSERT INTO task (…, number) VALUES (…, (select task_seq from project where id = $p))` ; tags ; événements]. Le verrou
de ligne pris par l'UPDATE sérialise les créations simultanées. H-19 : Drizzle 0.45 n'accepte pas un UPDATE dans
`$with` au niveau des types ; les écritures dépendantes passent par le template `sql`.

### 3.6 My tasks — VALIDATED (D-68), fait le 2026-11-17
- Liste : `task` ⨝ `task_status` ⨝ `project` ⟕ `version`, `assignee_id = $me AND deleted_at IS NULL AND
  category <> 'done' AND project_id IN (projets visibles du workspace)`, triée `due_date ASC NULLS LAST`, clé du
  projet, numéro ; `LIMIT 501` (500 affichées). Puis les colonnes des projets de la liste (`task_status WHERE
  project_id IN (…)`), dans l'ordre du board. Index utilisé : `task_assignee_id_idx`.
- Badge : `count(*)` sur les mêmes conditions avec `due_date <= today` (jour du viewer, D-23).
- Groupes calculés en TypeScript (`my-tasks.rules.ts`), pas en SQL.

### 3.7 Top contributors — VALIDATED (D-69), fait le 2026-11-17
Un `db.batch` de trois requêtes : les personnes qui ont accès au projet (`member` ⨝ `user` du workspace, rôle
owner / admin ou `EXISTS project_member`) ; les complétions `count(DISTINCT task_id)` par `credited_user_id` et jour
du viewer (`completed`, depuis le premier jour de la fenêtre) ; les tasks touchées `count(DISTINCT task_id)` par
`actor_id` non nul. Fenêtre : 30 jours du viewer, aujourd'hui compris (P-36). Classement en TypeScript
(`rankContributors`). Index utilisés : `task_event_project_id_created_at_idx`.

## 4. Volumétrie — HYPOTHESIS
- Une task ≈ 1–2 Ko ; un événement ≈ 150 octets (H-05).
- 10 projets × 500 tasks × 20 événements ≈ **30 Mo** avec les index (H-05).
- Une sandbox démo (~300 tasks, ~3 000 événements) ≈ **~2 Mo** avec les index (estimation de Claude : H-06).
  **200 sandboxes ≈ 400 Mo**, à comparer au quota Neon réel (H-04 ; risque C-10).
  **Mesuré en phase 9** (branche `dev`) : 305 tasks, 2 731 événements, 590 commentaires ; ≈ 600 Ko de données,
  ≈ 1,2 Mo avec les index ; **200 sandboxes ≈ 240 Mo**. Un événement pèse ≈ 165 octets (`payload` compris).
