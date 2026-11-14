# Vision produit — Taskr

> Statuts : voir [../INDEX.md](../INDEX.md#statuts-utilisés-partout). Les décisions D-xx / P-xx sont détaillées dans
> [../decisions/decision-log.md](../decisions/decision-log.md).

## 1. En une phrase

**VALIDATED** (brief initial) : Taskr est un **dashboard SaaS de gestion de projet** destiné principalement aux
**équipes de développeurs**. Il combine projets versionnés, tasks (kanban / gantt / liste), changelog généré
automatiquement par version et grids de contribution façon GitHub.

## 2. Nature du projet

| Élément | Statut | Détail |
|---|---|---|
| Projet **showcase** (portfolio) | VALIDATED | « Ce projet est un show case, il n'y aura pas de réel utilisateur. » |
| Pas de vrais utilisateurs | VALIDATED | Idem. Conséquence : un mode démo est nécessaire pour que le projet soit testable (D-03). |
| Coût minimal pour une première version | VALIDATED | « Je souhaite "payer" le moins possible pour une première version. » Voir [strategy.md](strategy.md). |
| Public visé = recruteurs / devs internationaux | HYPOTHESIS (H-21) | Cadrage proposé par Claude. Implicitement accepté via D-03 (démo sans inscription) et D-26 (UI en anglais), jamais formulé par le porteur. |

## 3. Objectifs qualité (formulés par le porteur)

**VALIDATED** : « une application **optimisée**, **rapide**, **sécurisée** et qui respecte **toutes les bonnes
pratiques de développement** ».

Comment ces objectifs se traduisent (détails dans l'architecture) :
- **Rapide / optimisé** : SSR à l'edge (Cloudflare Workers), requêtes agrégées en SQL, mises à jour optimistes,
  découpage du code (P-03, P-24).
- **Sécurisé** : contrôle d'accès applicatif centralisé (D-25), réponse 404 sur les ressources non accessibles (P-12),
  grids filtrées par accès (D-12), anti-abus (D-30), Markdown sans HTML brut (D-19), headers de sécurité (P-18).
- **Bonnes pratiques** : migrations versionnées (D-31), CI complète, tests de droits prioritaires (D-32).
- **Tension connue** : sécurité contre coût sur le hash des mots de passe (C-11 dans [../open-questions.md](../open-questions.md)).

## 4. Proposition de valeur (fonctions cœur)

Toutes **VALIDATED** (brief initial, affinées par le grilling) :
1. **Workspaces → projets** avec membres et rôles (D-02, D-09).
2. **Projets versionnés** (semver) avec cycle planned → released (D-14).
3. **Tasks** riches : type Conventional Commits, statut (colonne), tags, sub-tasks (checklist), commentaires,
   dates, assigné, version (D-01, D-05 à D-08, D-13, D-20).
4. **Trois vues** : kanban, gantt, liste.
5. **Changelog automatique** par version, à partir des tasks terminées de type feat / fix / perf (D-13), publiable (D-15).
6. **Grids de contribution** projet et utilisateur (D-08, D-12, D-16, D-23).
7. **Statistiques de projet** et barre de progression (D-28).

## 5. Périmètre

### v1 — VALIDATED
Tout le cœur ci-dessus, plus :
- authentification email / mot de passe **sans vérification d'email** (D-04) ;
- démo en sandbox personnelle éphémère (D-03, D-24) ;
- invitations par lien (D-10) ; onboarding créer / rejoindre un workspace (D-29) ;
- commentaires rafraîchis par polling (D-18) ;
- palette de commandes ⌘K et raccourcis clavier (D-27) ;
- UI **en anglais uniquement** (D-26).

### Plus tard
| Élément | Statut | Source |
|---|---|---|
| Connexion GitHub OAuth | VALIDATED pour **v2** | Réponse du porteur à Q4 : « on ajoutera la possibilité de connexion via github dans une v2 » |
| Temps réel des commentaires (Durable Objects + WebSocket) | PROPOSED pour v2 « si besoin » (P-25) | Texte de l'option choisie à Q18 |
| Dépendances entre tasks (flèches Gantt) | REJECTED pour v1 | Non sélectionné à Q27. Aucune décision pour v2. |
| Pièces jointes (R2) | REJECTED pour v1 | Non sélectionné à Q27 |
| Notifications in-app | REJECTED pour v1 | Non sélectionné à Q27 |
| Burn-up chart | REJECTED pour v1 | Option non choisie à Q28 |
| Traduction FR / EN | REJECTED pour v1 | Q26 : anglais seul, textes centralisés pour faciliter une traduction plus tard |
| Intégration GitHub (lien commits / PR ↔ tasks) | OPEN (O-25) | Jamais discutée. Voir C-12. |
| Business model / monétisation | OPEN (O-19) | Jamais discuté |

## 6. Glossaire

| Terme | Définition | Statut / réf. |
|---|---|---|
| **Workspace** | Espace d'équipe contenant des projets. Implémenté comme une *organization* Better-auth. Rôles owner / admin / member. | VALIDATED D-02, D-09 |
| **Projet** | Unité de travail d'un workspace : titre, description, clé courte (ex. `TSK`), membres, versions, tasks. | VALIDATED brief, D-20 |
| **Membre de projet** | Utilisateur ajouté au projet (`project_member`) avec le rôle admin ou member. | VALIDATED D-09 |
| **Rôle effectif** | max(rôle workspace, rôle projet). Un owner ou admin du workspace voit tous les projets. | VALIDATED D-09 |
| **Version** | Version semver d'un projet (ex. 1.1.2), statut `planned` ou `released`. | VALIDATED D-14 |
| **Task** | Unité de travail. Les « issues » sont des tasks : il n'y a **pas d'entité issue séparée**. | VALIDATED D-01 |
| **Backlog / triage** | Ensemble des tasks **sans version**. | VALIDATED D-01 |
| **Type** | Catégorie Conventional Commits (feat, fix, perf, chore, style, test, docs, refactor, ci…). | VALIDATED D-13 (liste exacte : P-26) |
| **Statut / colonne** | Colonne du kanban, personnalisable par projet, rattachée à une **catégorie** todo / in_progress / done. | VALIDATED D-05 |
| **Catégorie done** | Ce qui rend une task « terminée » pour le changelog, les grids et les stats, quel que soit le nom de la colonne. | VALIDATED D-05 |
| **Tag** | Étiquette personnalisée d'un projet, créée par un admin du projet. | VALIDATED brief, D-17 |
| **Sub-task** | Élément de checklist d'une task (titre + case à cocher). | VALIDATED D-06 |
| **Clé de task** | Identifiant lisible `KEY-number` (ex. `TSK-42`). | VALIDATED D-20 |
| **Changelog** | Page générée par projet, qui liste par version les tasks terminées de type feat / fix / perf. | VALIDATED brief, D-13, D-14 |
| **Release** | Passage d'une version de `planned` à `released`. La version est alors verrouillée. | VALIDATED D-14, D-21 |
| **Grid de contribution** | Calendrier façon GitHub (un an, une case par jour) qui affiche l'activité. | VALIDATED brief, D-16, D-08 |
| **task_event** | Journal append-only des événements sur les tasks. Alimente les grids, l'historique et la vélocité. | VALIDATED D-16 |
| **Sandbox démo** | Workspace pré-rempli, créé pour un visiteur anonyme et supprimé après 24 h. | VALIDATED D-03 |
| **Bot** | Utilisateur fictif (`is_bot`), sans connexion possible, partagé par les sandboxes. | VALIDATED D-24 |
| **Porteur** | Le porteur du projet, seul habilité à valider une décision. | — |
