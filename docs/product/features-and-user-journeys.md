# Fonctionnalités et parcours utilisateurs

> Statuts : voir [../INDEX.md](../INDEX.md#statuts-utilisés-partout). Les règles métier détaillées sont dans
> [../specs/functional-spec.md](../specs/functional-spec.md). Ce document décrit le **quoi** et le **flux**, pas les règles.

## 1. Catalogue des fonctionnalités

| # | Fonctionnalité | Version | Statut | Réf. |
|---|---|---|---|---|
| F-01 | Inscription / connexion email + mot de passe, sans vérification d'email | v1 | VALIDATED | D-04, D-11 |
| F-02 | Connexion GitHub OAuth | v2 | VALIDATED (report) | D-04 |
| F-03 | Mode démo « Try demo » : sandbox personnelle éphémère (24 h) avec bots et un an d'historique | v1 | VALIDATED (fait en phase 9) | D-03, D-24, D-30, D-62, D-63 |
| F-04 | Onboarding : créer un workspace ou rejoindre via un lien d'invitation | v1 | VALIDATED | D-29 |
| F-05 | Workspaces : membres, rôles owner / admin / member, invitations par lien (7 j) | v1 | VALIDATED | D-02, D-09, D-10 |
| F-06 | Projets : titre, description, clé courte, membres (admin / member), réglages | v1 | VALIDATED | brief, D-09, D-20 |
| F-07 | Colonnes kanban personnalisables, avec catégorie todo / in_progress / done | v1 | VALIDATED | D-05 |
| F-08 | Tags personnalisés du projet (gérés par les admins du projet) | v1 | VALIDATED | brief, D-17 |
| F-09 | Versions semver : planned → released, verrouillage, dé-publication par un admin | v1 | VALIDATED | D-14 |
| F-10 | Release : déplacement des tasks non terminées vers la version suivante ou le backlog | v1 | VALIDATED (fait en phase 6) | D-21 |
| F-11 | Tasks : titre, description Markdown, type, statut, tags, assigné, version (optionnelle), start / due, sub-tasks, commentaires, clé `KEY-n` | v1 | VALIDATED | brief, D-01, D-06, D-07, D-08, D-13, D-19, D-20 |
| F-12 | Barre de progression des sub-tasks sur une task | v1 | VALIDATED | brief, D-06 |
| F-13 | Commentaires en « petit chat » : envoi optimiste, polling ~5 s quand le panneau est ouvert | v1 | VALIDATED | brief, D-18 |
| F-14 | Soft delete des tasks avec « Annuler » ; purge à 30 j (qui garde l'historique) | v1 | VALIDATED (purge faite en phase 9) | D-22, D-62 |
| F-15 | Vue **Kanban** (drag & drop) | v1 | VALIDATED (fonction ; implémentation D-54, faite en phase 5) | brief, D-54 |
| F-16 | Vue **Liste** (tri, groupement, édition inline) | v1 | VALIDATED (fonction) / PROPOSED (détails P-03) | brief |
| F-17 | Vue **Gantt** (start → due, jalons de version, section « Unscheduled ») ; fait en phase 8 | v1 | VALIDATED | brief, D-07, D-60, D-61 |
| F-18 | Filtres partagés entre les trois vues | v1 | PROPOSED | P-06 |
| F-19 | Changelog privé du projet (versions released + section « Upcoming ») | v1 | VALIDATED (fait en phase 6) | brief, D-13, D-14 |
| F-20 | Changelog public (interrupteur par projet, désactivé par défaut ; versions released seulement) | v1 | VALIDATED (fait en phase 6) | D-15, D-56 |
| F-21 | Grid de contribution du projet | v1 | VALIDATED (fait en phase 7) | brief, D-16, D-23 |
| F-22 | Grid de contribution de l'utilisateur (tous projets, ou filtrée par workspace / projet), confidentialité par accès | v1 | VALIDATED (fait en phase 7) | brief, D-08, D-12, D-23 |
| F-23 | Vue d'ensemble du projet : progression de la version courante, barre par version, répartition statut / type, tasks en retard, vélocité sur 12 semaines | v1 | VALIDATED (fait en phase 7) | brief, D-28 |
| F-24 | Palette de commandes ⌘K + raccourcis clavier (`c`, `/`, `g l` / `g k` / `g g`, `?`) ; fait en phase 10 | v1 | VALIDATED (fonction D-27, liste des raccourcis D-64) | D-27, D-64 |
| F-25 | Historique d'une task (à partir de `task_event`) | v1 | VALIDATED (`task_event` sert aussi d'historique, Q16) | D-16 |
| F-26 | Page profil utilisateur avec sa grid (`/u/$userId`, visible avec un workspace commun) | v1 | VALIDATED (fait en phase 7) | D-58 |
| F-27 | Thème clair / sombre | v1 | PROPOSED | P-29 |
| F-28 | Temps réel des commentaires | v2 si besoin | PROPOSED | P-25 |
| F-29 | Dépendances entre tasks | — | REJECTED pour v1 | Q27 |
| F-30 | Pièces jointes | — | REJECTED pour v1 | Q27 |
| F-31 | Notifications in-app | — | REJECTED pour v1 | Q27 |
| F-32 | Burn-up chart | — | REJECTED pour v1 | Q28 |
| F-33 | Traduction FR / EN | — | REJECTED pour v1 (UI en anglais) | D-26 |
| F-34 | Réinitialisation du mot de passe | ? | OPEN | O-01 |
| F-35 | Conversion d'une sandbox démo en compte réel | — | REJECTED pour la v1 | D-62 (O-02) |
| F-36 | Notes de release libres par version (Markdown) | v1 | VALIDATED (fait en phase 6) | D-56 |
| F-37 | Intégration GitHub (commits / PR) | ? | OPEN | O-25 |
| F-38 | **My tasks** : tasks ouvertes assignées au viewer dans le workspace, groupées par échéance, statut modifiable sur place, badge dans la sidebar, `g m` | v1 | VALIDATED (fait le 2026-11-17) | D-68 |
| F-39 | **Top contributors** dans la vue d'ensemble du projet : top 3 sur 30 jours (tasks terminées), sparkline, rang du viewer | v1 | VALIDATED (fait le 2026-11-17) | D-69 |

## 2. Parcours utilisateurs

> Les **étapes** ci-dessous sont un découpage proposé par Claude (PROPOSED). Les **règles** qu'elles appliquent
> sont VALIDATED si elles renvoient à une D-xx.

### J-01 — Visiteur qui essaie la démo (sans inscription)
1. Arrive sur la landing `/` et clique sur « Try demo ».
2. Turnstile invisible (D-30) → création d'un utilisateur **anonyme** (D-03).
3. Clonage du workspace modèle : 4 bots coéquipiers, ~300 tasks, ~1 an d'activité antidatée (D-24 ; mécanisme P-14).
   Si 200 sandboxes sont déjà actives, la plus ancienne est supprimée (D-30).
4. Arrive dans le workspace démo, explore les vues, déplace des cartes, publie une version, consulte les grids.
5. Après 24 h, la sandbox et l'utilisateur anonyme sont purgés par le cron (D-03).
- Pas de conversion en compte réel (D-62) : s'inscrire depuis la démo la termine. Il peut aussi la terminer lui-même (« End demo »).

### J-02 — Inscription et création d'un workspace
1. `/sign-up` : email + mot de passe, sans vérification d'email (D-04), protégé par Turnstile (D-30).
2. Onboarding : « Create a workspace » (nom + slug) **ou** « Join via invite link » (D-29). Pas de workspace
   personnel automatique (REJECTED, R-29a).
3. Arrive sur `/w/$ws` (liste des projets, vide).

### J-03 — Rejoindre un workspace via un lien d'invitation
1. Un admin du workspace génère un lien (rôle prédéfini, expire après 7 j) et le transmet lui-même (D-10).
2. L'invité ouvre `/invite/$id`. S'il n'a pas de compte, il s'inscrit puis rejoint **directement** le bon workspace (D-29).
3. En tant que simple *member* du workspace, il ne voit que les projets où il a été ajouté (D-09).

### J-04 — Créer et configurer un projet (admin)
1. Crée un projet : nom, description, **clé** (ex. `TSK`) (D-20).
   - Seuls les owners et admins du workspace créent un projet (D-37).
2. Les colonnes par défaut sont créées : Backlog, Todo, In progress, Review, Done (D-05).
3. Gère les tags, les colonnes, les versions et les membres du projet (droits admin, D-17).
4. Option : active « changelog public » (désactivé par défaut, D-15).

### J-05 — Gérer les tasks au quotidien (member)
1. Ouvre `/w/$ws/p/$KEY/tasks` et choisit une vue (kanban / liste / gantt). Le détail d'une task s'ouvre en Sheet
   (`?task=42`) ou sur sa page `/w/$ws/p/$KEY/tasks/42` (D-47).
2. Crée une task (raccourci `c` ou ⌘K) : titre, type, statut, version (optionnelle → backlog), assigné, tags,
   dates, description Markdown.
3. Déplace la carte dans le kanban. Passer dans une colonne de catégorie *done* renseigne `completed_at` et
   crédite **l'assigné** (D-08).
4. Ouvre le détail : sub-tasks (barre de progression), commentaires (polling), historique.
5. Supprime une task (les siennes ; un admin peut supprimer toutes les tasks) → toast « Annuler » (D-17, D-22).

### J-06 — Publier une version (admin)
1. Depuis la page des versions, clique sur « Release » pour la version 1.1.2.
2. La fenêtre liste les tasks non terminées et propose de les déplacer vers la prochaine version planifiée
   (par défaut) ou vers le backlog (D-21).
3. La version passe en `released` et se verrouille (D-14). Le changelog affiche les tasks feat / fix / perf terminées (D-13).
4. En cas d'erreur, un admin peut dé-publier (D-14).

### J-07 — Consulter le changelog
- **Membre** : `/w/$ws/p/$KEY/changelog` : versions released triées par semver + section « Upcoming » (D-14).
- **Public** (interrupteur actif) : `/changelog/$ws/$KEY`, sans connexion, rendue en SSR, versions released seulement,
  `Cache-Control` court sans purge (D-15, D-56).

### J-08 — Consulter l'activité
1. Vue d'ensemble du projet : progression de la version courante, stats, grid du projet (D-16, D-28).
2. Sa propre grid : toute son activité, filtrable par workspace ou projet (D-12).
3. La grid d'un collègue : seulement l'activité sur les projets **auxquels le viewer a aussi accès** (D-12).
4. Les jours sont calculés dans le fuseau horaire du viewer (D-23).

### J-09 — Navigation clavier
- ⌘K : recherche de tasks et de projets, navigation, création rapide (D-27). Raccourcis proposés en P-20.
- Fait en phase 10 (D-64) : ⌘K / Ctrl+K ou « / » ouvre la palette ; taper `ORB-42` ou un mot du titre trouve une task
  dans les projets visibles du workspace, Entrée ouvre sa Sheet. `c` ouvre le formulaire de création, `g l` / `g k` /
  `g g` changent de vue en gardant les filtres, `?` liste les raccourcis (BR-150, BR-151).

### J-10 — Administration du workspace
- Gérer les membres et leurs rôles, générer ou révoquer des liens d'invitation (D-09, D-10).
- Retirer un membre (ou le rétrograder) le désassigne des tasks des projets auxquels il n'a plus accès, et quitter le
  workspace supprime ses rôles projet (D-41, D-42).
