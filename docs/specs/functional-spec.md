# Spécification fonctionnelle et règles métier

> Statuts : voir [../INDEX.md](../INDEX.md#statuts-utilisés-partout). Chaque règle porte un identifiant `BR-xxx`, un statut
> et une référence (brief initial, D-xx validée, P-xx proposée, O-xx ouverte).
> Le *pourquoi* est dans [../decisions/decision-log.md](../decisions/decision-log.md). Le schéma est dans
> [../architecture/data-model.md](../architecture/data-model.md).

## 1. Workspaces

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-001 | Un workspace contient des projets. Il est implémenté comme une *organization* Better-auth (nom, slug unique). | VALIDATED | D-02 |
| BR-002 | Rôles du workspace : `owner`, `admin`, `member`. | VALIDATED | D-09 |
| BR-003 | Un owner ou admin du workspace **voit tous les projets** du workspace. | VALIDATED | D-09 |
| BR-004 | Un simple member du workspace ne voit **que** les projets où il figure dans `project_member`. | VALIDATED | D-09, brief |
| BR-005 | Les invitations se font par **lien copiable** (rôle prédéfini, expiration 7 j), sans email. L'admin transmet le lien lui-même. | VALIDATED | D-10 |
| BR-005b | Chaque lien est **lié à l'email** saisi par l'admin : seul un compte avec cet email peut l'accepter. Rôles proposés : member, admin. | Constat d'implémentation (Better Auth) | C-16 |
| BR-006 | Une personne invitée qui ouvre le lien rejoint directement le bon workspace (après inscription si besoin). | VALIDATED | D-29 |
| BR-007 | Après inscription : onboarding « créer un workspace » ou « rejoindre via lien ». Pas de workspace personnel automatique. | VALIDATED | D-29 |
| BR-008 | URLs préfixées par le workspace : `/w/$workspace/p/$KEY/…` | VALIDATED | D-29 |
| BR-009 | Le workspace actif est déduit de l'URL, et non de `session.activeOrganizationId`. | PROPOSED | P-13 |
| BR-010 | Seuls les **owners et admins** du workspace peuvent créer un projet. | VALIDATED | D-37 (O-04) |
| BR-011 | Un membre qui perd l'accès à un projet (retrait du workspace ou du projet, rétrogradation) est **désassigné** de ses tasks, avec un événement `assigned` ; les grids passées ne changent pas. Quitter le workspace supprime ses rôles projet. | VALIDATED | D-41, D-42 (O-05, O-06) |
| BR-012 | Supprimer un workspace supprime en cascade ses projets et tout leur contenu. | VALIDATED | D-22 |

## 2. Projets

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-020 | Un projet a un titre et une description. | VALIDATED | brief |
| BR-021 | Un projet a des **membres attribués**, qui peuvent voir le projet, créer et voir ses tasks. | VALIDATED | brief |
| BR-022 | Rôles du projet : `admin`, `member` (table `project_member`). | VALIDATED | D-09 |
| BR-023 | **Rôle effectif** sur un projet = max(rôle workspace, rôle projet). | VALIDATED | D-09 |
| BR-024 | Un projet a une **clé** courte (ex. `TSK`), unique dans le workspace. | VALIDATED | D-20 |
| BR-025 | Format de clé `^[A-Z][A-Z0-9]{1,5}$`. | PROPOSED (vérifié en Zod à la création, sans contrainte en base : D-51) | P-28 |
| BR-026 | Un projet peut rendre son changelog **public** (interrupteur, **désactivé par défaut**). | VALIDATED | D-15 |
| BR-027 | Un projet affiche une barre de progression et des statistiques (voir §9). | VALIDATED | brief, D-28 |
| BR-028 | Un projet affiche une grid de contribution (voir §8). | VALIDATED | brief, D-16 |
| BR-029 | Pour être ajouté à un projet, il faut être membre du workspace. | VALIDATED | D-41 (O-05) |
| BR-030 | La version du projet est sa **dernière version released** (la plus haute en semver), calculée et affichée en badge (`v1.0.1`). Avant la première release, aucune. | VALIDATED | D-50 (O-11) |
| BR-031 | Seuls les **owners et admins du workspace** peuvent supprimer un projet (comme la création). Confirmation en tapant la clé. | VALIDATED | D-50 |
| BR-032 | La **clé** d'un projet ne change pas après sa création ; le nom et la description restent modifiables. | VALIDATED | D-50 |

## 3. Versions

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-040 | Un projet a plusieurs versions au format **semver** (ex. 1.1.2), validé par Zod. | VALIDATED | brief, D-14 |
| BR-041 | Tri des versions par major / minor / patch (numérique, pas lexical). | VALIDATED | D-14 |
| BR-042 | Cycle de vie : `planned` → `released` (avec date de release). | VALIDATED | D-14 |
| BR-043 | Une version **released est verrouillée** : on ne peut plus y ajouter de task ni rouvrir celles qui y sont. Pour corriger, on crée une nouvelle version (ex. 1.0.2). | VALIDATED | D-14 |
| BR-044 | Un **admin** peut « dé-publier » une version en cas d'erreur. | VALIDATED | D-14 |
| BR-045 | À la release, une fenêtre liste les tasks **non terminées** de la version et les déplace vers la **prochaine version planned** (choix par défaut) ou vers le **backlog**. Le déplacement est atomique, avec un événement par task. | VALIDATED | D-21 |
| BR-046 | Le changelog publié ne contient donc que des tasks terminées. | VALIDATED | D-21 |
| BR-047 | Une task d'une version released refuse **toute** modification et tout déplacement ; on peut encore la commenter. Pour corriger, un admin dé-publie la version. | VALIDATED | D-45 (O-09, P-31) |
| BR-048 | Seule une version **planned** peut être supprimée ; ses tasks reviennent au backlog (`version_id` à NULL). Une version released doit d'abord être dé-publiée. | VALIDATED | D-44 (O-08) |
| BR-049 | Une version planned peut avoir une date cible (`target_date`), affichée en jalon dans le Gantt ; un admin la fixe ou la retire tant que la version est planned. Une version released est placée à son jour de release. Fait en phase 8. | VALIDATED | D-60 (P-27) |
| BR-050 | Pas de versions pre-release (`1.0.0-beta.1`) en v1 : `MAJOR.MINOR.PATCH` uniquement. | VALIDATED | D-46 (O-03) |
| BR-051 | Seuls les admins du projet gèrent les versions, publication comprise. | VALIDATED | D-17 |

## 4. Tasks

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-060 | Tasks et issues forment **une seule entité** `task`, distinguée par son `type`. | VALIDATED | D-01 |
| BR-061 | Champs : titre, description, commentaires, statut, tags, type, sub-tasks, dates, version, assigné. | VALIDATED | brief, D-07, D-08 |
| BR-062 | La version est **optionnelle**. Une task sans version est dans le **backlog / triage**. *Cela remplace la règle du brief « les tasks sont systématiquement attribuées à une version » (voir C-01).* | VALIDATED | D-01 |
| BR-063 | Une task attribuée à la version X apparaît dans la section X du changelog si elle est terminée et de type visible. | VALIDATED | brief, D-13 |
| BR-064 | `type` ∈ enum Conventional Commits. Liste exacte proposée : feat, fix, perf, refactor, chore, docs, style, test, ci. | VALIDATED (principe) / PROPOSED (liste exacte) | D-13, P-26 |
| BR-065 | Dates : `start_date` et `due_date` **optionnelles**, plus `completed_at` renseignée automatiquement au passage en done. `created_at` reste technique. | VALIDATED | D-07 |
| BR-066 | `start_date` ≤ `due_date` quand les deux existent. Vérifié par Zod, par le serveur (contre la date enregistrée quand une seule change) et par la contrainte `task_dates_check`. Fait en phase 8. | VALIDATED | D-60 (P-28 en partie) |
| BR-067 | **Un seul assigné** (nullable). | VALIDATED | D-08 |
| BR-068 | Chaque task a un **numéro séquentiel par projet**, affiché `KEY-number` (ex. `TSK-42`), alloué de façon atomique. | VALIDATED | D-20 |
| BR-069 | Description et commentaires en **Markdown**, rendus sans HTML brut. | VALIDATED | D-19 |
| BR-070 | Tags : propres au projet, créés et gérés par les **admins du projet**. Une task peut avoir plusieurs tags. Nom unique par projet, insensible à la casse (PROPOSED). | VALIDATED (principe) | brief, D-17, P-28 |
| BR-071 | Une task supprimée est **soft-deleted** (`deleted_at`) : toast « Annuler », puis purge définitive après 30 j par le cron. Fait en phase 4 (toast « Undo », restauration avec les mêmes droits que la suppression) ; purge horaire faite en phase 9, qui **garde les événements** de la task (D-62). | VALIDATED | D-22, D-53 |
| BR-072 | Une suppression ne modifie pas les grids passées. | VALIDATED | D-22 (mécanisme P-09, voir C-08) |
| BR-073 | Limites de longueur : titre ≤ 200, description ≤ 20 000, commentaire ≤ 5 000 caractères. | VALIDATED | D-48 (P-12) |
| BR-074 | Au plus **100 sub-tasks** et **1 000 commentaires** par task, vérifiés dans la requête d'insertion. Pas de plafond de tasks par projet. | VALIDATED | D-52 (O-28) |
| BR-075 | Une task créée directement dans une colonne done est terminée tout de suite (`completed_at` + événement `completed` crédité à l'assigné). Une task restaurée ne revient pas dans une version released. Une task dont le statut change va en fin de sa nouvelle colonne. | PROPOSED (implémenté en phase 4) | D-53 |

### 4.1 Sub-tasks
| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-080 | Une sub-task est un élément de **checklist** : titre, coché ou non, position. Pas de statut, d'assigné ni de dates propres. | VALIDATED | D-06 |
| BR-081 | Si une task a des sub-tasks, une **barre de progression** s'affiche : cochées / total. | VALIDATED | brief, D-06 |

### 4.2 Commentaires (« petit chat »)
| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-090 | Envoi optimiste ; rafraîchissement toutes les ~5 s **uniquement quand le panneau est ouvert**, et au retour sur l'onglet. Pas de temps réel en v1. | VALIDATED | D-18 |
| BR-091 | Un member supprime **ses** commentaires ; un admin peut supprimer tous les commentaires. | VALIDATED | D-17 |
| BR-092 | Un commentaire **n'est pas éditable** en v1 : on le supprime et on le réécrit. | VALIDATED | D-52 (O-16) |
| BR-093 | Pas de mentions `@` en v1. | VALIDATED | D-52 (O-27) |

## 5. Statuts (colonnes du kanban)

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-100 | Les colonnes sont **personnalisables par projet** (nom, couleur, ordre). | VALIDATED | D-05 |
| BR-101 | Chaque colonne a une **catégorie** fixe : `todo`, `in_progress` ou `done`. | VALIDATED | D-05 |
| BR-102 | Colonnes créées par défaut : Backlog, Todo, In progress, Review, Done. | VALIDATED | D-05 |
| BR-103 | Une task est « terminée » si sa colonne est de catégorie **done**, quel que soit le nom de la colonne. Le changelog, les grids et les stats reposent sur cette catégorie. | VALIDATED | D-05 |
| BR-104 | Passage vers une colonne done : `completed_at = now()` + événement `completed` qui crédite **l'assigné du moment**. Retour hors done : `completed_at = NULL` + événement `reopened`. Phase 4 (a minima, D-53) : le retour hors done n'écrit que `status_changed`. | VALIDATED (crédit, D-08) / PROPOSED (événement `reopened`, P-08) | D-07, D-08, D-53 |
| BR-105 | Un projet doit garder au moins une colonne de catégorie done. | PROPOSED | P-28 |
| BR-106 | Supprimer une colonne qui contient des tasks : l'admin choisit une colonne de destination, les tasks y sont déplacées en lot atomique, puis la colonne est supprimée. | VALIDATED | D-43 (O-07) |
| BR-107 | Seuls les admins du projet gèrent les colonnes. | VALIDATED | D-17 |
| BR-108 | À la suppression d'une colonne (BR-106), la colonne de destination doit être de la **même catégorie** ; la catégorie d'une colonne qui contient des tasks ne change pas. Ainsi un réglage ne termine ni ne rouvre de tasks en masse. | PROPOSED (implémenté en phase 3) | P-32 |
| BR-109 | Ordre des colonnes par clé fractionnaire (`fractional-indexing`), calculée par le serveur à partir des voisins ; une seule ligne modifiée par déplacement. | VALIDATED | D-50 (P-04 en partie) |

## 6. Changelog

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-120 | Chaque projet génère une page changelog. | VALIDATED | brief |
| BR-121 | Pour chaque version, le changelog liste les tasks **terminées** (catégorie done), **non supprimées** et **versionnées**. | VALIDATED | brief, D-01, D-05 |
| BR-122 | **Mapping fixe**, identique pour tous les projets : `feat` → « Features », `fix` → « Bug fixes », `perf` → « Performance ». Les autres types sont masqués. | VALIDATED | D-13 |
| BR-123 | Affichage : versions **released** (triées par semver), puis une section « Upcoming » pour les versions planned. | VALIDATED | D-14 |
| BR-124 | Changelog **public** optionnel (interrupteur par projet, désactivé par défaut), accessible sans connexion. | VALIDATED | D-15 |
| BR-125 | URL publique : `/changelog/$ws/$KEY` (ex. `/changelog/acme/TSK`). 404 si le projet n'existe pas ou garde son changelog privé. | VALIDATED | D-56 (C-06) |
| BR-126 | Fraîcheur du changelog public : `Cache-Control: public, s-maxage=60, stale-while-revalidate=600`, sans purge ; un changement est visible en 60 s au plus. Effectif en cache partagé seulement avec un domaine personnalisé (H-11). | VALIDATED | D-56 (C-05, P-16) |
| BR-127 | Notes de release en Markdown par version, affichées en tête de la version ; modifiables tant que la version est planned (et dans la fenêtre de release), verrouillées une fois released. | VALIDATED | D-56 (O-10) |
| BR-128 | Le changelog **public** ne montre que les versions **released** (pas de section « Upcoming ») ; le changelog privé garde « Upcoming ». | VALIDATED | D-56 |

## 7. Vues

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-140 | Les tasks d'un projet s'affichent en **kanban**, **gantt** ou **liste**. | VALIDATED | brief |
| BR-141 | Gantt : affiche les tasks qui ont des dates ; les autres vont dans une section « non planifiées / Unscheduled ». Les versions apparaissent en jalons. | VALIDATED | D-07 |
| BR-142 | Gantt : une task avec seulement une `due_date` s'affiche en losange. | VALIDATED | D-60 (P-05) |
| BR-143 | Les filtres (statut, type, tag, assigné, version) sont partagés par les trois vues et placés dans l'URL : `/w/$ws/p/$KEY/tasks?view=list&status=…`. Fait pour la liste en phase 4. | VALIDATED | D-52 (P-06 en partie) |
| BR-144 | Détail d'une task : route canonique `/w/$ws/p/$KEY/tasks/$number` (page complète, lien partageable) **et** Sheet `?task=42` au-dessus du board. | VALIDATED | D-47 (C-07) |
| BR-145 | Kanban : une colonne par statut, cartes dans l'ordre de leur clé fractionnaire. Un déplacement envoie la colonne et les **voisins** de la carte ; le serveur calcule la clé entre eux (une seule ligne modifiée). Changer de colonne suit BR-104 ; un déplacement dans la colonne n'écrit pas d'événement. Une task verrouillée (D-45) ne se déplace pas. Fait en phase 5. | VALIDATED | D-54 (P-04) |
| BR-146 | Kanban : 100 cartes par colonne, puis un bouton « Load more » (par 100, jusqu'à 2 000). | VALIDATED | D-54 (P-04) |
| BR-147 | Kanban accessible (WCAG AA) : déplacement au clavier depuis la poignée de la carte, annonces pour lecteur d'écran, menu « Move up / Move down / Move to… » comme alternative au glisser. | VALIDATED | D-54 (O-21 en partie) |
| BR-148 | Gantt : une task avec seulement une `start_date` s'affiche en **barre d'un jour** « ouverte » ; l'étirer vers la droite lui donne une échéance. | VALIDATED | D-60 |
| BR-149 | Gantt : zooms jour, semaine (par défaut) et mois, dans l'URL (`?zoom=`). Glisser une barre la déplace, glisser ses bords change le début ou l'échéance, sans jamais croiser (BR-066) ; au clavier, flèches = déplacer d'un jour, Maj + flèches = échéance. Une task verrouillée (D-45) ne bouge pas. Les jalons ne sont pas filtrés. Fait en phase 8. | VALIDATED | D-60, D-61 |

### 7.1 Palette ⌘K, raccourcis et accessibilité (phase 10)

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-150 | Palette ⌘K (⌘K / Ctrl+K, « / », bouton « Search » de l'en-tête) : pages du projet courant, action « New task » (si `task.create`), projets **visibles** du workspace, workspaces, profil, aide. Les tasks sont cherchées sur le serveur dans **tous les projets visibles du workspace courant** (BR-003, BR-004) : par titre (sous-chaîne, sans tenir compte de la casse), par clé `ORB-42` ou par numéro `42` / `#42` ; tasks supprimées exclues ; 20 résultats au plus, la clé ou le numéro exact d'abord, puis les plus récemment modifiées. Choisir une task ouvre sa Sheet (`?task=`). | VALIDATED | D-27, D-64 |
| BR-151 | Raccourcis : `c` nouvelle task (formulaire via `?new`), `/` recherche (⌘K), `g l` / `g k` / `g g` liste / board / Gantt en gardant les filtres, `?` aide. Lettres seules désactivées pendant la saisie dans un champ et quand une fenêtre, une Sheet ou un menu est ouvert ; ⌘K marche partout. Hors d'un projet, `c` et `g …` affichent un message. | VALIDATED | D-64 (P-20) |
| BR-152 | Toute l'application vise **WCAG 2.2 AA** : lien d'évitement, focus visible (contour ≥ 3:1), texte ≥ 4,5:1, titre de page unique par page, changement de page annoncé, reflow sans défilement horizontal à 320 px (sauf board, Gantt, tableaux), toasts mis en pause au survol ou au focus, mouvements réduits si demandé. | VALIDATED | D-64 (O-21) |

### 7.2 My tasks (2026-11-17)

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-153 | Page **My tasks** `/w/$ws/my-tasks` : les tasks **assignées au viewer**, non supprimées et hors colonnes done, dans les projets **visibles** du workspace courant (BR-003, BR-004). Filtre par projet dans l'URL (`?project=KEY`). | VALIDATED | D-68 |
| BR-154 | Groupes, dans le fuseau du viewer (D-23), une task dans le **premier** qui s'applique : *Overdue* (échéance passée) → *In progress* (colonne `in_progress`) → *Today* → *Next 7 days* (demain à J+7) → *Later* → *No due date*. Seule la `due_date` place une task. Dans un groupe : échéance la plus proche, puis clé du projet, puis numéro. | VALIDATED | D-68 |
| BR-155 | Le statut se change sur place (colonnes du projet de la task, mêmes règles que `updateTask`) ; une task passée en done reste à sa place, barrée, jusqu'au prochain chargement. | VALIDATED | D-68 |
| BR-156 | Badge de « My tasks » dans la sidebar : tasks ouvertes dues **aujourd'hui ou avant**, quelle que soit leur colonne ; rafraîchi après toute modification. Raccourci `g m` et entrée ⌘K « My tasks » (dans un workspace). | VALIDATED (badge, `g m`, ⌘K) / PROPOSED (compte quelle que soit la colonne, P-36) | D-68, P-36 |

## 8. Grids de contribution

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-160 | **Grid projet** : une case = nombre de **tasks distinctes** touchées ce jour-là (créées, modifiées, déplacées, commentées, terminées). 20 modifications de la même task le même jour comptent pour 1. | VALIDATED | D-16 |
| BR-161 | La source des grids est la table d'événements **`task_event`** (append-only), qui sert aussi d'historique de la task. | VALIDATED | D-16 |
| BR-162 | **Grid user** : nombre de tasks **assignées à l'utilisateur** qu'il a menées à done. Le crédit va à l'assigné **au moment** de la transition, peu importe qui a déplacé la task, et ne change pas en cas de réassignation ultérieure. | VALIDATED | brief, D-08 |
| BR-163 | La grid user couvre tous les projets **ou** un projet / workspace spécifique (filtre). | VALIDATED | brief, D-12 |
| BR-164 | **Confidentialité** : quand A consulte la grid de B, il ne voit que l'activité de B sur les projets auxquels **A a aussi accès**. Chacun voit sa propre grid complète. Fait en phase 7 : « complète » = tous les projets auxquels on a **actuellement** accès (un projet quitté ne compte plus) : choix à valider (D-59). | VALIDATED | D-12 |
| BR-165 | Les jours sont calculés dans le **fuseau du viewer** (`user.timezone`, détecté par le navigateur, modifiable). | VALIDATED | D-23 |
| BR-166 | Fenêtre : un an glissant, les 53 dernières semaines jusqu'à aujourd'hui. Semaines commençant le lundi : choix de la phase 7 (PROPOSED). | VALIDATED | D-58 (O-14, P-19) |
| BR-167 | Grid projet : tous les événements écrits par une personne comptent (created, updated, status_changed, completed, commented, assigned, version_changed). Les événements système (désassignation automatique, D-42) ne comptent pas ; cocher une sub-task, supprimer ou restaurer une task n'écrit pas d'événement et ne compte pas. | VALIDATED | D-58 (O-12) |
| BR-168 | Grid user : chaque passage en done compte le jour où il a lieu, au plus une fois par task et par jour. Terminée, rouverte puis terminée un autre jour : deux jours comptés. | VALIDATED | D-58 (O-13) |
| BR-169 | La page profil `/u/$userId` est visible par soi-même et par qui partage au moins un workspace avec l'utilisateur ; 404 sinon (compte inexistant compris). | VALIDATED | D-58 (O-15) |
| BR-170 | **Série (streak)** du profil : jours consécutifs avec au moins une task créditée (BR-162, BR-168), dans le fuseau du viewer (BR-165). La série en cours se termine aujourd'hui, ou hier tant qu'aujourd'hui n'en a pas encore. Affichée avec la plus longue série de la fenêtre (BR-166). Même filtre et même confidentialité que la grid (BR-163, BR-164). | VALIDATED | D-71 |
| BR-171 | **Répartition par type** du profil : les tasks de la grid user (même crédit, fenêtre, filtre et confidentialité, au plus une fois par task et par jour) groupées par leur type **actuel** ; une task purgée (D-22, D-62) n'a plus de type et n'est pas comptée. | VALIDATED | D-71 |

## 9. Statistiques du projet

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-180 | La barre de progression principale suit la **version courante** = la **prochaine version planned** (terminées / total). Fait en phase 7 (vue d'ensemble). | VALIDATED | D-28 |
| BR-181 | Chaque version a sa propre barre dans la liste des versions. Fait en phase 6 (page des versions : « n/m done »). | VALIDATED | D-28 |
| BR-182 | Statistiques : répartition par statut et par type, tasks **en retard** (`due_date` passée et pas done), **vélocité** (tasks terminées par semaine sur 12 semaines). | VALIDATED | D-28 |
| BR-183 | Calcul en SQL agrégé, une requête par bloc. Fait en phase 7 : les quatre blocs de BR-182 dans un seul `db.batch` (un aller-retour). | VALIDATED (texte de l'option D-28) | D-28, D-59 |
| BR-184 | **Top contributors** (vue d'ensemble) : les 3 personnes qui ont mené le plus de tasks à done sur les **30 derniers jours** (crédit de la grid user, BR-162, au plus une fois par task et par jour, BR-168), à égalité par tasks touchées (BR-167), puis par nom. Seules les personnes qui ont **actuellement accès** au projet et au moins une task terminée sont classées. | VALIDATED (fenêtre en jours du viewer, aujourd'hui compris : PROPOSED P-36) | D-69, P-36 |
| BR-185 | Sous le top, la ligne « You » donne le rang du viewer s'il n'est pas dans le top et a au moins une task terminée sur la période. Chaque ligne : rang, avatar, nom (lien vers le profil), tasks terminées, tasks touchées, courbe des complétions par jour. | VALIDATED | D-69 |

## 10. Démo

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-200 | Le bouton « Try demo » crée un utilisateur **anonyme** et une **sandbox personnelle** copiée d'un modèle. Fait en phase 9 (« Try the demo » sur la landing ; un visiteur déjà dans la démo retrouve sa sandbox). | VALIDATED | D-03, D-63 |
| BR-201 | Sandbox **purgée après 24 h** (cron), avec l'utilisateur anonyme. Fait en phase 9 : la sandbox est supprimée avec son visiteur quelle que soit la raison (cron horaire, plafond, « End demo », inscription ou connexion depuis la démo). | VALIDATED | D-03, D-62 |
| BR-202 | La sandbox contient **4 bots** partagés (`is_bot`, sans connexion possible) et environ **un an d'activité antidatée** (seed déterministe, ~300 tasks, ~3 000 événements). Fait en phase 9 : 305 tasks, 2 731 événements, 2 projets. | VALIDATED | D-24 |
| BR-203 | Protection par **Turnstile**. **Plafond d'environ 200 sandboxes actives** : au-delà, la plus ancienne est supprimée. Fait en phase 9 (plafond appliqué dans la fonction de clonage). Un visiteur ne peut pas créer de workspace. | VALIDATED | D-30, D-63 |
| BR-204 | Mécanisme : fonction PL/pgSQL qui clone un workspace modèle en décalant les dates. | VALIDATED | D-62 (P-14) |
| BR-205 | Pas de conversion d'une sandbox en compte réel en v1 : s'inscrire ou se connecter depuis la démo supprime la sandbox, le nouveau compte part vide. | VALIDATED | D-62 (O-02) |

## 11. Authentification

| ID | Règle | Statut | Réf. |
|---|---|---|---|
| BR-220 | v1 : email / mot de passe **uniquement**, **sans vérification d'email**. | VALIDATED | D-04 |
| BR-221 | GitHub OAuth en **v2**. | VALIDATED | D-04 |
| BR-222 | Mots de passe hachés en **PBKDF2-SHA256 (WebCrypto)**, nombre d'itérations calibré sur le budget CPU. | VALIDATED | D-11 |
| BR-223 | Inscription protégée par Turnstile ; rate limit de Better-auth stocké en base. | VALIDATED | D-30 |
| BR-224 | **Pas de réinitialisation du mot de passe en v1** (pas de service d'email). | VALIDATED | D-36 (O-01) |
| BR-225 | Hash PBKDF2 au format versionné `pbkdf2$<iter>$<salt>$<hash>`, 10 000 itérations au départ ; compromis OWASP accepté et documenté. | VALIDATED | D-38 |

## 12. Matrice des droits — VALIDATED (D-09, D-17)

Rôle effectif sur un projet = max(rôle workspace, rôle projet). Owner et admin du workspace sont traités comme
**admin** sur tous les projets du workspace. La matrice est codée **une seule fois** dans `can(role, action)`
et testée unitairement (D-17) : `src/features/projects/project.rules.ts` (phase 2, D-49).

| Action | Non-membre | Member du projet | Admin du projet (ou owner / admin du workspace) |
|---|---|---|---|
| Voir le projet et ses tasks | ❌ (réponse **404**, D-48) | ✅ | ✅ |
| Créer une task | ❌ | ✅ | ✅ |
| Modifier / déplacer **n'importe quelle** task | ❌ | ✅ | ✅ |
| Supprimer **ses** tasks | ❌ | ✅ | ✅ |
| Supprimer les tasks **des autres** | ❌ | ❌ | ✅ |
| Commenter | ❌ | ✅ | ✅ |
| Supprimer **ses** commentaires | ❌ | ✅ | ✅ |
| Supprimer les commentaires des autres | ❌ | ❌ | ✅ |
| Gérer les versions (créer, publier, dé-publier) | ❌ | ❌ | ✅ |
| Gérer les tags | ❌ | ❌ | ✅ |
| Gérer les colonnes | ❌ | ❌ | ✅ |
| Gérer les membres du projet | ❌ | ❌ | ✅ |
| Réglages du projet (dont changelog public) | ❌ | ❌ | ✅ |
| Lire le changelog **public** (si activé) | ✅ | ✅ | ✅ |

Rejetés (Q17) : rôle `viewer` (R-17a) ; members limités à leurs propres tasks (R-17b).
Droits au niveau workspace : créer un projet, **supprimer un projet** et inviter sont réservés aux owners et admins du
workspace (BR-010 / D-37, BR-031 / D-50, BR-005). Un admin du projet qui n'est que member du workspace ne peut donc pas
supprimer le projet (`canDeleteProject`, `project.rules.ts`).
