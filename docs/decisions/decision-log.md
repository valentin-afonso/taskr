# Journal des décisions

> Statuts : voir [../INDEX.md](../INDEX.md#statuts-utilisés-partout).
>
> **Sources** : session de grilling du 2026-11-14 ([../history/2026-11-14-grilling-session.md](../history/2026-11-14-grilling-session.md)).
> Les décisions **D-01 à D-32** correspondent une à une aux questions **Q1 à Q32** posées au porteur. Chacune a été
> tranchée explicitement par le choix d'une option (ou par une réponse libre, signalée comme telle).
> Le texte des options choisies fait partie de la décision.
> Les décisions **D-33 et suivantes** viennent de sessions ultérieures. Leur source est indiquée dans chaque entrée.
>
> **Approbation globale** : le 2026-11-14, le porteur a répondu au plan d'architecture complet :
> « yes and use auto mode mais n'implémente rien pour le moment ». Cette approbation porte sur la **direction
> générale**. Elle **ne transforme pas** les propositions P-xx en décisions.
>
> **Règles** : ne jamais écraser une entrée. Pour changer une décision, ajouter une entrée avec `Remplace : D-xx`
> et compléter l'ancienne avec `Remplacée par : D-yy`.
> Identifiants des options rejetées : `R-<n° de question><lettre>`.

---

## Partie A — Décisions validées (D-01 à D-74)

### D-01 — Tasks et issues : une seule entité, version optionnelle
- **Statut** : VALIDATED (Q1, option recommandée choisie)
- **Contexte** : le porteur demandait si « tasks » et « issues » sont la même chose avec un type différent. Le brief
  impose aussi que « les tasks sont systématiquement attribuées à une version ».
- **Problème** : une issue signalée n'a souvent encore ni version ni assigné. Imposer une version empêche le triage.
- **Alternatives** :
  - ✅ une table `task` + `type`, version optionnelle ;
  - R-01a — version obligatoire avec une version « Unreleased » par défaut : REJECTED, il faut réassigner les tasks à chaque sortie ;
  - R-01b — deux entités `issue` / `task` avec conversion : REJECTED, plus de code et de jointures, peu d'intérêt.
- **Raisons** : modèle de Linear (« tout est une issue ») ; la différence réelle entre task et issue est le cycle de vie, pas la nature.
- **Conséquences** : `task.version_id` nullable ; backlog = tasks sans version ; le changelog ne reprend que les tasks
  **terminées ET versionnées**. **Remplace la règle du brief** « tasks systématiquement attribuées à une version » (C-01).

### D-02 — Tenancy : workspaces → projets
- **Statut** : VALIDATED (Q2). ⚠️ Le porteur a choisi **contre la recommandation de Claude**.
- **Contexte** : le brief ne mentionne que des projets avec des membres.
- **Problème** : savoir s'il faut une couche d'organisation au-dessus des projets.
- **Alternatives** :
  - ✅ workspaces (plugin `organization` de Better-auth : une organisation contient les projets) ;
  - R-02a — projets + membres seuls, sans workspace (recommandation de Claude : plus simple, droits en une jointure) : REJECTED.
- **Raisons** : le porteur n'a pas donné de justification explicite. Texte de l'option : « Plus "SaaS", mais ajoute une
  couche de droits et une organisation active à gérer en session ».
- **Conséquences** : deux niveaux de rôles (D-09), invitations au niveau workspace (D-10), onboarding (D-29),
  URLs `/w/$workspace/…` (D-29). La gestion de l'organisation active en session est contournée par P-13 (PROPOSED).

### D-03 — Démo : sandbox personnelle éphémère
- **Statut** : VALIDATED (Q3, option recommandée)
- **Contexte** : showcase sans vrais utilisateurs ; un visiteur doit pouvoir tester sans s'inscrire.
- **Problème** : rendre l'application testable sans que les visiteurs se gênent entre eux.
- **Alternatives** :
  - ✅ plugin `anonymous` de Better-auth, projet de démo copié par visiteur, purge après 24 h par Cron Trigger ;
  - R-03a — compte démo partagé : REJECTED, les visiteurs voient et cassent les données des autres ;
  - R-03b — pas de démo : REJECTED, gros frein pour un recruteur.
- **Raisons** : isolation entre visiteurs ; nettoyage automatique ; service gratuit.
- **Conséquences** : cron de purge (P-15), seed riche (D-24), anti-abus (D-30), risque de quota (C-10).

### D-04 — Authentification v1 : email / mot de passe seul, sans vérification ; GitHub en v2
- **Statut** : VALIDATED (Q4, **réponse libre** du porteur : « Simple email / mdp sans vérification d'email, on ajoutera
  la possibilité de connexion via github dans une v2 »)
- **Contexte** : le plan Workers Free limite le CPU à 10 ms (H-01), et le hash scrypt par défaut de Better-auth risque de dépasser cette limite (H-02).
- **Alternatives** :
  - option recommandée par Claude : GitHub + email / mot de passe en PBKDF2, **non retenue telle quelle** (GitHub reporté en v2, PBKDF2 tranché séparément en D-11) ;
  - R-04a — GitHub OAuth seul : REJECTED ;
  - R-04b — email / mot de passe avec emails transactionnels (Resend) : REJECTED pour v1 ;
  - R-04c — passer sur Workers Paid (5 $/mois) : REJECTED, contraire à l'objectif de coût.
- **Raisons** : simplicité et coût nul (pas de service d'email).
- **Conséquences** : pas de vérification d'email. La **réinitialisation du mot de passe** n'est pas tranchée (O-01) :
  l'option recommandée mentionnait « pas de reset en v1 », mais la réponse libre du porteur ne l'évoque pas.

### D-05 — Statuts : colonnes personnalisables avec catégorie
- **Statut** : VALIDATED (Q5, option recommandée)
- **Problème** : le changelog et les grids doivent savoir ce qu'est « done », même si les colonnes sont renommées.
- **Alternatives** : ✅ colonnes par projet avec une `category` todo / in_progress / done ; R-05a — enum fixe
  (backlog, todo, in_progress, review, done) : REJECTED, moins flexible.
- **Raisons** : modèle de Jira / Linear ; flexibilité sans ambiguïté sur « done ».
- **Conséquences** : table `task_status(project_id, name, color, category, position)` ; colonnes par défaut **Backlog,
  Todo, In progress, Review, Done** ; tout ce qui dépend de « done » se fonde sur la catégorie.

### D-06 — Sub-tasks : checklist simple
- **Statut** : VALIDATED (Q6, option recommandée)
- **Alternatives** : ✅ `subtask(task_id, title, done, position)` ; R-06a — vraies tasks enfants (`parent_id`, un niveau) :
  REJECTED, il faudrait décider de leur place dans le kanban, le Gantt et le changelog.
- **Raisons** : rapide, sans ambiguïté pour le kanban.
- **Conséquences** : barre de progression = cochées / total ; pas de statut, d'assigné ni de dates propres.

### D-07 — Dates : start, due et completed_at
- **Statut** : VALIDATED (Q7, option recommandée)
- **Contexte** : le brief prévoit « une date de création et une date de fin (optionnel) ».
- **Problème** : le Gantt a besoin d'une date de début *planifiée* ; utiliser `created_at` refléterait la date de saisie, pas le planning.
- **Alternatives** : ✅ `start_date` + `due_date` optionnelles + `completed_at` automatique ; R-07a — barre de
  `created_at` à `due_date` : REJECTED.
- **Conséquences** : le Gantt affiche les tasks datées, les autres vont dans une section « non planifiées » ; versions
  en jalons ; `completed_at` alimente les grids. **Étend le brief** (C-02). Date de jalon d'une version planned : P-27.

### D-08 — Un seul assigné ; crédit à l'assigné au moment du passage en done
- **Statut** : VALIDATED (Q8, option recommandée)
- **Contexte** : le brief définit l'activité d'un user comme « le nombre de tasks attribuées au user qu'il a effectuées (passées à done) ».
- **Alternatives** : ✅ un assigné, crédit figé dans l'événement ; R-08a — plusieurs assignés (table `task_assignee`) :
  REJECTED ; R-08b — crédit à la personne qui déplace la task : REJECTED.
- **Conséquences** : `task.assignee_id` nullable ; l'événement `completed` enregistre `credited_user_id` ; la grid ne
  change pas si on réassigne après coup.

### D-09 — Droits workspace × projet
- **Statut** : VALIDATED (Q9, option recommandée)
- **Problème** : combiner les rôles du workspace (D-02) et la règle du brief « les membres attribués pourront voir le projet ».
- **Alternatives** :
  - ✅ owner / admin du workspace voient tout ; un member du workspace ne voit que ses projets (`project_member`, rôle admin / member) ;
  - R-09a — tout le workspace voit tout : REJECTED, contredit le brief ;
  - R-09b — accès strictement par projet, même pour les admins : REJECTED.
- **Conséquences** : rôle effectif = **max(rôle workspace, rôle projet)**.

### D-10 — Invitations par lien copiable
- **Statut** : VALIDATED (Q10, option recommandée)
- **Contexte** : aucun service d'email en v1 (D-04).
- **Alternatives** : ✅ lien copiable avec rôle prédéfini, expiration 7 j, via les invitations du plugin `organization`
  (`sendInvitationEmail` sans effet, l'UI affiche le lien) ; R-10a — ajout direct par email d'un utilisateur inscrit :
  REJECTED, permet de savoir si un email a un compte (énumération).
- **Conséquences** : l'admin transmet le lien lui-même.

### D-11 — Hash des mots de passe en PBKDF2 WebCrypto
- **Statut** : VALIDATED (Q11, option recommandée)
- **Problème** : avec scrypt, « une connexion sur deux risque l'erreur 1102 » sur le plan Free (H-02).
- **Alternatives** : ✅ override de `password.hash` / `verify` en PBKDF2-SHA256 via WebCrypto (natif), itérations
  calibrées sur le budget CPU ; R-11a — garder scrypt et aviser en prod : REJECTED.
- **Conséquences** : le nombre d'itérations sera probablement inférieur à la recommandation OWASP (tension C-11,
  détails en P-17). L'hypothèse H-03 doit être vérifiée par benchmark.

### D-12 — Confidentialité de la grid utilisateur
- **Statut** : VALIDATED (Q12, option recommandée)
- **Problème** : les compteurs d'activité sur des projets privés révéleraient des métadonnées.
- **Alternatives** : ✅ grid filtrée sur les projets auxquels le viewer a accès, et grid complète pour soi-même
  (filtrable par workspace ou projet) ; R-12a — grid user privée : REJECTED ; R-12b — grid publique complète façon
  GitHub : REJECTED (fuite de métadonnées).
- **Conséquences** : la requête de la grid user prend en paramètre la liste des projets accessibles au viewer.

### D-13 — Changelog : mapping fixe des types
- **Statut** : VALIDATED (Q13, option recommandée)
- **Contexte** : le brief dit « uniquement certains types de task seront affichés, ex : feat, fix ».
- **Alternatives** : ✅ mapping fixe feat → Features, fix → Bug fixes, perf → Performance, autres masqués ; types =
  **enum Postgres aligné sur les Conventional Commits** ; R-13a — types visibles configurables par projet : REJECTED.
- **Raisons** : pas de configuration à coder, comportement prévisible.
- **Conséquences** : liste exacte de l'enum = P-26 (PROPOSED).

### D-14 — Cycle de vie des versions ; verrouillage à la release
- **Statut** : VALIDATED (Q14, option recommandée)
- **Alternatives** : ✅ `planned` → `released` (avec date), semver validé par Zod, tri numérique major / minor / patch,
  version released **verrouillée** (on ne peut plus y ajouter de task ni rouvrir celles qui y sont), un admin peut
  « dé-publier » ; R-14a — toujours modifiable : REJECTED, l'historique du changelog pourrait changer après coup.
- **Raisons** : un changelog publié ne doit plus jamais changer ; pour corriger, on crée une nouvelle version (ex. 1.0.2).
- **Conséquences** : changelog = versions released + section « À venir / Upcoming ». Portée exacte du verrou sur les
  autres champs : O-09 / P-31.

### D-15 — Changelog public via un interrupteur par projet
- **Statut** : VALIDATED (Q15, option recommandée). **Remplacée en partie par : D-56** (URL `/changelog/$ws/$KEY`, TTL de 60 s sans purge, public limité aux versions released).
- **Alternatives** : ✅ interrupteur « changelog public » (désactivé par défaut), URL accessible sans connexion, rendu
  SSR + Cache-Control **et invalidation à chaque release**, exemple d'URL `/c/$workspace/$project` ; R-15a — toujours privé : REJECTED.
- **Raisons** : bon showcase SEO et performance.
- **Conséquences** : ⚠️ deux détails du texte validé sont **contredits par le plan** : invalidation contre TTL (C-05),
  `/c/…` contre `/changelog/…` (C-06). Non résolu.

### D-16 — Grid projet : tasks distinctes par jour, à partir de `task_event`
- **Statut** : VALIDATED (Q16, option recommandée)
- **Contexte** : le brief dit « pour la grid d'un projet, une activité correspondra à une tâche réalisée ou modifiée ».
- **Alternatives** : ✅ `COUNT(DISTINCT task_id)` par jour sur `task_event` (créées, modifiées, déplacées,
  commentées, terminées) ; R-16a — nombre brut d'événements : REJECTED, gonflé par les petites éditions ;
  R-16b — seulement les tasks créées et terminées : REJECTED.
- **Conséquences** : table `task_event` **append-only**, qui sert aussi d'historique de la task. Inclure les
  commentaires et créations **élargit** le brief (C-03). Liste exacte des événements comptés : O-12.

### D-17 — Rôles dans un projet
- **Statut** : VALIDATED (Q17, option recommandée)
- **Alternatives** :
  - ✅ member : créer, modifier et déplacer toutes les tasks, commenter, supprimer ses commentaires et ses tasks ;
    admin : en plus, versions (publication comprise), tags, colonnes, membres, réglages, suppression de tout ;
  - R-17a — ajouter un rôle viewer (lecture et commentaires) : REJECTED ;
  - R-17b — un member ne modifie que ses tasks (créées ou assignées) : REJECTED.
- **Raisons** : assez souple pour une équipe de devs.
- **Conséquences** : matrice codée **une seule fois** dans `can(role, action)`, testée unitairement. Voir la matrice
  dans [../specs/functional-spec.md](../specs/functional-spec.md#12-matrice-des-droits--validated-d-09-d-17).

### D-18 — Commentaires : polling léger en v1
- **Statut** : VALIDATED (Q18, option recommandée)
- **Alternatives** : ✅ envoi optimiste + rafraîchissement ~5 s quand le panneau est ouvert et au retour sur l'onglet
  (TanStack Query `refetchInterval`) ; R-18a — Durable Objects + WebSocket dès la v1 : REJECTED pour v1 (beaucoup plus de code).
- **Conséquences** : temps réel envisagé « en v2 si besoin » (P-25).

### D-19 — Contenu en Markdown
- **Statut** : VALIDATED (Q19, option recommandée)
- **Alternatives** : ✅ Markdown (textarea + aperçu), rendu `react-markdown` sans HTML brut ; R-19a — rich text Tiptap :
  REJECTED, bundle plus lourd et JSON à valider côté serveur.
- **Raisons** : naturel pour des devs (blocs de code), léger, sûr contre le XSS.

### D-20 — Clé de projet + numéro de task
- **Statut** : VALIDATED (Q20, option recommandée)
- **Alternatives** : ✅ clé courte (ex. TSK) + numéro séquentiel par projet (TSK-42), compteur `project.task_seq`
  incrémenté de façon atomique (`UPDATE … RETURNING`), exemple d'URL `/w/acme/p/TSK/tasks/42` ; R-20a — UUID seul :
  REJECTED, URLs illisibles.
- **Raisons** : très « outil de dev », citable dans les commits.
- **Conséquences** : ⚠️ l'exemple d'URL est contredit par le plan (`?task=42`) : C-07.

### D-21 — Release avec des tasks non terminées
- **Statut** : VALIDATED (Q21, option recommandée)
- **Alternatives** : ✅ la fenêtre de release liste les tasks non terminées et les déplace vers la prochaine version
  planned (par défaut) ou le backlog, en lot atomique (`db.batch()`) avec un événement par task ; R-21a — bloquer la
  release : REJECTED ; R-21b — les laisser dans la version verrouillée : REJECTED (ambigu).
- **Conséquences** : un changelog publié ne contient que des tasks terminées.

### D-22 — Suppression : soft delete des tasks
- **Statut** : VALIDATED (Q22, option recommandée)
- **Alternatives** : ✅ `deleted_at` + index partiels + toast « Annuler » + purge définitive à 30 j par le cron ;
  workspace et projet supprimés en cascade ; R-22a — hard delete : REJECTED, l'activité passée disparaîtrait des grids.
- **Conséquences** : « les grids ne changent pas après une suppression ». Cela impose que la purge à 30 j n'efface pas
  les événements : résolu par P-09 (PROPOSED, C-08).

### D-23 — Fuseau horaire des grids
- **Statut** : VALIDATED (Q23, option recommandée)
- **Alternatives** : ✅ fuseau du viewer (`user.timezone` détecté par le navigateur, modifiable),
  `date_trunc('day', created_at AT TIME ZONE $tz)` ; R-23a — UTC partout : REJECTED, cases décalées loin d'UTC.

### D-24 — Seed de la démo : bots partagés et un an d'historique
- **Statut** : VALIDATED (Q24, option recommandée)
- **Alternatives** : ✅ 4 coéquipiers fictifs (`is_bot`, sans connexion possible, partagés par toutes les sandboxes)
  + environ un an d'activité antidatée, seed déterministe (~300 tasks, ~3 000 événements, « quelques Mo » par sandbox),
  plafond de sandboxes actives ; R-24a — seed minimal : REJECTED, grids presque vides.
- **Conséquences** : mécanisme de clonage P-14 ; risque de stockage C-10.

### D-25 — Contrôle d'accès dans l'application
- **Statut** : VALIDATED (Q25, option recommandée)
- **Alternatives** : ✅ middleware TanStack Start `requireProject(role)` (session + projet + rôle effectif en une
  requête) et couche d'accès aux données limitée au projet, tests d'intégration par rôle ; R-25a — RLS Postgres :
  REJECTED, incompatible en pratique avec `neon-http` (`set_config` par transaction), complexité élevée.

### D-26 — UI en anglais seul
- **Statut** : VALIDATED (Q26, option recommandée)
- **Alternatives** : ✅ anglais, textes centralisés ; R-26a — français seul : REJECTED ; R-26b — traduction FR / EN dès
  la v1 (Paraglide / i18next) : REJECTED.

### D-27 — Extras en v1 : palette ⌘K et raccourcis uniquement
- **Statut** : VALIDATED (Q27, choix multiple : seule l'option recommandée a été cochée)
- **Alternatives non cochées** : R-27a — dépendances entre tasks (flèches Gantt) ; R-27b — pièces jointes (R2) ;
  R-27c — notifications in-app. Toutes REJECTED **pour la v1** ; aucune décision pour la suite.
- **Conséquences** : `cmdk` via shadcn ; liste des raccourcis = P-20.

### D-28 — Barre de progression et statistiques du projet
- **Statut** : VALIDATED (Q28, option recommandée)
- **Alternatives** : ✅ progression de la version courante (= prochaine version planned) + une barre par version +
  répartition statut / type, tasks en retard, vélocité sur 12 semaines, en SQL agrégé ; R-28a — progression du projet
  entier : REJECTED (« un projet n'est jamais fini ») ; R-28b — ajouter un burn-up chart : REJECTED pour v1.

### D-29 — Onboarding créer / rejoindre ; préfixe d'URL
- **Statut** : VALIDATED (Q29, option recommandée)
- **Alternatives** : ✅ onboarding « Create a workspace » (nom + slug) ou « Join via invite link », URLs
  `/w/$workspace/p/$KEY/…` ; R-29a — workspace personnel créé automatiquement : REJECTED (workspaces fantômes chez les invités).

### D-30 — Anti-abus
- **Statut** : VALIDATED (Q30, option recommandée)
- **Contexte** : « sans ça, un bot peut remplir ta base Neon en quelques minutes ».
- **Alternatives** : ✅ Turnstile (plugin captcha de Better-auth) sur le bouton démo et l'inscription, vérifié dans la
  server function de la démo ; plafond d'environ 200 sandboxes actives (au-delà, la plus ancienne est supprimée) ;
  rate limit de Better-auth stocké en base ; R-30a — rate limit seul : REJECTED, insuffisant face à un bot qui change d'IP.

### D-31 — Environnements et migrations
- **Statut** : VALIDATED (Q31, option recommandée)
- **Alternatives** : ✅ branches Neon `main` (prod) et `dev` (local + previews), migrations `drizzle-kit generate`
  versionnées, `migrate` en CI avant le déploiement, **jamais de `db:push` en prod** ; R-31a — `db:push` partout :
  REJECTED (aucun historique, risque de perte de données).

### D-32 — Qualité et CI
- **Statut** : VALIDATED (Q32, option recommandée)
- **Alternatives** : ✅ Biome, `tsc --noEmit`, Vitest (unitaires + intégration sur la branche Neon dev), Playwright
  (démo, kanban, release → changelog), GitHub Actions, déploiement auto sur `main`, previews Cloudflare par PR, tests
  de droits prioritaires ; R-32a — ESLint + Prettier : REJECTED ; R-32b — pipeline minimal : REJECTED.
- **Conséquences** : la gratuité de la CI suppose un repo public (H-17, O-18). Repo privé retenu : voir D-34.

### D-33 — Phase 0 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-14, session [phase 0](../history/2026-11-14-phase-0.md))
- **Source** : demande explicite du porteur « Ok, tu peux commencer à implémenter la phase V0 du plans
  d'architecture (Assainir le scaffold) », puis réponses à 3 questions de cadrage.
- **Contenu** :
  - **P-01 validée** : driver `drizzle-orm/neon-http`, suppression de `pg`, `@types/pg` et `src/db.ts`. Elle faisait
    partie de la phase 0 dont l'implémentation a été demandée.
  - **P-02 validée, amendée** : pnpm, retrait de `vite-plugin-neon-new` / `neon-vite-plugin.ts` / `db/init.sql` /
    `todos`, `drizzle-kit` en devDependencies, wrangler `name: taskr`. Le `drizzleAdapter` est **reporté en
    phase 1** (il a besoin des tables d'auth).
  - CI de base (Biome, `tsc --noEmit`, Vitest) sur GitHub Actions.
  - **Dépendances** : en V0, seulement l'outillage (Biome, Vitest) plus `zod` et `drizzle-zod`. Chaque bibliothèque
    front (P-03, P-04, `react-markdown`, `cmdk`, `uuidv7`…) est ajoutée **dans la phase qui l'utilise**.
  - **Reports** : cron + point d'entrée `src/server.ts` (P-15) → phase 9 (purges de la démo) ; Playwright → phase 10.
  - **`intent`** : on continue sans l'outil. C-13 / O-24 restent ouverts.
- **Alternatives** : ✅ outillage seul ; R-33a — installer toutes les libs du plan dès la V0 : REJECTED (dépendances
  mortes, bundle, H-16). ✅ reporter ; R-33b — adapter, cron et Playwright dès la V0 : REJECTED (adapter sans tables,
  cron sans tâche). ✅ continuer sans `intent` ; R-33c — installer `intent` : non retenu ; R-33d — retirer la
  procédure d'AGENTS.md : non retenu.
- **Conséquences** : P-22 (ordre des phases) reste PROPOSED, mais ses phases 1, 9 et 10 reçoivent les éléments reportés.

### D-34 — Repo GitHub privé
- **Statut** : VALIDATED (2026-11-14, réponse à O-18, session [phase 0](../history/2026-11-14-phase-0.md))
- **Alternatives** : ✅ privé ; R-34a — public (CI illimitée, vitrine) : non retenu ; R-34b — pas encore décidé : non retenu.
- **Conséquences** : la CI GitHub Actions consomme le quota gratuit des repos privés (HYPOTHESIS H-17 : ≈ 2 000 min/mois).
  À surveiller quand Playwright et les previews arriveront (phase 10). Ne remplace pas D-32 : la CI reste la même.

### D-35 — Déploiement prod depuis GitHub Actions
- **Statut** : VALIDATED (2026-11-14, session [déploiement](../history/2026-11-14-deploiement.md))
- **Source** : le porteur a configuré GitHub et Cloudflare selon la méthode proposée (GitHub Actions + `wrangler`),
  puis a demandé : « ok github et cloudflare son setup, met a jour ci.yml ».
- **Contenu** : met en œuvre la partie « déploiement auto sur `main` » de D-32 et « `migrate` en CI avant le
  déploiement » de D-31, avant la phase 10.
  - Job `deploy` dans `.github/workflows/ci.yml` : `needs: check`, seulement sur un push sur `main`.
  - `pnpm db:migrate`, sauté tant que `drizzle/meta/_journal.json` n'existe pas, puis `pnpm run deploy`.
  - Secrets GitHub (niveau repo) : `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `DATABASE_URL` (branche Neon
    de prod, connexion directe).
  - Secrets du Worker (Cloudflare) : `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`.
- **Alternatives** : ✅ GitHub Actions + `wrangler deploy` ; R-35a — Cloudflare Workers Builds (intégration Git du
  dashboard) : non retenu, car le déploiement n'attendrait pas la CI et les migrations ne passeraient pas avant.
- **Hors périmètre** : previews Cloudflare par PR (D-32), qui restent en phase 10. Les versions de preview d'un même
  Worker partagent ses secrets, donc pointeraient sur la base de prod. Elles demandent un Worker séparé (C-15).

### D-36 — Pas de réinitialisation du mot de passe en v1
- **Statut** : VALIDATED (2026-11-14, réponse à O-01, session [phase 1](../history/2026-11-14-phase-1.md))
- **Contexte** : pas de service d'email en v1 (D-04). La réponse libre du porteur à Q4 ne tranchait pas le reset.
- **Alternatives** : ✅ aucun flux de récupération en v1 (option recommandée) ; R-36a — lien de reset généré par
  un admin du workspace : non retenu (un admin pourrait prendre le contrôle du compte d'un membre) ; R-36b — script
  de reset réservé au propriétaire de l'instance : non retenu.
- **Conséquences** : un compte dont le mot de passe est oublié reste inaccessible jusqu'à l'arrivée de l'email (v2).
  La page de connexion l'indique (« Password reset is not available yet »). Résout O-01 / BR-224.

### D-37 — Création de projet réservée aux owners et admins du workspace
- **Statut** : VALIDATED (2026-11-14, réponse à O-04, session [phase 1](../history/2026-11-14-phase-1.md))
- **Alternatives** : ✅ owner et admin (option recommandée, cohérente avec D-09) ; R-37a — tous les membres : non
  retenu ; R-37b — owner seulement : non retenu.
- **Conséquences** : appliqué en phase 3 (CRUD projets). La règle est déjà codée côté partagé
  (`canManageWorkspace` dans `src/lib/workspace.ts`, qui sert aussi pour les invitations). Résout O-04 / BR-010.

### D-38 — Compromis PBKDF2 accepté ; format de hash versionné (P-17)
- **Statut** : VALIDATED (2026-11-14, réponse à O-23 et validation explicite de P-17, session
  [phase 1](../history/2026-11-14-phase-1.md))
- **Contexte** : C-11. OWASP recommande 600 000 itérations pour PBKDF2-SHA256 ; le plan Free limite le CPU à 10 ms
  par requête (H-01) et WebCrypto sur Workers refuse plus de 100 000 itérations.
- **Alternatives** : ✅ itérations calibrées sur le budget CPU, format versionné, compromis documenté dans le README,
  plan Free conservé ; R-38a — viser le plafond de 100 000 en acceptant des erreurs CPU : non retenu ; R-38b — passer
  sur Workers Paid : non retenu (confirme R-04c).
- **Contenu** : **P-17 promue** : hash `pbkdf2$<iter>$<salt b64>$<hash b64>`, l'itération est lue dans chaque hash.
  Valeur initiale : **10 000 itérations** (mesure locale du 2026-11-14 : ≈ 3 à 4 ms de CPU, Node WebCrypto ; 20 000
  ≈ 8 ms, trop près du budget).
- **Conséquences** : H-03 reste à confirmer en prod (Workers Observability). Augmenter les itérations plus tard ne
  casse pas les comptes existants ; le re-hash à la connexion n'est **pas** implémenté (Better Auth n'offre pas de
  hook simple pour ça). Résout C-11 / O-23.

### D-39 — Phase 1 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-14, session [phase 1](../history/2026-11-14-phase-1.md))
- **Source** : demande explicite du porteur « Ok, tu peux implémenter la phase 1 », puis réponses aux questions
  bloquantes (D-36 à D-38) et au choix des propositions.
- **Contenu** :
  - Better Auth branché sur Drizzle (`drizzleAdapter`, reporté par D-33) ; tables `user`, `session`, `account`,
    `verification`, `organization`, `member`, `invitation`, `rate_limit` (migration `drizzle/0000_auth.sql`).
  - Plugin `organization` (D-02, D-09, D-10), `captcha` Turnstile sur l'**inscription** seulement (D-30), rate limit
    en base (D-30), PBKDF2 (D-11, D-38).
  - Pages : landing, `/sign-up`, `/sign-in`, `/onboarding` (créer / rejoindre, D-29), `/invite/$id`, `/w` (redirige
    vers le premier workspace ou l'onboarding), `/w/$workspace` (projets, vide), `/w/$workspace/settings` (membres,
    liens d'invitation pour owner / admin).
- **Propositions non validées, donc non implémentées** : P-13 (workspace déduit de l'URL plutôt que de la session),
  P-18 (Turnstile sur la connexion, headers de sécurité, réglage des cookies), P-21 (arborescence `src/server/`). Le
  code reste dans `src/lib/`, `src/db/`, `src/routes/`. Les pages lisent le workspace dans l'URL (D-29) et ne
  s'appuient pas sur `activeOrganizationId`, sans que P-13 soit pour autant validée. Les cookies sont ceux de Better
  Auth par défaut.
- **Reports** : plugin `anonymous` et champs `is_bot` / `timezone` du `user` → phases 7 et 9 (démo, grids) ;
  changement de rôle et retrait d'un membre → après O-06 (phase 2) ; purge des invitations expirées → cron (phase 9).
- **Alternatives** : R-39a — adopter P-13, P-18, P-21 avec la phase 1 : non retenu (non cochées par le porteur).

### D-40 — Organisation du code : par domaine, frontière serveur / client vérifiée par l'outil
- **Statut** : VALIDATED (2026-11-14, session [architecture des dossiers](../history/2026-11-14-architecture-dossiers.md))
- **Source** : question du porteur sur l'organisation la plus cohérente, scalable et intuitive ; plan approuvé
  explicitement (« ok ce plan me semble cohérent »), puis approbation de sa mise en œuvre.
- **Remplace** : la proposition P-21 (jamais validée, R-39a).
- **Contexte** : à la fin de la phase 1, `src/lib/` mélangeait code serveur (`auth`, `session`, `password`), code
  client (`auth-client`) et règles partagées (`workspace`), sans rien qui empêche un composant d'importer la base.
  Les routes contenaient toute l'UI (`settings.tsx` : 200 lignes). P-21 découpait par **couche**
  (`server/{repos,services,fns}`, `shared/schemas`, `features/`) : une fonctionnalité comme « tasks » aurait touché
  cinq dossiers éloignés.
- **Contenu** :
  - **Par domaine** : `src/features/<domaine>/` contient l'UI (`components/`), les schémas Zod (`*.schemas.ts`), les
    règles pures (`*.rules.ts`), les server functions (`*.functions.ts`) et le code serveur du domaine
    (`*.server.ts` ou `server/`).
  - **Infrastructure serveur transverse** dans `src/server/` (base, Better Auth, session, puis `authz/`, `cron/`).
  - **Frontière serveur / client vérifiée au build** : l'import protection de TanStack Start refuse, côté client,
    tout fichier `*.server.*` ou situé dans un dossier `server/`.
  - **Règles de dépendance vérifiées au lint** : Biome `noRestrictedImports` par dossier (`overrides`).
  - **Routes minces** : params, `validateSearch`, `beforeLoad`, `loader`, `head`, puis un composant de feature.
  - Pas de barrel `index.ts` dans les features.
  - Les middlewares (`*.middleware.ts`) sont isomorphes : ils vivent dans les features, jamais dans `server/`
    (constaté au build pendant la mise en œuvre).
  - Détail : [technical-architecture.md §8](../architecture/technical-architecture.md#8-organisation-du-code-d-40).
- **Alternatives** : R-40a — P-21 telle quelle (découpage par couche) : non retenue.
- **Conséquences** : une seule ligne dans `AGENTS.md` renvoie au §8. Pas de skill ni de `.claude/rules/` (ils
  dupliqueraient les docs). Les phases suivantes ajoutent leurs domaines dans `features/` selon le gabarit du §8.
  P-12 (couche `repos/*` avec `ctx`) reste PROPOSED ; si elle est validée, ses fonctions vont dans les `*.server.ts`
  du domaine.

### D-41 — Seul un membre du workspace peut être ajouté à un projet
- **Statut** : VALIDATED (2026-11-15, réponse à O-05, option recommandée, session [phase 2](../history/2026-11-15-phase-2.md))
- **Alternatives** : ✅ obligatoire : retirer quelqu'un du workspace le retire aussi de tous ses projets ; R-41a — des
  membres de projet externes au workspace : non retenu (il faudrait des invitations au niveau du projet).
- **Mise en œuvre** : `project_member` référence la **ligne `member`** (adhésion au workspace), pas l'utilisateur :
  `member_id → member.id ON DELETE CASCADE`. La règle tient donc dans le schéma, quel que soit le chemin de retrait.
- **Conséquences** : écart assumé avec data-model.md (PK `(project_id, user_id)` proposée, devenue
  `(project_id, member_id)`). Résout O-05 / BR-029.

### D-42 — Perdre l'accès à un projet désassigne ses tasks
- **Statut** : VALIDATED (2026-11-15, réponse à O-06, option recommandée, session [phase 2](../history/2026-11-15-phase-2.md))
- **Alternatives** : ✅ les tasks passent à `assignee_id = NULL` avec un événement `assigned` ; les grids passées ne
  changent pas (crédit figé dans `task_event`, D-08) ; R-42a — les tasks restent assignées : non retenu ; R-42b — retrait
  refusé tant que les tasks ne sont pas réassignées : non retenu.
- **Mise en œuvre** : triggers Postgres (`drizzle/0002_access_triggers.sql`) sur la suppression d'un `member`, le
  changement de son rôle et la suppression d'un `project_member`. Ils désassignent les tasks des projets du workspace
  auxquels l'utilisateur n'a plus accès et écrivent un événement `assigned` dont l'acteur est NULL (système).
- **Pourquoi des triggers** : l'endpoint `/organization/leave` de Better Auth 1.7.22 n'appelle pas les hooks
  `beforeRemoveMember` / `afterRemoveMember` ; un hook applicatif laisserait donc un chemin non couvert. Et
  `neon-http` n'a pas de transaction interactive : faire l'opération depuis l'application ne serait pas atomique avec
  le retrait. Résout O-06 / BR-011.

### D-43 — Supprimer une colonne qui contient des tasks : transfert d'abord
- **Statut** : VALIDATED (2026-11-15, réponse à O-07, option recommandée, session [phase 2](../history/2026-11-15-phase-2.md))
- **Alternatives** : ✅ l'admin choisit une colonne de destination, les tasks y sont déplacées en lot atomique, puis la
  colonne est supprimée ; `ON DELETE RESTRICT` en base sert de filet ; R-43a — refuser tant que la colonne n'est pas
  vide : non retenu.
- **Conséquences** : le schéma (RESTRICT) est en place ; l'opération de transfert arrive avec la gestion des colonnes
  (phase 3). Résout O-07 / BR-106.

### D-44 — Seule une version planned peut être supprimée ; ses tasks reviennent au backlog
- **Statut** : VALIDATED (2026-11-15, réponse à O-08, option recommandée, session [phase 2](../history/2026-11-15-phase-2.md))
- **Remplace en partie** : P-30 (qui permettait de supprimer toute version).
- **Alternatives** : ✅ planned seulement → `version_id = NULL` pour ses tasks ; une version released doit d'abord être
  dé-publiée (D-14) ; R-44a — toute version supprimable (P-30) : non retenu ; R-44b — seulement si vide : non retenu.
- **Conséquences** : `task.version_id ON DELETE SET NULL` en base ; le refus pour une version released est un contrôle
  applicatif (phase 3). Résout O-08 / BR-048.

### D-45 — Une task d'une version released est entièrement verrouillée (P-31)
- **Statut** : VALIDATED (2026-11-15, réponse à O-09, option recommandée, session [phase 2](../history/2026-11-15-phase-2.md))
- **Alternatives** : ✅ **P-31 promue** : aucune modification ni déplacement ; les commentaires restent possibles ; pour
  corriger, un admin dé-publie la version ; R-45a — verrou limité à ce que dit D-14 (ajout et réouverture) : non retenu.
- **Conséquences** : contrôle applicatif dans les server functions des tasks (phase 4). Résout O-09 / BR-047.

### D-46 — Pas de versions pre-release en v1
- **Statut** : VALIDATED (2026-11-15, réponse à O-03, option recommandée, session [phase 2](../history/2026-11-15-phase-2.md))
- **Alternatives** : ✅ `MAJOR.MINOR.PATCH` uniquement ; une colonne `prerelease` pourra être ajoutée plus tard ;
  R-46a — pre-releases avec tri semver complet : non retenu.
- **Mise en œuvre** : `version.major / minor / patch` + `name` **colonne générée** (`major.minor.patch`), unicité
  `(project_id, major, minor, patch)`. Résout O-03 / BR-050.

### D-47 — Détail d'une task : route canonique et Sheet
- **Statut** : VALIDATED (2026-11-15, réponse à C-07, option recommandée, session [phase 2](../history/2026-11-15-phase-2.md))
- **Alternatives** : ✅ les deux : route canonique `/w/$ws/p/$KEY/tasks/$number` (page complète, lien partageable) et
  Sheet `?task=42` au-dessus du board ; R-47a — route seule : non retenu ; R-47b — Sheet seule (P-06) : non retenu.
- **Conséquences** : toutes les routes projet partagent le préfixe `/w/$ws/p/$KEY`, que le middleware projet reçoit
  sous la forme `{ workspace, project }`. Routes créées en phases 3 et 4. Résout C-07 / BR-144.

### D-48 — Validation Zod bornée, 404 pour un projet inaccessible, accès aux données avec `ctx` (P-12)
- **Statut** : VALIDATED (2026-11-15, validation explicite de P-12, session [phase 2](../history/2026-11-15-phase-2.md))
- **Contenu** : **P-12 promue** : validation Zod partagée avec longueurs bornées (titre 200, description 20 000,
  commentaire 5 000) ; un projet inexistant ou inaccessible répond **404** ; les fonctions d'accès aux données
  reçoivent `ctx { userId, projectId, role }` et filtrent toujours par `project_id`.
- **Placement** (D-40) : ces fonctions vont dans le code serveur du domaine (`features/<domaine>/server/`), pas dans un
  dossier `repos/` transverse.

### D-49 — Phase 2 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-15, session [phase 2](../history/2026-11-15-phase-2.md))
- **Source** : demande explicite du porteur « ok implemente la phase 2 », puis réponses aux questions bloquantes
  (D-41 à D-47), choix des propositions (P-12 seule, D-48) et accord pour migrer la branche `dev`.
- **Contenu** :
  - Tables du domaine (`project`, `project_member`, `task_status`, `version`, `tag`, `task`, `task_tag`, `subtask`,
    `comment`, `task_event`), migration `drizzle/0001_domain.sql` ; triggers D-42, migration
    `drizzle/0002_access_triggers.sql`.
  - `can(role, action)`, `effectiveProjectRole`, `canDelete`, `assertCan` (`features/projects/project.rules.ts`),
    `resolveProjectAccess` (une requête, `features/projects/server/project-access.ts`), `projectMiddleware`
    (`features/projects/project.middleware.ts`), première server function `getProject`.
  - Tests : matrice des droits complète (unitaires) ; résolution d'accès par rôle et comportements du schéma
    (intégration, `pnpm test:integration` sur la branche `dev`).
- **Propositions non validées, donc appliquées a minima** (elles restent PROPOSED) :
  - P-07 : IDs en uuid **v4** (`gen_random_uuid()`), sans dépendance `uuidv7`. Passer en v7 plus tard ne change que
    la valeur par défaut, pas le type.
  - P-09 : `task_event.task_id` **garde une FK** (`ON DELETE CASCADE`). **C-08 reste ouvert** : à trancher avant la
    purge à 30 j (phase 9), sinon la purge effacerait des événements des grids (contraire à D-22).
  - P-26 : enum `task_type` limité aux types du brief et de D-13 : feat, fix, perf, chore, style, test.
  - P-28 : aucune des quatre contraintes (regex de clé, colonne done obligatoire, tag unique sans casse,
    `start_date ≤ due_date`).
  - P-08 : schéma de data-model.md, sauf l'enum des événements, limité à ce que des décisions nomment (created,
    updated, status_changed, completed, commented, assigned, version_changed) ; `reopened`, `subtask_changed`,
    `deleted`, `restored` arriveront avec la phase qui en a besoin. `version.target_date` (P-27) non créée.
  - Ajouté sans proposition préalable : clés d'ordre (`position`) en `text COLLATE "C"`, pour que l'ordre reste
    octet par octet quelle que soit la collation de la base.
- **Alternatives** : R-49a — adopter P-07, P-08 complète, P-09, P-26, P-28 avec la phase 2 : non retenu (non cochées).

### D-50 — Phase 3 : version du projet, suppression, clé immuable, ordre fractionnaire, routes du projet
- **Statut** : VALIDATED (2026-11-15, réponses aux questions de la session [phase 3](../history/2026-11-15-phase-3.md),
  options recommandées pour les trois premiers points, propositions cochées pour les deux derniers)
- **Contenu** :
  - **O-11 → version du projet = dernière version released** (la plus haute en semver), calculée, affichée en badge
    (`v1.0.1`) dans l'en-tête du projet et dans la liste des projets. Aucune saisie en plus. La barre de progression
    suit toujours la prochaine version planned (D-28). R-50a — pas de version du projet : non retenu ; R-50b — champ
    manuel `current_version_id` : non retenu.
  - **Suppression d'un projet : owner et admin du workspace seulement**, comme la création (D-37). Un admin de projet
    qui n'est que member du workspace ne peut pas. Confirmation en tapant la clé. R-50c — tout admin du projet : non
    retenu ; R-50d — pas de suppression en v1 : non retenu.
  - **Clé de projet immuable** : les URLs et les références `TSK-42` restent valides ; le nom et la description restent
    modifiables. R-50e — clé modifiable par un admin : non retenu.
  - **P-04 promue en partie** : la bibliothèque `fractional-indexing` sert dès maintenant à l'ordre des colonnes, et le
    serveur calcule la clé à partir des voisins. Le reste de P-04 (dnd-kit, `moveTask`, « load more ») reste PROPOSED
    jusqu'à la phase 5.
  - **P-06 promue en partie** : routes du projet `/w/$ws/p/$KEY` (vue d'ensemble), `/versions`, `/settings` (général,
    membres, colonnes, tags). Le reste de P-06 (`/tasks?view=…`, profil, changelog public) reste PROPOSED (C-06 ouvert).
- **Conséquences** : résout O-11 / BR-030.

### D-51 — Phase 3 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-15, session [phase 3](../history/2026-11-15-phase-3.md))
- **Source** : demande explicite du porteur « Implemente la phase 3 », puis réponses aux questions (D-50).
- **Contenu** :
  - Projets : liste (BR-003 / BR-004), création avec les colonnes par défaut en un lot atomique (D-05, D-37),
    modification du nom et de la description, suppression (D-50).
  - Membres du projet : ajout d'un membre du workspace, changement de rôle, retrait (D-41 ; désassignation par le
    trigger de D-42). Les owners / admins du workspace sont affichés comme admins, sans ligne `project_member`.
  - Colonnes : création, modification, ordre (↑ / ↓, clés fractionnaires, D-50), suppression avec transfert (D-43).
  - Tags : création, modification, suppression.
  - Versions : création, renommage et suppression d'une version **planned** (D-14, D-44). La publication et la
    dé-publication restent en phase 6 (avec le changelog).
  - `workspaceMiddleware` (pendant de `projectMiddleware` pour les server functions d'un workspace).
  - Aucune migration : le schéma de la phase 2 suffit.
- **Propositions non validées, donc appliquées a minima** (elles restent PROPOSED) :
  - P-28 : seul le **format de la clé** (`^[A-Z][A-Z0-9]{1,5}$`) est vérifié, en Zod, à la création. Pas de CHECK en
    base, pas d'unicité des noms de tags ou de colonnes, pas d'obligation d'une colonne done.
  - P-03 : pas de TanStack Query ni de TanStack Form. Les pages lisent leurs données dans les loaders du routeur et
    rechargent avec `router.invalidate()` après une mutation (comme en phase 1).
- **Choix d'implémentation sans décision préalable** (PROPOSED, à valider) : P-32 (transfert et catégorie des
  colonnes), et les petits choix listés dans la session (renommage d'une version planned, pas d'événement à la
  suppression d'une version, description affichée en texte brut jusqu'à la phase 4).
- **Alternatives** : R-51a — adopter P-28 complète et P-03 avec la phase 3 : non retenu (non cochées).

### D-52 — Phase 4 : commentaires, limites de volume, TanStack Query + Table, route `/tasks` et filtres
- **Statut** : VALIDATED (2026-11-15, réponses aux questions de la session [phase 4](../history/2026-11-15-phase-4.md),
  options recommandées pour les trois premiers points, propositions cochées pour les deux derniers)
- **Contenu** :
  - **O-16 → les commentaires ne sont pas éditables en v1** : on supprime et on réécrit. Pas de colonne `edited_at`.
    R-52a — édition par l'auteur avec mention « edited » : non retenu.
  - **O-27 → pas de mentions `@` en v1** (les notifications sont rejetées, R-27c). R-52b — surlignage seul : non retenu.
  - **O-28 → plafonds par task** : **100 sub-tasks** et **1 000 commentaires** par task, vérifiés dans la requête
    d'insertion ; pas de plafond de tasks par projet ni de projets par workspace. R-52c — aucun plafond : non retenu ;
    R-52d — plafonds complets (5 000 tasks par projet, 50 projets par workspace) : non retenu.
  - **P-03 promue en partie** : TanStack Query (cache, `@tanstack/react-router-ssr-query` pour le SSR, envoi optimiste
    et polling ~5 s des commentaires, D-18) et TanStack Table (vue liste : tri, groupement). TanStack Form et `date-fns`
    restent PROPOSED.
  - **P-06 promue en partie** : route unique `/w/$ws/p/$KEY/tasks?view=list` (kanban et gantt s'y ajouteront), filtres
    statut / type / tag / assigné / version validés par Zod et gardés dans l'URL, détail en Sheet `?task=42` (avec la
    route canonique de D-47). Le profil `/u/$userId` et l'URL du changelog public (C-06) restent ouverts.
- **Conséquences** : résout O-16 / BR-092, O-27 / BR-093, O-28 ; BR-143 devient VALIDATED.

### D-53 — Phase 4 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-15, session [phase 4](../history/2026-11-15-phase-4.md))
- **Source** : demande explicite du porteur « implémente la phase 4 », puis réponses aux questions (D-52).
- **Contenu** :
  - Tasks : création (numéro `KEY-n` alloué dans le même lot atomique, D-20), détail (Sheet + page canonique, D-47),
    modification champ par champ avec un événement par champ (D-16), passage en done / sortie de done (D-07, D-08),
    verrou des versions released (D-45), soft delete avec « Undo » et restauration (D-22, D-17).
  - Sub-tasks (D-06) : ajout, coche, renommage, suppression, barre de progression. Commentaires (D-18, D-19) : ajout
    avec événement `commented`, suppression (D-17), polling. Historique de la task (F-25).
  - Vue liste (F-16) : filtres dans l'URL, tri, groupement par statut ou version, statut et assigné modifiables dans
    le tableau. Rendu Markdown sans HTML brut (D-19), aussi pour la description du projet.
  - Aucune migration : le schéma de la phase 2 suffit.
- **Propositions non validées, donc appliquées a minima** (elles restent PROPOSED) :
  - P-08 : pas de nouvel événement. Sortir une task de done écrit `status_changed` et remet `completed_at` à NULL,
    sans `reopened` ; suppression, restauration et sub-tasks n'écrivent pas d'événement.
  - P-11 : pas de CTE unique. Le numéro est alloué par un `db.batch` [UPDATE `task_seq` ; INSERT task avec
    `number` = sous-requête sur `task_seq` ; INSERT tags ; INSERT événements], atomique, et le verrou de ligne de
    l'UPDATE sérialise les créations simultanées (testé avec 5 créations en parallèle).
  - P-28 : pas de contrôle `start_date ≤ due_date` (ni Zod, ni base).
  - P-26 : types inchangés (feat, fix, perf, chore, style, test).
- **Choix d'implémentation sans décision préalable** (PROPOSED, à valider) : listés dans la session (liste limitée aux
  500 tasks les plus récentes, task déplacée en fin de colonne, liens Markdown en `rel="noopener noreferrer nofollow"`
  (partie de P-18), restauration refusée dans une version released, etc.).
- **Alternatives** : R-53a — adopter P-08 complète et P-11 avec la phase 4 : non retenu (non cochées).

### D-54 — Phase 5 : kanban avec dnd-kit, composants maison, accessibilité AA du board
- **Statut** : VALIDATED (2026-11-15, session [phase 5](../history/2026-11-15-phase-5.md) : réponse « Ok pour tout » du
  porteur aux quatre points à valider présentés par Claude)
- **Contenu** :
  - **P-04 promue en entier** (D-50 n'en avait promu qu'une partie) : `@dnd-kit/core` + `@dnd-kit/sortable` (API
    classique 6.x / 10.x, pas `@dnd-kit/react` encore en 0.x) ; `moveTask` reçoit les **ids** des voisins (jamais une
    clé), le serveur relit leurs clés et calcule la nouvelle avec `generateKeyBetween` : une seule ligne modifiée ;
    « load more » au-delà de **100 cartes** par colonne.
  - **Composants maison** sur les primitives shadcn (`features/tasks/components/kanban/`), pas un kanban du registre
    shadcn (Kibo UI, Dice UI) : ceux-ci gèrent un tableau local, alors que la position est calculée par le serveur.
  - **O-21 résolue pour le board** : niveau **WCAG AA** visé : déplacement au clavier (poignée, flèches, Espace /
    Entrée, Échap), annonces pour lecteur d'écran, et menu « Move up / Move down / Move to… » sur chaque carte comme
    alternative au glisser. Le niveau visé pour le reste de l'application reste ouvert (phase 10).
  - **Hors v1** : limites WIP par colonne, colonnes repliables. **Gardé** : un bouton « + » par colonne qui ouvre la
    création avec cette colonne sélectionnée.
- **Alternatives** : R-54a — `@hello-pangea/dnd` (plus lourde, plus rigide) ; R-54b — `pragmatic-drag-and-drop`
  (accessibilité clavier à faire soi-même) ; R-54c — kanban d'un registre shadcn ; R-54d — limites WIP et colonnes
  repliables en v1.
- **Conséquences** : F-15 devient VALIDATED en implémentation ; BR-145 à BR-147 ; O-21 résolue en partie.

### D-55 — Phase 5 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-15, session [phase 5](../history/2026-11-15-phase-5.md))
- **Source** : demande explicite du porteur « lance la phase 5 », après validation des choix (D-54).
- **Contenu** :
  - Vue kanban sur la route existante : `/w/$ws/p/$KEY/tasks?view=kanban` (sans `view`, la liste reste la vue par
    défaut, pour que les liens de la phase 4 restent valides). Filtres partagés avec la liste (BR-143), Sheet `?task=`.
  - Lecture du board en **une requête** : CTE `row_number() over (partition by status_id order by position, number)`
    et `count(*) over (…)`, limite par colonne passée en paramètre (100 par défaut, + 100 par « Load more », 2 000 au
    plus).
  - `moveTask` : changement de colonne → `status_changed` (+ `completed` crédité à l'assigné du moment, D-08) ;
    déplacement dans la colonne → aucun événement. Même garde que les autres écritures (`editableTask`, D-45).
  - Mise à jour optimiste du cache dans le gestionnaire d'événement, retour en arrière et toast en cas de refus.
  - Aucune migration : l'index `task_board_idx (project_id, status_id, position)` de la phase 2 sert la requête.
- **Propositions non validées, donc appliquées a minima** (elles restent PROPOSED) : P-08 (sortie de done sans
  événement `reopened`, comme D-53).
- **Choix d'implémentation sans décision préalable** (PROPOSED, à valider) : listés dans la session (voisins disparus →
  fin de colonne, filtre de statut → une seule colonne affichée, « Move to » → fin de la colonne, etc.).

### D-56 — Phase 6 : URL et cache du changelog public, notes de release, public = versions released
- **Statut** : VALIDATED (2026-11-15, réponses aux quatre questions de la session [phase 6](../history/2026-11-15-phase-6.md),
  option recommandée à chaque fois)
- **Remplace en partie** : D-15 (l'exemple d'URL `/c/…` et la formulation « invalidation à chaque release »). Le reste de
  D-15 (interrupteur désactivé par défaut, accès sans connexion, SSR + Cache-Control) est inchangé.
- **Contenu** :
  - **C-06 → URL publique `/changelog/$workspace/$KEY`** (ex. `/changelog/acme/TSK`) : lisible, le mot « changelog »
    dans l'URL sert le SEO (raison de D-15). P-06 promue pour cette route. R-56a — `/c/$workspace/$project` : non retenu.
  - **C-05 + O-17 → TTL court sans purge, sans domaine personnalisé pour l'instant** : **P-16 promue**,
    `Cache-Control: public, s-maxage=60, stale-while-revalidate=600` sur la page trouvée (pas sur un 404). Un
    changement est visible en 60 s au plus. Constat présenté avec la question : sur `*.workers.dev`, ni le cache CDN ni
    le Cache API ne fonctionnent (H-11), donc une invalidation n'aurait rien à invalider ; l'en-tête sert le jour où un
    domaine est ajouté. R-56b — clé de cache versionnée dans le Cache API : non retenu ; R-56c — pas de cache en v1 :
    non retenu.
  - **O-10 → notes de release en Markdown** : colonne `version.notes` (migration `0003_release_notes`), saisies tant
    que la version est planned et dans la fenêtre de release, **verrouillées** une fois la version released (comme ses
    tasks, D-45), affichées en tête de la version dans le changelog. R-56d — pas de notes en v1 : non retenu.
  - **Le changelog public ne montre que les versions released** : pas de section « Upcoming » (pas de feuille de route
    exposée, contenu stable, cohérent avec le cache). Le changelog privé garde « Upcoming » (D-14). R-56e — public
    identique au privé : non retenu.
- **Conséquences** : résout C-05, C-06, O-10, O-17 (pour l'instant), O-26 ; BR-125 à BR-128 ; F-36 devient v1.

### D-57 — Phase 6 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-15, session [phase 6](../history/2026-11-15-phase-6.md))
- **Source** : demande explicite du porteur « Implémente la phase 6 », puis réponses aux questions (D-56).
- **Contenu** :
  - **Release** (D-14, D-21, BR-045) : fenêtre qui liste les tasks non terminées de la version (200 au plus, avec le
    total) et propose de les déplacer vers la prochaine version planned (par défaut) ou une autre version planned, ou le
    backlog ; les notes s'y complètent. Un seul `db.batch` : UPDATE de la version (gardé : encore planned, cible encore
    planned) puis une CTE qui déplace les tasks et écrit un événement `version_changed` par task, conditionnée par
    `released_at` = horodatage de cette release. Deux releases simultanées : une seule passe (testé).
  - **Dé-publication** (BR-044) : la version redevient planned, `released_at` à NULL ; ses notes restent ; les tasks
    déplacées à la release ne reviennent pas.
  - **Notes** d'une version planned modifiables depuis la page des versions. Progression « n/m done » par version
    (BR-181, D-28) sur cette page.
  - **Changelog privé** `/w/$ws/p/$KEY/changelog` (onglet « Changelog ») : released par semver décroissant, puis
    « Upcoming » par semver croissant ; titres liés à la page de la task.
  - **Changelog public** `/changelog/$ws/$KEY` : hors session, 404 si le projet n'existe pas ou garde son changelog
    privé ; `<title>`, `description` et Open Graph ; ancres `#v1.2.0`. Interrupteur dans les réglages du projet (carte
    « Public changelog », admins, D-17), avec le lien et un bouton « Copy link ».
  - Lecture du changelog en **un aller-retour** (`db.batch` en lecture de trois requêtes) ; le changelog public résout
    le projet par une sous-requête (slug + clé + `changelog_public`) dans chacune.
  - Composants shadcn `dialog` et `switch`.
- **Choix d'implémentation sans décision préalable** (PROPOSED, à valider) : listés dans la session (cible par défaut
  = la plus petite version planned **au-dessus** de celle publiée, sinon le backlog ; notes limitées à 10 000
  caractères ; versions sans task visible gardées avec « No notable changes » ; etc.).

### D-58 — Phase 7 : événements comptés, recomptage, fenêtre des grids, visibilité du profil
- **Statut** : VALIDATED (2026-11-15, réponses aux quatre questions de la session [phase 7](../history/2026-11-15-phase-7.md),
  option recommandée à chaque fois)
- **Contenu** :
  - **O-12 → la grid projet compte tous les événements écrits par une personne** : created, updated,
    status_changed, completed, commented, assigned, version_changed (ceux que le code écrit). Les événements
    **système** (sans auteur : désassignation automatique de D-42) ne comptent pas. **Aucun nouvel événement** :
    cocher une sub-task, supprimer ou restaurer une task ne compte pas. R-58a — ajouter subtask_changed, deleted,
    restored : non retenu ; R-58b — compter aussi les événements système : non retenu.
  - **O-13 → chaque passage en done compte le jour où il a lieu**, au plus une fois par task et par jour. Une task
    terminée, rouverte puis terminée un autre jour compte deux fois ; les grids passées ne bougent jamais. R-58c —
    premier passage seulement : non retenu ; R-58d — dernier passage seulement : non retenu.
  - **O-14 → un an glissant** : les 53 dernières semaines jusqu'à aujourd'hui, une seule grille (P-19 promue pour la
    fenêtre). R-58e — sélecteur d'année façon GitHub : non retenu.
  - **O-15 → page profil `/u/$userId` visible par soi-même et par qui partage au moins un workspace**, 404 sinon
    (P-06 promue pour cette route). La grid reste filtrée par D-12. R-58f — tout utilisateur connecté : non retenu
    (révèle l'existence et le nom des comptes) ; R-58g — son propre profil seulement : non retenu.
- **Conséquences** : résout O-12 à O-15 ; BR-166 à BR-169 ; F-26 devient VALIDATED.

### D-59 — Phase 7 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-15, session [phase 7](../history/2026-11-15-phase-7.md))
- **Source** : demande explicite du porteur « implémente la phase 7 », puis réponses aux questions (D-58).
- **Contenu** :
  - **Fuseau du viewer** (D-23) : colonne `user.timezone` (migration `0004_user_timezone`), déclarée dans les
    `additionalFields` de Better Auth (lue dans la session, non modifiable par ses endpoints). Remplie au premier
    passage connecté par le fuseau du navigateur, **seulement si elle est vide** ; modifiable sur son profil. Le
    serveur refuse un nom que Postgres ne connaît pas (`pg_timezone_names`). UTC tant qu'elle est vide.
  - **Grid projet** (F-21) sur la vue d'ensemble, **grid user** (F-22) sur le profil, filtrable par workspace ou
    projet (`?workspace=…&project=…`, BR-163). Une requête agrégée par grid (`count(distinct task_id)` par jour dans
    le fuseau du viewer).
  - **Vue d'ensemble** (F-23, D-28) : progression de la prochaine version planned, une barre par version (planned et
    3 dernières released), répartition par statut et par type, tasks en retard (5 listées + total), vélocité sur
    12 semaines. Les quatre blocs de stats en un `db.batch` (une requête par bloc, BR-183).
  - **Profil** (F-26) : nom, grid, filtre, carte « Time zone » sur son propre profil ; liens vers le profil depuis
    l'en-tête (son nom) et l'équipe du projet.
- **Choix d'implémentation sans décision préalable** (PROPOSED, à valider) : listés dans la session (semaines du lundi,
  niveaux par quartiles, sa propre grid limitée à ses projets actuels, vélocité en tasks distinctes, etc.).

### D-60 — Phase 8 : Gantt fait maison, task sans échéance, zooms, date cible des versions, start ≤ due
- **Statut** : VALIDATED (2026-11-15, réponses aux quatre questions de la session [phase 8](../history/2026-11-15-phase-8.md),
  option recommandée à chaque fois)
- **Contexte** : le porteur a demandé quelle librairie et quelle stratégie utiliser pour le Gantt ; Claude a proposé
  un Gantt fait maison et listé six points à trancher. Le porteur a répondu « ok implement la phase 8 », puis aux
  questions ci-dessous.
- **Contenu** :
  - **P-05 promue** : Gantt **fait maison**, sans librairie de Gantt. Barres en `div` positionnées en absolu sur une
    frise dont le fond est dessiné en dégradés CSS, une seule zone de défilement (colonne des tasks et en-tête
    `sticky`), glisser par pointer events. H-22 n'est qu'en partie vraie (frappe-gantt et SVAR React Gantt sont sous
    licence MIT) : le choix tient à l'intégration (SSR, thème, filtres partagés, Sheet, mise à jour optimiste, verrou
    D-45) et à des besoins simples (pas de dépendances entre tasks, R-27a). R-60a — librairie de Gantt : non retenue.
  - **Pas de `date-fns`** (P-03 amendée sur ce point) : les dates de planification sont des chaînes `YYYY-MM-DD` ;
    les helpers de jours de la phase 7 passent dans `src/lib/days.ts`, partagés par les grids et le Gantt. R-60b —
    `date-fns` : non retenu.
  - **Task avec un début mais sans échéance** : **barre d'un jour**, « ouverte » (elle s'estompe à droite) ; l'étirer
    vers la droite lui donne une échéance. Le losange reste réservé à l'échéance seule (BR-142). R-60c — losange au
    début : non retenu ; R-60d — la ranger dans « Unscheduled » : non retenu.
  - **Trois zooms** : jour, semaine (par défaut), mois, dans l'URL (`?zoom=day|month`, absent = semaine). R-60e —
    semaine et mois seulement : non retenu.
  - **P-27 promue** : colonne `version.target_date` (`date`, nullable), modifiable par un admin tant que la version
    est planned ; jalon des versions planned. Une version released est placée à son jour de release.
  - **P-28 promue pour `start_date ≤ due_date`** : vérifié par Zod, par le serveur (contre la date déjà enregistrée
    quand une seule change) et par une contrainte `CHECK` en base. Les autres contraintes de P-28 (regex de la clé,
    colonne done, tag insensible à la casse) restent PROPOSED.
- **Conséquences** : F-17 devient VALIDATED ; BR-142 et BR-049 VALIDATED ; BR-066 VALIDATED ; nouvelles règles BR-148
  (task sans échéance) et BR-149 (zooms, glisser). H-22 close (non bloquante).

### D-61 — Phase 8 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-15, session [phase 8](../history/2026-11-15-phase-8.md))
- **Source** : demande explicite du porteur « ok implement la phase 8 », puis réponses aux questions (D-60).
- **Contenu** :
  - Migration `0005_gantt` : `version.target_date` ; contrainte `task_dates_check`, précédée d'un `UPDATE` qui
    **échange** les deux dates des tasks enregistrées à l'envers (aucune sur `dev`).
  - Vue `/w/$ws/p/$KEY/tasks?view=gantt` : tasks datées (500 au plus, les plus tôt d'abord), section « Unscheduled »
    (100 au plus, les plus récentes, avec le total), jalons des versions, ligne « aujourd'hui » dans le fuseau du
    viewer (D-23). Une seule server function `getGantt` (un `db.batch` de trois requêtes). Les filtres de la vue
    s'appliquent aux tasks, pas aux jalons.
  - Modification des dates par `updateTask` (historique, verrou, contrôle start ≤ due) avec mise à jour optimiste
    dans le gestionnaire d'événement (comme le kanban, D-55).
  - Vue chargée à la demande (`React.lazy`, P-24 pour le Gantt) : chunk client de 5 Kio gzip.
  - Date cible éditable sur la page Versions ; `min` / `max` sur les champs de date du détail d'une task.
- **Choix d'implémentation sans décision préalable** (PROPOSED, à valider) : listés dans la session (glisser désactivé
  au toucher, sauvegarde clavier après 800 ms, portée de la frise de 2 ans avant à 3 ans après aujourd'hui, etc.).

### D-62 — Phase 9 : historique gardé à la purge, pas de conversion de sandbox, clonage SQL d'un modèle, cron horaire
- **Statut** : VALIDATED (2026-11-15, réponses aux quatre questions de la session [phase 9](../history/2026-11-15-phase-9.md),
  option recommandée à chaque fois)
- **Contexte** : le porteur a demandé « implémente la phase 9 ». Les questions bloquantes listées pour cette phase
  (C-08, O-02) et les propositions dont dépend la démo (P-14, P-15) ont été posées avant de coder.
- **Contenu** :
  - **C-08 résolu, P-09 promue** : `task_event.task_id` **sans clé étrangère**. La purge à 30 j d'une task
    soft-deleted (D-22) garde ses événements, donc les grids ne changent pas après une suppression. Les événements
    partent toujours avec leur projet (`project_id` en cascade). R-62a — garder la cascade (l'activité d'une task
    purgée disparaît des grids au bout de 30 j) : non retenu. R-62b — ne pas purger les tasks : non retenu.
  - **O-02 résolue : pas de conversion** d'une sandbox en compte réel en v1. S'inscrire ou se connecter depuis la
    démo supprime l'utilisateur anonyme (comportement du plugin `anonymous`) et sa sandbox ; le nouveau compte part
    vide. R-62c — garder la sandbox dans le nouveau compte : non retenu.
  - **P-14 promue** : un **workspace modèle** caché, généré par un script déterministe (`pnpm db:seed-template`) que
    le job de déploiement lance après les migrations ; une fonction PL/pgSQL `clone_demo_workspace(user_id, max)` le
    copie pour chaque visiteur en **un aller-retour**, en décalant les dates à maintenant, et applique le plafond de
    D-30. R-62d — générateur en PL/pgSQL : non retenu (contenu pauvre, difficile à maintenir) ; R-62e — génération
    dans le Worker : non retenue (budget CPU, H-01).
  - **P-15 promue** : Cron Trigger **horaire** (`0 * * * *`), point d'entrée `src/server.ts` qui exporte `fetch` et
    `scheduled`. Trois purges : sandboxes de plus de 24 h (avec leur utilisateur anonyme), tasks soft-deleted depuis
    plus de 30 j, invitations expirées. R-62f — ajouter le ménage des sessions expirées et des lignes `rate_limit` :
    non retenu.
- **Conséquences** : BR-201, BR-204 et BR-205 tranchées ; F-35 rejetée pour la v1 ; C-08 et O-02 résolues.

### D-63 — Phase 9 : exécution et périmètre
- **Statut** : VALIDATED (2026-11-15, session [phase 9](../history/2026-11-15-phase-9.md))
- **Source** : demande explicite du porteur « implémente la phase 9 », puis réponses aux questions (D-62).
- **Contenu** :
  - Migration `0006_demo` : `user.is_anonymous` (plugin `anonymous`), `user.is_bot` (D-24), tables `demo_template`
    (une ligne : workspace modèle, utilisateur « visiteur » à remplacer, version du générateur, ancre des dates) et
    `demo_sandbox` (workspace, visiteur) ; suppression de la clé étrangère `task_event.task_id` (D-62).
  - Migration `0007_demo_functions` (écrite à la main) : `clone_demo_workspace()` (ids remappés par
    `md5(nouveau workspace || ancien id)`, ids des `payload` d'événements remappés, visiteur substitué, horodatages
    décalés de `now() - ancre`, dates de planification du même nombre de jours UTC) ; trigger `BEFORE DELETE` sur
    `user` qui supprime les sandboxes du visiteur, donc **une sandbox vit aussi longtemps que son visiteur** (cron,
    plafond, « End demo », inscription depuis la démo).
  - Modèle : 1 workspace « Orbit (demo) », 2 projets (ORB avec changelog public, MOB), 4 bots + le visiteur, 305 tasks,
    2 731 événements, 590 commentaires, versions released sur un an, version courante avec travail en cours et tasks
    en retard, dates pour le Gantt.
  - « Try the demo » sur la landing : Turnstile, puis la server function `startDemo` vérifie le jeton, crée le visiteur
    par `auth.api.signInAnonymous` et clone sa sandbox. Le plugin `captcha` couvre aussi `/sign-in/anonymous` (appel
    HTTP direct refusé sans jeton). Un visiteur ne peut pas créer de workspace.
  - Bandeau de démo sur les pages connectées, « End demo » à la place de « Sign out », avertissement sur les pages de
    connexion et d'inscription, page dédiée si le visiteur a supprimé sa sandbox.
  - Plafond de 200 sandboxes conservé (mesure : ≈ 1,2 Mo par sandbox, H-06).
- **Choix d'implémentation sans décision préalable** (PROPOSED, à valider) : listés dans la session (contenu du
  modèle, sandbox liée au visiteur par un trigger, slug `demo-<12 hex>`, réécriture du modèle seulement quand la
  version du générateur change, etc.).

### D-64 — Phase 10 (en partie) : WCAG AA partout, ⌘K sur le workspace, raccourcis P-20 + « ? », « / » ouvre ⌘K
- **Statut** : VALIDATED (2026-11-16, réponses aux quatre questions de la session [phase 10](../history/2026-11-16-phase-10.md),
  option recommandée à chaque fois)
- **Contexte** : le porteur a demandé d'implémenter **uniquement** « ⌘K, raccourcis et accessibilité » de la phase 10,
  sans les tests e2e Playwright ni les previews par PR (voir D-65). D-27 valide la fonction (palette + raccourcis),
  mais la liste des raccourcis (P-20) n'était que proposée et le niveau d'accessibilité restait ouvert hors du
  kanban (O-21).
- **Contenu** :
  - **O-21 résolue : WCAG 2.2 AA pour toute l'application** (le kanban l'était déjà, D-54) : audit de chaque page et
    corrections (lien d'évitement, focus visible, contrastes, titres de page, annonces, reflow à 320 px, délai des
    toasts). R-64a — bases seulement (lien d'évitement, focus, labels, landmarks) : non retenu. R-64b — pas de niveau
    formel : non retenu.
  - **Portée de ⌘K : le workspace courant.** Pages et actions, projets visibles, workspaces, et **tasks de tous les
    projets visibles** du workspace (titre, ou clé `ORB-42`, ou numéro `42` / `#42`), avec les mêmes droits que la
    liste des projets (BR-003, BR-004). R-64c — tasks du projet courant seulement : non retenu (aucune task hors d'une
    page projet). R-64d — pas de recherche serveur : non retenu (ne couvre pas la recherche de tasks de D-27).
  - **P-20 promue, avec « ? »** : `c` (nouvelle task), `/` (recherche), `g l` / `g k` / `g g` (liste, board, Gantt),
    `?` (fenêtre d'aide). R-64e — P-20 + aide + onglets (`g o`, `g v`, `g h`, `g p`) : non retenu. R-64f — P-20 sans
    aide : non retenu.
  - **« / » ouvre ⌘K** (même palette). R-64g — filtre texte dans les vues des tasks (`?q=`), focalisé par « / » : non
    retenu.
- **Conséquences** : O-21 résolue ; P-20 promue ; F-24 entièrement VALIDATED ; BR-150 à BR-152.

### D-65 — Phase 10 (en partie) : exécution et périmètre
- **Statut** : VALIDATED (2026-11-16, session [phase 10](../history/2026-11-16-phase-10.md))
- **Source** : demande explicite du porteur : « ok pour le moment je ne souhaite pas implémenter la preview et e2e
  Playwright. Implement uniquement ⌘K, raccourcis et accessibilité de la phase 10. Le déploiement sur cloudflare est
  déjà fait et operationel », puis réponses aux questions (D-64).
- **Contenu** :
  - **Hors périmètre, reportés sans date** : tests e2e Playwright et previews Cloudflare par PR (D-32 n'est pas
    modifiée ; C-15 reste ouverte). Le « déploiement prod » de la phase 10 est déjà fait (D-35).
  - Nouveau domaine `command/` : server function `searchTasks` (workspace middleware, 20 résultats au plus, tasks
    supprimées exclues, correspondance exacte de clé ou de numéro d'abord, puis les plus récemment modifiées),
    palette (`cmdk` via shadcn, filtre des pages en navigateur, recherche des tasks au serveur après 200 ms), fenêtre
    d'aide, écoute globale des raccourcis.
  - `?new` dans l'URL de `/tasks` ouvre le formulaire de création (raccourci `c`, action « New task » de ⌘K).
  - Accessibilité transverse : voir BR-152 et [technical-architecture.md §7.10](../architecture/technical-architecture.md#710-accessibilité-wcag-22-aa-d-64--fait-en-phase-10).
- **Choix d'implémentation sans décision préalable** (PROPOSED, à valider) : listés dans la session (bouton « Search »
  dans l'en-tête, couleurs du focus et des liens, `muted-foreground` plus foncé, raccourcis désactivés quand une
  fenêtre ou un menu est ouvert, message quand `c` est pressé hors d'un projet, etc.).

### D-66 — Restyle monochrome, clair seulement, types par glyphe, rouge destructive, Schibsted Grotesk
- **Statut** : VALIDATED (2026-11-16, session [restyle](../history/2026-11-16-restyle.md))
- **Source** : direction imposée par le porteur dans sa demande (monochrome noir et blanc + gris, aucune couleur
  d'accent, mode clair seulement « pour le moment », types distingués sans couleur, couleurs des types, statuts et tags
  gardées, un seul élément marquant ; aucune logique modifiée), puis réponses aux questions : « Glyphe + couleur en
  renfort », « conserve le rouge pour le moment », « Essaye Schibsted Grotesk ».
- **Contenu** :
  - Interface en noir, blanc et gris ; les seules couleurs restantes sont la palette des colonnes et des tags
    (`lib/colors.ts`), les glyphes des types et le rouge de `destructive`.
  - Mode clair seulement : le thème sombre (P-29) n'est pas fait ; les variantes `dark:` restent inactives.
  - Chaque type a un glyphe et une graisse ; sa couleur n'est qu'un renfort, sur le glyphe.
  - Police principale : Schibsted Grotesk (« essaye » : peut être revue).
- **Choix de détail** (PROPOSED) : P-33.

### D-67 — Navigation en sidebar (shadcn Sidebar), rail d'icônes avec les clés des projets
- **Statut** : VALIDATED (2026-11-17, session [sidebar](../history/2026-11-17-sidebar.md))
- **Source** : demande du porteur (remplacer la navigation de l'en-tête par une sidebar, sans toucher à la logique
  métier ; contenu de la sidebar et de l'en-tête de page fixés par lui), puis réponse au plan : « ok pour tes
  recommendation à part la sidebar repliée, je suohaite un rail d'icônes de 48 px avec les clés des projets, mais sans
  les versions. »
- **Contenu** :
  - Composant : **Sidebar de shadcn/ui** (avec Collapsible, Breadcrumb, Tooltip), sur les primitives `radix-ui` déjà
    installées ; aucune nouvelle dépendance npm.
  - Sidebar repliée sur ordinateur : **rail d'icônes de 48 px**, les projets représentés par leur clé, **sans les
    versions** (R-67a — sidebar entièrement masquée : non retenu).
  - « Settings » du menu du compte : le **profil, ouvert sur la carte du fuseau horaire** (`/u/$id#settings`), seul
    réglage personnel (R-67b — paramètres du workspace, R-67c — nouvelle page `/settings` : non retenus).
  - Changer de workspace : même page pour les pages du workspace (projets, paramètres) ; depuis une page de projet ou
    le profil, **accueil du nouveau workspace** (un projet n'appartient qu'à un workspace ; R-67d — même sous-page si
    une clé identique existe : non retenu). Chaque entrée du sélecteur est un lien.
  - Données de navigation : **nouvelle server function en lecture seule `listProjectNav`** (projets visibles,
    BR-003 / BR-004, et leurs versions, sans comptage), chargée par le loader du workspace (R-67e — `listProjects`
    + `listVersions` par projet déplié : non retenu).
  - État ouvert / replié gardé dans un cookie lu par le serveur : pas de saut au chargement.
- **Choix de détail** (PROPOSED) : P-34.

### D-68 — « My tasks » : tasks ouvertes assignées, groupées par échéance, à l'échelle du workspace
- **Statut** : VALIDATED (2026-11-17, session [my tasks et top contributors](../history/2026-11-17-my-tasks-top-contributors.md))
- **Source** : demande du porteur (« Mes tâches en cours, où l'utilisateur peut voir ses tâches à faire (de la journée
  ou autre, à voir) »), puis grilling : « oui à tout » aux deux tours de questions (recommandations acceptées), et
  « oui, go » au récapitulatif.
- **Contenu** :
  - Page **`/w/$ws/my-tasks`** : les tasks de **tous les projets visibles du workspace courant** (R-68a — tous les
    workspaces ; R-68b — un seul projet, déjà possible avec le filtre « assigné » de la liste : non retenus).
  - « Mes » tasks : **`assignee_id` = moi**, non supprimées, hors colonnes done (R-68c — inclure les tasks créées par
    moi sans assigné : non retenu, elles relèvent du triage).
  - **Groupes calculés depuis l'échéance**, dans le fuseau du viewer (D-23), une task dans un seul groupe, dans cet
    ordre : *Overdue* → *In progress* → *Today* → *Next 7 days* (demain à J+7, glissant) → *Later* → *No due date*.
    Une task `in_progress` en retard reste dans *Overdue*. Seule la `due_date` place une task ; la `start_date` est
    affichée seulement. R-68d — sélection manuelle « My day » (nouvelle table) ; R-68e — liste triée sans groupes ;
    R-68f — semaine calendaire : non retenus.
  - **Statut modifiable sur place** avec le sélecteur de la vue liste (colonnes du projet de chaque task) ; le titre
    ouvre la task dans son projet (R-68g — page en lecture seule : non retenu). Une task passée en done **reste à sa
    place, barrée**, jusqu'au prochain chargement, avec un toast, sans « Undo » (R-68h — retrait immédiat ; R-68i —
    « Undo », qui écrirait `completed` puis une réouverture : non retenus).
  - **Améliorations retenues** : badge dans la sidebar (*Overdue* + *Today*, sans les tasks seulement en cours),
    entrée ⌘K « My tasks » et raccourci **`g m`**, filtre par projet dans l'URL (`?project=KEY`), section
    *In progress*. R-68j — résumé sur l'accueil du workspace : non retenu pour l'instant (le badge suffit).
  - **Démo** : le modèle donne au visiteur, quelle que soit l'ancre, au moins une task en retard, une due aujourd'hui
    et une en cours.
- **Choix de détail** (PROPOSED) : P-36.

### D-69 — Top contributors dans la vue d'ensemble du projet
- **Statut** : VALIDATED (2026-11-17, même session)
- **Source** : demande du porteur (« dans l'overview d'un projet, la liste des utilisateurs qui ont réalisé le plus
  d'activité sur ce projet. Un top 3 avec leur avatar, nom, et stat sur les tâches réalisées »), puis grilling
  (« oui à tout », « oui, go »).
- **Contenu** :
  - Classement par **tasks menées à done et créditées** à la personne (`completed` + `credited_user_id`, la règle de
    la grid user : D-08, BR-162, au plus une fois par task et par jour, BR-168) ; à égalité, par l'**activité**
    (tasks touchées, mesure de la grid projet, D-58), puis par le nom (R-69a — activité brute d'abord : non retenu,
    elle favorise qui déplace des cartes plutôt que qui termine).
  - Fenêtre : **les 30 derniers jours** (R-69b — depuis la création du projet, qui se fige ; R-69c — sélecteur 30 jours
    / tout : non retenus).
  - Classées : les personnes qui ont **actuellement accès** au projet, membres du projet et owners / admins du
    workspace (BR-003) ; un ex-membre garde ses crédits dans `task_event` mais n'apparaît pas (R-69d — tous ceux qui
    ont un crédit : non retenu, leur profil peut ne plus être visible, BR-164).
  - Carte sobre **« Top contributors »** dans la colonne de droite, au-dessus de « About » : rang, avatar, nom (lien
    vers le profil), « N tasks done » et l'activité en secondaire ; ni podium ni médailles (D-66). Moins de 3 personnes
    classées : celles qui existent ; aucune : un message.
  - **Améliorations retenues** : une **sparkline** des complétions par contributeur, et la ligne **« You »** (rang du
    viewer) sous le top quand il n'y est pas et a au moins une task terminée. R-69e — page « See all » (classement
    complet, qui pousse à la compétition) ; R-69f — stats par type ou délai moyen (définition à trancher) : non
    retenus.
- **Choix de détail** (PROPOSED) : P-36.

### D-70 — Profil : sidebar complète, avatar et nom centrés, grid sans carte
- **Statut** : VALIDATED (2026-11-18, session [profil](../history/2026-11-18-profile-layout.md))
- **Source** : demande du porteur (« lorsque l'on va sur la page profile, les liens de la sidebar disparaissent […]
  Il faut que tous les liens restent affichés », puis la mise en page du profil).
- **Contenu** :
  - Sur le profil (`/u/$userId`, hors layout du workspace), la sidebar garde **tous ses liens** : Projects, My tasks,
    Settings du workspace et les projets avec leurs versions, comme dans un workspace.
  - **Avatar plus grand et nom en dessous, centrés** sur la page.
  - **Grid centrée, sans bordure de conteneur** (plus de carte autour) ; **sélecteur de projets plus petit et discret**.
- **Choix de détail** (PROPOSED) : P-37.

### D-71 — Profil : filtre sous la grid, cards « Tasks completed » et « Current streak », radar des types
- **Statut** : VALIDATED (2026-11-18, session [profil](../history/2026-11-18-profile-layout.md), second tour)
- **Source** : demande du porteur (select sous la grid à l'opposé de la légende, texte au-dessus retiré, deux cards,
  chart des types « radial ou radar, à voir »), puis grilling Q1 à Q11 : « oui à tout », « ok implémente tout ».
- **Contenu** :
  - Plus de texte au-dessus de la grid (titre « Completed tasks » pour les lecteurs d'écran seulement) ; le **select
    des projets sous la grid, à gauche**, la légende à droite. Le select filtre la grid, les cards et le chart.
  - **Card « Tasks completed »** : le total de la grid en grand, « completed in the last year. Credited to the
    assignee. », et « Only projects you can see are counted. » sur le profil des autres.
  - **Card « Current streak »** : série en cours en jours, « Longest: N days » en secondaire (BR-170 : aujourd'hui ne
    casse pas la série tant qu'il n'est pas fini ; fuseau du viewer). Série en cours seule ou record seul : non retenus.
  - **Card « Completed by type »** : **radar** monochrome (D-66) à 6 axes, glyphe, type et nombre au bout de chaque
    axe ; à côté, la liste des types par nombre et pourcentage (alternative accessible) ; survol partagé entre les
    deux. R-71a — radial bar (un anneau extérieur paraît plus grand à valeur égale) ; R-71b — barres horizontales
    (le porteur voulait du radial) : non retenus.
  - Type **actuel** de la task, tasks purgées exclues (BR-171) ; R-71c — type figé dans l'événement `completed`
    (migration et rattrapage) : non retenu.
  - SVG fait maison, sans dépendance ; comptes par type dans le `db.batch` du profil ; série en règle pure testée.
  - États : 0 partout si rien, radar vide avec « No completed tasks yet » ; filtre inconnu : grid, cards et chart
    masqués, message seul.
- **Choix de détail** (PROPOSED) : P-38.

### D-72 — Mobile : sensation d'app native, zones sûres, barre du navigateur, barre d'onglets et menu pleine largeur
- **Statut** : VALIDATED (2026-11-18, session [mobile](../history/2026-11-18-mobile.md))
- **Source** : demande du porteur (« Adapte les pages de mon app au mobile, le but est de donnée l'impression d'une
  app native avec les zones sûres (encoche, barre du bas) et la barre du navigateur. Un menu qui s'ouvre en full width
  en plus de la barre du bas, ect... »), avec les skills `mobile-native` et `responsive-design`.
- **Contenu** :
  - Les pages s'adaptent au téléphone pour **paraître une app installée** plutôt qu'un site dans un navigateur.
  - **Zones sûres** : la page va d'un bord à l'autre ; son contenu s'écarte de l'encoche, de la barre du bas
    (indicateur d'accueil) et des coins.
  - **Barre du navigateur** prise en compte : hauteurs qui suivent la partie visible, couleur de la barre accordée à
    l'en-tête.
  - Sur téléphone, une **barre d'onglets en bas** ; le **menu** (la navigation de la sidebar) s'ouvre en **pleine
    largeur, en plus de cette barre**, qui reste visible.
- **Remplace en partie** : P-34 pour la Sheet mobile de 18rem (proposition, pas une décision).
- **Choix de détail** (PROPOSED) : P-39.

### D-73 — Landing : fond du hero discret, section features épurée, crédit du footer
- **Statut** : VALIDATED (2026-11-18, session [landing](../history/2026-11-18-landing.md))
- **Source** : demande du porteur (« améliorer le design de ma hero section pour la rendre plus unique avec un shader
  ou un pattern en background. Quelque chose de discret mais moderne qui match avec le design global du dashboard.
  Ajoute également un sections features très épurer qui reprend les principal feature de l'app. En fin dans le
  footer, précise que cette app est developpé par @valentin_afso (avec un lien vers mon portfolio :
  valentinafonso.com) »), avec le skill `frontend-design`.
- **Contenu** :
  - Le hero de la landing a un **fond** (shader ou motif) **discret et moderne**, accordé au design du dashboard.
  - Une **section features très épurée** reprend les principales fonctionnalités de l'app.
  - Le **footer** dit que l'app est développée par **@valentin_afso**, avec un lien vers **valentinafonso.com**.
  - Complément (même session) : ce lien s'ouvre **dans un nouvel onglet** (« ouvre le lien vers mon portfolio dans
    un nouvel onglet »).
- **Choix de détail** (PROPOSED) : P-40.

### D-74 — Landing : belle sur téléphone, bureau inchangé
- **Statut** : VALIDATED (2026-11-18, session [landing sur téléphone](../history/2026-11-18-landing-mobile.md))
- **Source** : demande du porteur (« fait en sorte que ma landing page soit parfaitement responsive et belle en
  repsonsive pour la version mobile. Ne change rien pour la vresion desktop. »), avec les skills `mobile-native` et
  `responsive-design`.
- **Contenu** :
  - La landing est **parfaitement responsive et belle sur téléphone**.
  - La **version bureau ne change pas**.
- **Choix de détail** (PROPOSED) : P-41.

---

## Partie B — Propositions (P-01 à P-41) — statut PROPOSED

> Proposées par Claude (réponses initiales aux 4 questions du brief, puis rédaction du plan). Elles sont incluses
> dans le plan approuvé globalement, mais **aucune n'a été validée individuellement**. Elles deviennent VALIDATED
> seulement sur confirmation explicite (nouvelle entrée D-xx).
>
> **Promotions** : P-01 → D-33 ; P-02 (amendée) → D-33 ; P-17 → D-38 (2026-11-14) ; P-21 remplacée par D-40 (2026-11-14) ;
> P-12 → D-48, P-31 → D-45, P-30 remplacée en partie par D-44 (2026-11-15) ; P-04 et P-06 promues **en partie** → D-50
> (2026-11-15) ; P-03 et P-06 promues **en partie** → D-52 (2026-11-15) ; P-04 promue **en entier** → D-54
> (2026-11-15) ; P-16 promue et P-06 promue pour l'URL du changelog public → D-56 (2026-11-15) ; P-19 promue pour la
> fenêtre d'un an glissant et P-06 promue pour la route du profil → D-58 (2026-11-15) ; P-05 et P-27 promues, P-28
> promue **en partie** (start ≤ due), P-03 amendée (sans `date-fns`) → D-60 (2026-11-15) ; P-09, P-14 et P-15 promues
> → D-62 (2026-11-15) ; P-20 promue, avec « ? » en plus → D-64 (2026-11-16).

| ID | Proposition | Contexte / problème | Alternatives évoquées | Raisons | Conséquences / liens |
|---|---|---|---|---|---|
| P-01 | Driver `drizzle-orm/neon-http` ; suppression de `pg` et `src/db.ts` ; atomicité via `db.batch()` ou CTE | Deux clients concurrents dans le scaffold ; client TCP global inadapté à Workers (H-08) | `node-postgres` actuel | Sans état, compatible Workers. `db.batch()` est cité dans D-21 et la compatibilité `neon-http` dans D-25. | Pas de transaction interactive (H-09) |
| P-02 | Remise au propre du scaffold (phase 0) : passage à pnpm, retrait de `vite-plugin-neon-new` / `neon-vite-plugin.ts` / `db/init.sql` / `todos`, `drizzle-kit` en devDependencies, wrangler `name: taskr`, `drizzleAdapter` | Constats du §2 de l'architecture | — | Aligner le repo sur la stack (pnpm) et sur la propre base Neon du porteur | Résout C-04 |
| P-03 | Bibliothèques : TanStack Query (+ SSR query), TanStack Table, TanStack Form, `date-fns`, `drizzle-zod` | Réponse de Claude à « améliorations de la stack ? » | react-hook-form (non discuté) | Écosystème TanStack cohérent, cache, mises à jour optimistes | `date-fns` écarté par D-60 (R-60b) |
| P-04 | Kanban : `@dnd-kit` + `fractional-indexing` ; `moveTask` recalcule la clé côté serveur à partir des voisins ; « load more » au-delà de 100 cartes | Réponse de Claude à « comment implémenter le kanban ? » | — | Accessible au clavier ; un déplacement ne modifie qu'une ligne | — |
| P-05 | Gantt **fait maison** (CSS grid, zoom, pointer events, losange pour une task qui n'a qu'une échéance) | Réponse de Claude à « comment implémenter le Gantt ? » | Libs (lourdes ou GPL, H-22) | Léger, montre mieux les compétences | Charge de dev plus élevée. **Promue → D-60** |
| P-06 | Route unique `/tasks?view=…` avec filtres partagés dans l'URL ; détail de task en Sheet via `?task=` ; profil `/u/$userId` ; changelog public `/changelog/$ws/$KEY` | Rédaction du plan | Exemples d'URL de D-15 et D-20 | URL partageable, board qui reste monté | **Conflits C-06, C-07** |
| P-07 | IDs du domaine en uuid v7 générés côté application ; `text` pour Better-auth ; `timestamptz` | — | serial, nanoid | Index ordonnés dans le temps | — |
| P-08 | Détail du schéma (colonnes, contraintes, index, enum des événements dont `reopened`) | Rédaction du plan | — | — | Voir [../architecture/data-model.md](../architecture/data-model.md) |
| P-09 | `task_event.task_id` **sans FK** | La purge à 30 j des tasks soft-deleted effacerait les événements par cascade, contrairement à D-22 | FK `SET NULL` (casse `COUNT(DISTINCT)`) | Garde les grids stables | Résout C-08. **Promue → D-62** |
| P-10 | Progression des sub-tasks calculée par agrégat (pas de compteurs dénormalisés) | — | Compteurs sur `task` | Pas de risque d'incohérence à cette échelle | — |
| P-11 | Allocation du numéro de task par une CTE (`UPDATE … RETURNING` → `INSERT`) | `neon-http` sans transaction interactive | Deux requêtes | Atomique en une instruction | H-19 |
| P-12 | Validation Zod partagée, bornes de longueur (titre 200, description 20 k, commentaire 5 k), réponse **404** pour un projet inaccessible, couche d'accès `repos/*` avec `ctx` | Sécurité | 403 | Ne révèle pas l'existence d'un projet | — |
| P-13 | Workspace actif déduit de l'URL, pas de `session.activeOrganizationId` | Le plugin `organization` gère une organisation active en session (mentionné en D-02) | Organisation active en session | Plusieurs onglets ou workspaces sans conflit | — |
| P-14 | Démo : fonction PL/pgSQL `clone_demo_workspace(user_id)` qui copie un workspace modèle en décalant les dates ; modèle généré par `pnpm db:seed-template` | Générer ~3 000 lignes dans le Worker dépasserait le budget CPU (H-01, H-23) | Génération dans le Worker | Un seul aller-retour, le travail est fait par Postgres | **Promue → D-62** (+ plafond D-30 dans la même fonction) |
| P-15 | Cron horaire `0 * * * *` ; point d'entrée `src/server.ts` qui exporte `fetch` + `scheduled` | D-03, D-22, invitations | — | — | H-15. **Promue → D-62** |
| P-16 | Changelog public : `Cache-Control: public, s-maxage=60, stale-while-revalidate=600` **sans purge** | Le Cache API est local à chaque datacenter (H-11) | Purge à la release (texte de D-15) | Simplicité | **Conflit C-05** ; domaine requis (O-17). **Promue → D-56** (2026-11-15), sans domaine pour l'instant |
| P-17 | Format de hash versionné `pbkdf2$<iter>$<salt>$<hash>` ; itérations calibrées par benchmark ; compromis OWASP documenté dans le README | D-11 | — | Pouvoir augmenter les itérations plus tard | C-11, O-23. **Promue → D-38** |
| P-18 | Sécurité complémentaire : headers (CSP, nosniff, Referrer-Policy, `frame-ancestors 'none'`), liens Markdown en `rel="noopener nofollow"` sans `rehype-raw`, cookies httpOnly / Secure / SameSite=Lax, `trustedOrigins`, Turnstile **aussi sur la connexion** | Objectif « sécurisé » | — | Bonnes pratiques | — |
| P-19 | Grid : SVG 53 × 7, 5 niveaux (quantiles), accessibilité ; **fenêtre d'un an glissant** | — | Sélecteur d'année façon GitHub | — | O-14 |
| P-20 | Raccourcis : `c`, `/`, `g k` / `g l` / `g g` | D-27 | — | — | **Promue → D-64 (2026-11-16)**, avec `?` (aide) en plus |
| P-21 | Arborescence cible (`server/`, `shared/`, `features/`…) | — | — | Séparer clairement serveur / client | **Remplacée par : D-40** (découpage par domaine) |
| P-22 | Ordre d'implémentation en phases 0 à 10 | — | — | Droits et schéma d'abord ; Gantt et démo plus tard | — |
| P-23 | Vérification : branche Neon **éphémère** en CI, tests de droits par rôle, scénarios Playwright, `wrangler deploy --dry-run`, Lighthouse ≥ 95, suivi du CPU | D-32 parle d'une « branche Neon dev » | Branche dev partagée | Isolation des tests | H-20 |
| P-24 | Performance : découpage du code par route, Gantt et aperçu Markdown en lazy, `defaultPreload: 'intent'` | Objectif « rapide » | — | — | — |
| P-25 | Temps réel via Durable Objects + WebSocket en **v2 « si besoin »** | Texte de l'option D-18 | — | — | H-12 |
| P-26 | Enum `task_type` : feat, fix, perf, refactor, chore, docs, style, test, ci | Le brief cite « feat, fix, chore, style, test, etc. » | Ajouter build, revert… | Conventional Commits | — |
| P-27 | `version.target_date` pour placer les versions planned en jalons dans le Gantt | D-07 parle de « date de release », qui n'existe pas pour une version planned | — | — | Comble un manque de D-07. **Promue → D-60** |
| P-28 | Contraintes : regex de la clé projet, au moins une colonne done, tag unique insensible à la casse, `start_date ≤ due_date` | — | — | Intégrité | `start_date ≤ due_date` **promue → D-60** ; le reste PROPOSED |
| P-29 | Thème clair / sombre (shadcn) | — | — | — | — |
| P-30 | Supprimer une version → ses tasks passent au backlog (`ON DELETE SET NULL`) | Non discuté | Interdire la suppression d'une version non vide | — | O-08 |
| P-31 | Une task d'une version released refuse **toute** modification | D-14 ne vise que l'ajout de tasks et la réouverture | Verrou limité à ce que dit D-14 | Changelog immuable | O-09 |
| P-32 | Colonnes (phase 3) : à la suppression, les tasks ne vont que vers une colonne de **même catégorie** ; la **catégorie** d'une colonne qui contient des tasks (même soft-deleted) ne change pas | D-43 laisse l'admin choisir n'importe quelle colonne ; changer de catégorie en masse terminerait ou rouvrirait des tasks (`completed_at`, crédit de l'assigné dans les grids, D-08) à cause d'un simple réglage | Transfert libre avec événements `completed` / réouverture pour chaque task | Les grids ne bougent que sur une vraie action sur une task ; pas d'événement `reopened` nécessaire (non créé, D-49) | Implémenté en phase 3 (D-51) ; supprimer la seule colonne d'une catégorie qui contient des tasks demande d'abord d'en créer une autre |
| P-33 | Restyle (D-66) : tokens (gris `#F2F2F2` / `#FAFAFA` / `#E5E5E5` / `#A3A3A3` / `#666`), radius 6 / 4 / 2 px selon la hiérarchie, une seule ombre pour les calques flottants, échelle 11 / 12 / 14 / 16 / 20 / 36 px, IBM Plex Mono pour les jetons de code, nom du projet en 36 px / 800 comme élément marquant, traitements du kanban, de la liste, du Gantt (hachures pour « overdue »), des stats et de la grille (rampe de gris) | Le porteur a fixé la direction, pas ces valeurs | Valeurs shadcn zinc par défaut | Une hiérarchie lisible sans couleur | Implémenté le 2026-11-16 ([session](../history/2026-11-16-restyle.md)) |
| P-34 | Sidebar (D-67) : fond `#FAFAFA` et filet `#E5E5E5`, élément actif blanc avec filet (comme le segment actif du switch de vue), contour de focus à l'intérieur des éléments ; 15rem, 18rem en Sheet mobile, rail 48 px ; workspace par son nom en gras et son rôle (initiale dans un carré à filet dans le rail), personne en cercle ; clés des projets en mono (40 px dans le rail, nom en `sr-only`) ; versions en mono avec les losanges du Gantt (sortie pleine, prévue creuse), version en cours (`nextPlanned`) seule en noir et gras ; versions prévues + 3 dernières sorties + « All versions » ; une version ouvre `/tasks?version=` en gardant la vue ; en-tête de page non collant, fil d'Ariane avec « / », switch de vue en icônes seules sous 640 px ; bandeau démo dans la colonne de contenu ; « Create or join… » masqué pour un visiteur démo ; lien « Taskr » vers `/` retiré ; ⌘B / Ctrl+B dans l'aide « ? » ; cookie `sidebar_state` d'un an, `SameSite=Lax` | Le porteur a fixé le contenu et le composant, pas ces valeurs | Valeurs et gabarit shadcn par défaut (fond gris de l'actif, carré noir du workspace, icône par ligne) | Rester dans le système monochrome de D-66 ; l'élément marquant reste le nom du projet | Implémenté le 2026-11-17 ([session](../history/2026-11-17-sidebar.md)) ; la Sheet mobile de 18rem est remplacée par le menu pleine largeur le 2026-11-18 (D-72, P-39) |
| P-35 | Chargements lents : rien avant **500 ms**, puis indicateur gardé au moins **400 ms** (router : `defaultPendingMs` / `defaultPendingMinMs` ; le reste : `useDelayedLoading`) ; barre de progression de 2 px en haut de la fenêtre pendant une navigation lente ; skeleton à la forme de chaque page (`pendingComponent`), sauf les tasks et le profil, dont la query string porte les filtres : le skeleton des tasks vient du layout du projet, seulement en arrivant d'un autre chemin ; skeletons différés pour la Sheet d'une task, les commentaires et l'aperçu de release ; chunk du Gantt attendu par le loader | Demande du porteur (2026-11-17) : du loading et des skeletons là où il le faut, seulement si le chargement est trop long, sans rebond | Délais par défaut du router (1 000 / 500 ms) ; skeleton immédiat ; `pendingComponent` sur les tasks (remplace les filtres et le focus à chaque filtre lent) ; suspension dans le `pendingComponent` (ne garde pas la page : état pending publié hors transition) | Sous ~500 ms l'attente se lit comme la réponse au clic ; la durée minimale évite un skeleton de quelques ms ; les filtres et le focus restent en place | Implémenté le 2026-11-17 ([session](../history/2026-11-17-loading.md)) ; §7.7 bis de l'architecture |
| P-36 | My tasks (D-68) et top contributors (D-69), détails : **fenêtre du top = 30 jours calendaires dans le fuseau du viewer, aujourd'hui compris** (et non `now() - 30 jours`, recommandé en Q15) ; « activité » = tasks **distinctes** touchées sur la fenêtre ; rangs ordinaux (pas d'ex æquo) ; sparkline = complétions par jour ; **badge = tasks ouvertes dues aujourd'hui ou avant, quelle que soit la colonne** (une task en cours due aujourd'hui compte) ; 500 tasks au plus sur la page ; filtre par projet appliqué dans le navigateur, sélecteur affiché à partir de 2 projets ; date en retard en noir et gras (pas de rouge, D-66) ; titre → Sheet `?task=n` au-dessus de la liste ; badge et liste en TanStack Query, invalidés par **toute** mutation (`MutationCache`) ; modèle de démo v2 : 3 tasks fixes du visiteur dans ORB (todo due J-2, todo due J, en cours due J+3) | Le porteur a validé le fond (D-68, D-69), pas ces valeurs | `now() - 30 jours` (la somme de la sparkline ne correspondrait pas au total, et le reste de l'app compte en jours du viewer) ; badge sur les seuls groupes *Overdue* + *Today* (une task en cours due aujourd'hui serait due sans être comptée) ; rouge pour le retard | Total = somme de la courbe ; cohérence avec les grids (D-23) ; badge = « ce qui est dû » | Implémenté le 2026-11-17 ([session](../history/2026-11-17-my-tasks-top-contributors.md)) |
| P-37 | Profil (D-70), détails : la sidebar est celle du **dernier workspace ouvert** (cookie `last_workspace` d'un an, `SameSite=Lax`, écrit par le navigateur à chaque page de workspace, lu par le serveur), sinon du premier workspace ; le filtre de la grid (`?workspace=`) ne la change pas ; fil d'Ariane « Profile » seul ; aucune entrée active ; avatar de 96 px (initiales en `text-3xl`), « You » sous le nom sur son propre profil ; titre de la grid « N tasks completed in the last year » au-dessus d'elle, à sa largeur ; sélecteur de 28 px, sans bordure ni fond, texte gris, fond gris au survol ; carte « Time zone » centrée, 48rem au plus | Le porteur a fixé le résultat, pas ces moyens ni ces valeurs | Workspace du filtre de la grid (la sidebar changerait avec le filtre) ; workspace de la page précédente seulement (perdu au rechargement ou sur un lien direct) ; premier workspace toujours (on change de contexte en ouvrant son profil) | Le profil s'ouvre depuis un workspace : on y reste ; rendu serveur juste, sans saut | Implémenté le 2026-11-18 ([session](../history/2026-11-18-profile-layout.md)) |
| P-38 | Profil (D-71), détails : cards côte à côte à partir de 640 px, chiffre en `text-3xl` ; libellés « Tasks completed », « Current streak », « Longest: N days. Days in a row with a completed task. » ; titre de la card du chart « Completed by type », sous-titre « Current type of the tasks completed in the last year. » ; radar de 300 × 250 (rayon 78, 4 anneaux à 25 % d'écart), échelle linéaire sur le maximum, remplissage noir à 10 %, contour de 2 px, points de 8 px cerclés de la couleur de la card, cible de survol de 24 px ; libellés d'axe sur deux lignes (glyphe + type en mono, nombre en gras) ; liste triée par nombre décroissant (égalités dans l'ordre fixe), pourcentages arrondis sur le total du chart ; select sur la ligne de la légende (`controls` de `ContributionGrid`) | Le porteur a validé le fond (D-71), pas ces valeurs | Recharts / chart shadcn (nouvelle dépendance) ; libellés d'axe sur une ligne (trop larges à 320 px) ; échelle racine | Lisible à 320 px ; cohérent avec la grid et la sparkline faites main | Implémenté le 2026-11-18 ([session](../history/2026-11-18-profile-layout.md)) |
| P-39 | Mobile (D-72), moyens et valeurs : **seuil `md` (768 px)**, celui de la sidebar ; **barre d'onglets** de 56 px + zone sûre du bas, blanc à 90 % flouté, 4 onglets **Projects** (accueil du workspace, actif aussi dans un projet), **My tasks** (badge des tasks dues), **Search** (⌘K), **Menu** (ouvre / ferme le menu, actif quand il est ouvert), masquée quand un champ texte a le focus sur écran tactile (le clavier est sorti) ; **menu** = la sidebar en Dialog Radix **non modal**, du haut de l'écran jusqu'à la barre, page derrière `inert`, fondu + 8 px en 200 ms, lignes de 44 px en 16 px, raccourci ⌘K masqué, focus rendu à l'onglet Menu, tooltips de la sidebar fermés hors rail (sinon ils prenaient le premier Échap) ; **en-tête** collant sous la barre d'état en dessous de `md`, translucide, sur une ligne (niveau workspace du fil d'Ariane masqué quand un niveau plus profond existe), sans bouton de sidebar ; bande opaque sous la barre d'état ; variables `--safe-*` et `--tab-bar-height` ; marges ≥ zones sûres latérales ; sidebar élargie de la zone sûre gauche en paysage ; **viewport** `viewport-fit=cover`, `interactive-widget=resizes-content`, zoom autorisé ; `theme-color` `#FFFFFF` et `color-scheme: light` (D-66) ; **manifest** (`standalone`, `start_url` `/w`, icônes 192 / 512 / maskable, `apple-touch-icon` 180, barre d'état iOS `default`) ; pas de surbrillance au toucher, pas d'inflation du texte, **`overscroll-behavior: none` dans l'app seulement** (la landing et le changelog public gardent le tirer-pour-rafraîchir), `touch-action: manipulation`, pas de sélection du libellé des contrôles, survol limité aux pointeurs qui survolent ; **états pressés** (`active:`) des boutons, items de menu et de sidebar, réduction à 0,97 sous le doigt, items de menu de 40 px au toucher ; **dialogs en bottom sheet** sous 640 px (courbe des sheets iOS, 300 ms, boutons empilés de 44 px), palette sous la barre d'état ; **Sheets** en plein écran avec zones sûres, 300 / 200 ms au lieu de 500 / 300, bouton de fermeture de 32 px ; champs en 16 px sur téléphone (palette, éditeur Markdown) ; **board** colonne par colonne (snap, sauf pendant un glisser), colonnes de `min(18rem, 100vw − 4rem)`, appui long d'une carte sans sélection ni menu contextuel ; **onglets du projet** en bande défilante, l'onglet actif centré ; `svh` pour les premiers écrans, `dvh` pour la sidebar, Gantt à `70svh` ; toasts au-dessus de la barre, barre de progression sous la barre d'état | Le porteur a fixé le résultat (D-72), pas ces moyens ni ces valeurs | Sheet latérale de 18rem (P-34) ; menu modal qui recouvre la barre (deux taps pour changer d'onglet) ; 5 onglets avec un « + » (une task demande un projet) ; en-tête non collant ; `user-scalable=no` (WCAG 1.4.4) ; dialogs centrés sur téléphone ; tirer-pour-rafraîchir gardé dans l'app | Gestes et repères d'une app native ; une ligne de CSS plutôt que du JavaScript ; ordinateur inchangé (tout est sous `md` / `sm`, au toucher ou à zone sûre non nulle) | Implémenté le 2026-11-18 ([session](../history/2026-11-18-mobile.md)) ; §7.11 de l'architecture |
| P-40 | Landing (D-73), forme et valeurs : **fond = grille de contributions sans fin** en fragment shader WebGL (cellules de 11 px à 2 px d'écart comme les grids de l'app, en pixels entiers de l'appareil, DPR ≤ 3), 5 niveaux en noir à alpha 0,04 / 0,10 / 0,18 / 0,30 / 0,44 sur le blanc (rampe de D-66 éclaircie), bruit lent tramé par jour, foyer à droite (82 %, 40 %) sur écran ≥ 768 px en paysage, au-dessus du texte (62 %, 22 %) sinon, fondu sous les 48 / 80 premiers px et sur le dernier quart ; **zone protégée** autour de la boîte réelle du texte et des boutons du hero (16 px de marge, 72 px de fondu), pointeur compris ; la souris allume les jours dans un rayon d'environ 8 cellules (souris seulement, pas au toucher) ; ~30 images / s, arrêt hors écran, image fixe en mouvement réduit, rien sans WebGL, fondu d'entrée de 700 ms ; **hero** : texte à gauche sur le bord commun de la page (`max-w-6xl`), titre `clamp(2.75rem, …, 4.5rem)` 800 à −0,045em, texte inchangé, en bas du premier écran sur téléphone et tablette en portrait, centré sinon ; « Get started » et « Try the demo » sur une ligne (`children` de `TryDemo`) ; **features** : titre « From backlog to changelog » (20 px, 700), six entrées sans carte avec filet au-dessus (Versioned projects, List, board and Gantt, Typed tasks, Changelog on release, Contribution grids, Keyboard first), chacune ouverte par un morceau de la vraie interface `aria-hidden` (losanges de version, sélecteur de vue, `TaskTypeBadge`, ligne de changelog, mini-grille, `Kbd`) ; 1 / 2 / 3 colonnes ; **footer** hors de `<main>`, « Taskr » et « Built by @valentin_afso », lien dans un nouvel onglet (D-73) avec `rel="noopener noreferrer"` et « (opens in a new tab) » pour les lecteurs d'écran | Le porteur a fixé le résultat (D-73), pas cette forme ni ces valeurs | Grille de points avec halo radial derrière un hero centré (motif par défaut) ; dégradé ou couleur d'accent (contraire à D-66) ; cartes à icônes pour les features ; numérotation 01-06 (ce n'est pas une suite) ; zones protégées par géométrie fixe selon l'écran (le texte passait sous l'activité en tablette portrait) ; Canvas 2D | Le fond reprend l'artefact signature de Taskr au lieu d'une décoration ; un seul élément marquant (hero), le reste dans le vocabulaire discret du dashboard ; texte lisible à toute taille grâce à la zone mesurée | Implémenté le 2026-11-18 ([session](../history/2026-11-18-landing.md)) ; vrai GPU, vrai téléphone, axe et Lighthouse non vérifiés ; foyer en portrait et test « écran large » amendés par P-41 |
| P-41 | Landing sur téléphone (D-74), moyens et valeurs : tout passe par `max-sm:` (< 640 px), `pointer-coarse:` ou la branche portrait du shader, rien au-dessus ; **titre** `clamp(2.75rem, 12.5vw, 3.5rem)` sous 640 px (44 → 54 px de 320 à 430 px, raccord à 640 px) ; **actions du hero** à parts égales sur toute la largeur, 44 px de haut, `px-4` (une seule action : pleine largeur) ; `actionClassName` sur `TryDemo` ; **zones de tap** de ~44 px par `::after` invisible au toucher (boutons de l'en-tête, lien du footer), aspect inchangé ; **footer** sur une ligne à toutes les tailles (retour à la ligne seulement si besoin) ; **features** : case du visuel à la hauteur de son contenu sous 640 px (une colonne) ; **fond** en portrait (téléphone, tablette) : pas d'activité derrière l'en-tête (fondu de 24 px sous son bas), foyer au milieu de la bande libre entre l'en-tête et le texte (amende les 62 %, 22 % de P-40) ; « écran large » décidé sur la largeur de `<main>`, zones sûres comprises, et non du canvas (amende P-40 : le paysage d'un iPhone n'avait plus d'activité) ; au toucher, appui long sans sélection ni aperçu sur les liens en bouton (`a[data-slot=button]`, app comprise) | Le porteur a fixé le résultat et la limite (D-74), pas ces moyens ni ces valeurs | Boutons empilés en pleine largeur (pousse le titre vers le haut, moins de grille) ; en-tête plus haut ou boutons de 44 px visibles (en-tête lourd) ; en-tête collant ; features en carrousel horizontal (cache le contenu d'une page à lire) ; titre plus petit en paysage ; test « large » par `matchMedia` (aurait changé le bureau entre 768 et ~783 px avec barre de défilement) | Une page qui remplit le téléphone (titre, actions au pouce) sans toucher au bureau ; capacités (`pointer: coarse`) plutôt que largeur pour le tactile | Implémenté le 2026-11-18 ([session](../history/2026-11-18-landing-mobile.md)) ; §7.11 de l'architecture ; vrai téléphone non vérifié |

---

## Partie C — Récapitulatif des options rejetées

| ID | Option rejetée | Décision | Raison principale |
|---|---|---|---|
| R-01a | Version obligatoire + version « Unreleased » par défaut | D-01 | Réassignation à chaque sortie |
| R-01b | Deux entités issue / task | D-01 | Code et jointures en plus |
| R-02a | Projets + membres sans workspace (*recommandation de Claude*) | D-02 | Choix du porteur |
| R-03a | Compte démo partagé | D-03 | Les visiteurs se gênent |
| R-03b | Pas de démo | D-03 | Frein pour un recruteur |
| R-04a | GitHub OAuth seul | D-04 | Impose un compte GitHub |
| R-04b | Emails transactionnels (Resend) en v1 | D-04 | Dépendance en plus |
| R-04c | Workers Paid (5 $/mois) | D-04 | Coût |
| R-05a | Enum de statuts fixe | D-05 | Moins flexible |
| R-06a | Sub-tasks = vraies tasks enfants | D-06 | Ambiguïté kanban / Gantt / changelog |
| R-07a | Barre Gantt de `created_at` à `due_date` | D-07 | Ne reflète pas le planning |
| R-08a | Plusieurs assignés | D-08 | — |
| R-08b | Crédit à la personne qui déplace | D-08 | — |
| R-09a | Tout le workspace voit tout | D-09 | Contredit le brief |
| R-09b | Accès strictement par projet | D-09 | — |
| R-10a | Ajout direct par email | D-10 | Énumération des comptes |
| R-11a | Garder scrypt | D-11 | Erreurs 1102 probables |
| R-12a | Grid user privée | D-12 | — |
| R-12b | Grid publique complète | D-12 | Fuite de métadonnées |
| R-13a | Types de changelog configurables par projet | D-13 | Configuration à coder |
| R-14a | Versions toujours modifiables | D-14 | Changelog instable |
| R-15a | Changelog toujours privé | D-15 | — |
| R-16a | Nombre brut d'événements | D-16 | Gonflé par les petites éditions |
| R-16b | Seulement créées + terminées | D-16 | — |
| R-17a | Rôle viewer | D-17 | — |
| R-17b | Members limités à leurs tasks | D-17 | — |
| R-18a | Durable Objects dès la v1 | D-18 | Beaucoup plus de code |
| R-19a | Rich text (Tiptap) | D-19 | Bundle, validation JSON |
| R-20a | UUID seul dans les URLs | D-20 | Illisible |
| R-21a | Bloquer la release | D-21 | — |
| R-21b | Laisser les tasks dans la version verrouillée | D-21 | Ambigu |
| R-22a | Hard delete | D-22 | Les grids perdent l'historique |
| R-23a | UTC partout | D-23 | Cases décalées |
| R-24a | Seed minimal | D-24 | Grids vides |
| R-25a | RLS Postgres | D-25 | Complexité, `neon-http` |
| R-26a | UI en français seul | D-26 | — |
| R-26b | Traduction dès la v1 | D-26 | Travail et bundle en plus |
| R-27a | Dépendances entre tasks (v1) | D-27 | Complexe |
| R-27b | Pièces jointes R2 (v1) | D-27 | Quotas et modération |
| R-27c | Notifications in-app (v1) | D-27 | — |
| R-28a | Progression du projet entier | D-28 | Peu parlant |
| R-28b | Burn-up chart (v1) | D-28 | — |
| R-29a | Workspace personnel automatique | D-29 | Workspaces fantômes |
| R-30a | Rate limit seul | D-30 | Insuffisant face aux bots |
| R-31a | `db:push` partout | D-31 | Pas d'historique, risque de perte |
| R-32a | ESLint + Prettier | D-32 | Plus lent et verbeux |
| R-32b | Pipeline minimal | D-32 | — |
| R-33a | Installer toutes les libs du plan dès la phase 0 | D-33 | Dépendances mortes, poids du bundle (H-16) |
| R-33b | `drizzleAdapter`, cron et Playwright dès la phase 0 | D-33 | Adapter sans tables, cron sans tâche |
| R-33c | Installer `intent` | D-33 | Non retenu pour l'instant (O-24 ouvert) |
| R-33d | Retirer la procédure `intent` d'AGENTS.md | D-33 | Non retenu pour l'instant (O-24 ouvert) |
| R-34a | Repo public | D-34 | Choix du porteur |
| R-35a | Cloudflare Workers Builds (intégration Git du dashboard) | D-35 | N'attend pas la CI, pas de migrations avant le déploiement |
| R-36a | Lien de reset généré par un admin | D-36 | Un admin pourrait prendre le contrôle d'un compte |
| R-36b | Script de reset réservé au propriétaire | D-36 | Non retenu |
| R-37a | Tous les membres créent des projets | D-37 | Non retenu |
| R-37b | Owner seul crée des projets | D-37 | Non retenu |
| R-38a | PBKDF2 au plafond (100 000) avec risque d'erreurs CPU | D-38 | Erreurs 1102 probables |
| R-38b | Workers Paid | D-38 | Coût (confirme R-04c) |
| R-39a | P-13, P-18, P-21 avec la phase 1 | D-39 | Non cochées par le porteur |
| R-40a | P-21 telle quelle (découpage par couche) | D-40 | Une fonctionnalité serait dispersée dans cinq dossiers |
| R-41a | Membres de projet externes au workspace | D-41 | Invitations au niveau projet à construire |
| R-42a | Tasks laissées assignées à un ex-membre | D-42 | Non retenu |
| R-42b | Retrait refusé tant que les tasks ne sont pas réassignées | D-42 | Non retenu |
| R-43a | Suppression d'une colonne refusée tant qu'elle n'est pas vide | D-43 | Non retenu |
| R-44a | Toute version supprimable, released comprise (P-30) | D-44 | Le changelog publié doit rester protégé |
| R-44b | Suppression d'une version seulement si elle est vide | D-44 | Non retenu |
| R-45a | Verrou limité à l'ajout et à la réouverture | D-45 | Changelog publié modifiable |
| R-46a | Pre-releases semver | D-46 | Non retenu pour la v1 |
| R-47a | Détail de task en route seule | D-47 | Non retenu |
| R-47b | Détail de task en Sheet seule (P-06) | D-47 | Non retenu |
| R-49a | P-07, P-08 complète, P-09, P-26, P-28 avec la phase 2 | D-49 | Non cochées par le porteur |
| R-50a | Pas de version du projet | D-50 | Choix du porteur (dernière released) |
| R-50b | Version du projet saisie à la main | D-50 | Saisie en plus, peut diverger des versions |
| R-50c | Suppression par tout admin du projet | D-50 | Droit de niveau workspace, comme la création |
| R-50d | Pas de suppression de projet en v1 | D-50 | Non retenu |
| R-50e | Clé de projet modifiable | D-50 | Casserait les URLs et les références `TSK-42` |
| R-51a | P-28 complète et P-03 avec la phase 3 | D-51 | Non cochées par le porteur |
| R-52a | Commentaires éditables par leur auteur | D-52 | Non retenu pour la v1 (O-16) |
| R-52b | Mentions `@` surlignées sans notification | D-52 | Non retenu pour la v1 (O-27) |
| R-52c | Aucun plafond de volume | D-52 | Choix du porteur (plafonds par task) |
| R-52d | Plafonds complets (tasks par projet, projets par workspace) | D-52 | Non retenu |
| R-53a | P-08 complète et P-11 avec la phase 4 | D-53 | Non cochées par le porteur |
| R-54a | `@hello-pangea/dnd` pour le kanban | D-54 | Plus lourde et plus rigide que dnd-kit |
| R-54b | `pragmatic-drag-and-drop` (Atlassian) | D-54 | Accessibilité clavier à faire soi-même |
| R-54c | Kanban d'un registre shadcn (Kibo UI, Dice UI) | D-54 | État local, alors que le serveur calcule la position |
| R-54d | Limites WIP et colonnes repliables en v1 | D-54 | Hors v1 |
| R-56a | URL publique `/c/$workspace/$project` | D-56 | Moins lisible ; « changelog » dans l'URL aide le SEO |
| R-56b | Clé de cache versionnée dans le Cache API | D-56 | Plus de code, inerte sans domaine personnalisé |
| R-56c | Pas de cache du changelog public en v1 | D-56 | Non retenu |
| R-56d | Pas de notes de release en v1 | D-56 | Non retenu (O-10) |
| R-56e | Changelog public identique au privé (avec « Upcoming ») | D-56 | Exposerait la feuille de route ; contenu moins stable |
| R-58a | Ajouter les événements subtask_changed, deleted, restored, comptés dans la grid projet | D-58 | Non retenu (O-12) ; plus de code pour peu de signal |
| R-58b | Compter aussi les événements système (désassignation automatique) | D-58 | Une perte d'accès n'est pas une activité du projet |
| R-58c | Grid user : premier passage en done seulement | D-58 | Non retenu (O-13) |
| R-58d | Grid user : dernier passage en done seulement | D-58 | Une case passée pourrait diminuer |
| R-58e | Sélecteur d'année façon GitHub | D-58 | Non retenu (O-14) ; une requête de plus |
| R-58f | Profil visible par tout utilisateur connecté | D-58 | Révèle l'existence et le nom des comptes |
| R-58g | Seulement son propre profil en v1 | D-58 | Non retenu (O-15) |
| R-60a | Librairie de Gantt (frappe-gantt, SVAR, dhtmlx…) | D-60 | Intégration (SSR, thème, filtres, optimiste) plus coûteuse que des besoins simples |
| R-60b | `date-fns` pour les calculs de dates | D-60 | Dates en chaînes `YYYY-MM-DD` ; helpers maison déjà testés |
| R-60c | Task sans échéance : losange sur le début | D-60 | Le losange désigne une échéance |
| R-60d | Task sans échéance : section « Unscheduled » | D-60 | Elle a un début : sa place est sur la frise |
| R-60e | Deux zooms (semaine, mois) | D-60 | Non retenu |
| R-62a | Garder la cascade de `task_event.task_id` | D-62 | La purge à 30 j changerait les grids (contraire à D-22) |
| R-62b | Ne pas purger les tasks soft-deleted | D-62 | Contraire à la purge à 30 j de D-22 |
| R-62c | Convertir la sandbox en compte réel | D-62 | Code en plus ; la sandbox sortirait du plafond et de la purge |
| R-62d | Générateur de la démo en PL/pgSQL | D-62 | Contenu pauvre, difficile à maintenir |
| R-62e | Génération de la démo dans le Worker | D-62 | Budget CPU (H-01) |
| R-62f | Purger aussi les sessions expirées et `rate_limit` | D-62 | Hors des décisions ; non retenu |
| R-64a | Accessibilité : bases seulement (lien d'évitement, focus, labels, landmarks) | D-64 | WCAG AA partout choisi |
| R-64b | Accessibilité : pas de niveau formel | D-64 | WCAG AA partout choisi |
| R-64c | ⌘K : tasks du projet courant seulement | D-64 | Aucune task trouvable hors d'une page projet |
| R-64d | ⌘K sans recherche serveur | D-64 | Ne couvre pas la recherche de tasks de D-27 |
| R-64e | Raccourcis : P-20 + aide + onglets (`g o`, `g v`, `g h`, `g p`) | D-64 | P-20 + « ? » suffit |
| R-64f | Raccourcis : P-20 sans aide | D-64 | Raccourcis non découvrables |
| R-64g | « / » focalise un filtre texte des vues des tasks (`?q=`) | D-64 | « / » ouvre ⌘K |
| R-67a | Sidebar repliée entièrement masquée (offcanvas) | D-67 | Le porteur veut un rail d'icônes de 48 px |
| R-67b | « Settings » du menu du compte → paramètres du workspace | D-67 | Doublon du lien principal ; pas un réglage personnel |
| R-67c | Nouvelle page `/settings` (compte) | D-67 | Route en plus, hors de la demande |
| R-67d | Changer de workspace depuis un projet : même sous-page si une clé identique existe | D-67 | Appel au choix, et ce serait un autre projet |
| R-67e | Navigation par `listProjects` + `listVersions` par projet déplié | D-67 | N appels avec comptage, versions chargées au dépliage (saut possible) |
| R-68a | My tasks de tous les workspaces à la fois | D-68 | Mélange d'équipes ; chargement et droits plus complexes |
| R-68b | My tasks limitées à un projet | D-68 | Déjà possible avec le filtre « assigné » de la liste |
| R-68c | Inclure les tasks créées par moi sans assigné | D-68 | Relèvent du triage du projet |
| R-68d | Sélection manuelle « My day » | D-68 | Nouvelle table ; peut venir en complément plus tard |
| R-68e | Liste triée par échéance, sans groupes | D-68 | Groupes par échéance choisis |
| R-68f | « This week » en semaine calendaire | D-68 | Presque vide le dimanche ; 7 jours glissants choisis |
| R-68g | Page en lecture seule | D-68 | Rien ne peut avancer depuis la page |
| R-68h | Task passée en done retirée tout de suite | D-68 | La liste sauterait sous le curseur |
| R-68i | « Undo » après un passage en done | D-68 | Écrirait `completed` puis une réouverture (bruit dans les grids) |
| R-68j | Résumé « n overdue, n due today » sur l'accueil du workspace | D-68 | Autre page ; le badge de la sidebar couvre le besoin |
| R-69a | Top classé par activité brute | D-69 | Favorise qui déplace des cartes plutôt que qui termine |
| R-69b | Top depuis la création du projet | D-69 | Classement figé |
| R-69c | Sélecteur 30 jours / tout | D-69 | Bruit sur une carte |
| R-69d | Classer aussi les ex-membres crédités | D-69 | Profil peut-être invisible (BR-164), hors de l'équipe |
| R-69e | Lien « See all » vers un classement complet | D-69 | Pousse à la compétition |
| R-69f | Stats par type ou délai moyen par personne | D-69 | Définition du délai à trancher dans un tour dédié |
| R-71a | Radial bar chart des types | D-71 | Un anneau extérieur paraît plus grand qu'un anneau intérieur à valeur égale |
| R-71b | Barres horizontales des types | D-71 | Le porteur voulait un chart radial ou radar |
| R-71c | Type figé dans l'événement `completed` | D-71 | Migration et rattrapage pour un écart limité aux tasks purgées |
