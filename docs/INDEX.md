# Documentation Taskr — Index

> **Source de vérité du projet.** En cas de divergence entre ce dossier et une conversation, un plan local
> ou un souvenir de session, c'est `docs/` qui fait foi. Une divergence doit être signalée, pas tranchée en silence.
>
> Dernière mise à jour : 2026-11-18. État : **conception v1 cadrée ; phases 0 (scaffold, D-33), 1 (auth, workspaces, invitations, D-39), 2 (schéma du domaine, droits, middleware projet, D-49), 3 (projets, membres, colonnes, tags, versions, D-50, D-51), 4 (tasks, sub-tasks, commentaires, historique, vue liste, D-52, D-53) 5 (kanban, D-54, D-55), 6 (release, changelog privé et public, D-56, D-57), 7 (grids, vue d'ensemble, profil, D-58, D-59), 8 (Gantt, D-60, D-61), 9 (sandbox démo, cron, D-62, D-63) et 10 en partie (⌘K, raccourcis, accessibilité WCAG AA, D-64, D-65 ; e2e Playwright et previews reportés) implémentées** ; restyle monochrome, clair seulement (D-66) ; navigation en sidebar avec rail d'icônes (D-67) ; page « My tasks » et top contributors de la vue d'ensemble (D-68, D-69) ; profil avec la sidebar complète, une mise en page centrée, la série et le radar des types (D-70, D-71) ; mobile en app native : zones sûres, barre d'onglets, menu pleine largeur, bottom sheets (D-72) ; landing : fond du hero en grille de contributions (shader), section features, crédit du footer (D-73) ; landing belle sur téléphone, bureau inchangé (D-74) ; code réorganisé par domaine (D-40) ; **déploiement prod auto sur `main`** (D-35). Les phases suivantes attendent le feu vert du porteur.

## Lecture recommandée pour une nouvelle session

1. [product/vision.md](product/vision.md) : ce qu'est Taskr, le périmètre v1/v2 et le glossaire.
2. [specs/functional-spec.md](specs/functional-spec.md) : règles métier (BR-xx) et matrice des droits.
3. [architecture/technical-architecture.md](architecture/technical-architecture.md) : stack, contraintes et architecture back et front.
4. [decisions/decision-log.md](decisions/decision-log.md) : le *pourquoi* de chaque choix.
5. [open-questions.md](open-questions.md) : ce qui reste à trancher ou à vérifier **avant** de coder la partie concernée.

## Statuts utilisés partout

| Statut | Signification | Qui peut le poser |
|---|---|---|
| **VALIDATED** | Décision explicitement validée par le porteur du projet (réponse à une question ou demande explicite). | Le porteur uniquement |
| **PROPOSED** | Proposition de Claude, ou détail technique qui n'a pas fait l'objet d'une validation individuelle. | Claude |
| **HYPOTHESIS** | Fait supposé (souvent un chiffre ou une limite de service, cité de mémoire) à vérifier. | Claude ou le porteur |
| **REJECTED** | Option écartée explicitement (option non choisie dans une question). La raison est conservée. | Le porteur |
| **OPEN** | Question non résolue ou non abordée. | Claude ou le porteur |

⚠️ **Règle clé** : le 2026-11-14, le porteur a répondu « yes » au plan d'architecture global
(voir [history/2026-11-14-grilling-session.md](history/2026-11-14-grilling-session.md)). Cette **approbation globale
de la direction** ne promeut **pas** les propositions P-xx au statut VALIDATED. Seules les réponses explicites
aux questions (D-01 à D-32) sont VALIDATED, ainsi que les décisions ultérieures explicites (D-33 et suivantes).

## Identifiants

| Préfixe | Objet | Où |
|---|---|---|
| `D-xx` | Décision validée | decision-log.md |
| `P-xx` | Proposition technique / fonctionnelle | decision-log.md |
| `R-xx` | Option rejetée (récapitulatif) | decision-log.md |
| `BR-xxx` | Règle métier | functional-spec.md |
| `J-xx` | Parcours utilisateur | product/features-and-user-journeys.md |
| `H-xx` | Hypothèse à vérifier | open-questions.md |
| `O-xx` | Question ouverte | open-questions.md |
| `C-xx` | Contradiction / conflit | open-questions.md |

## Documents

| Fichier | Contenu | À consulter quand… |
|---|---|---|
| [product/vision.md](product/vision.md) | Vision, nature showcase, objectifs qualité, périmètre v1 / plus tard, glossaire | On démarre, ou on hésite sur le périmètre |
| [product/strategy.md](product/strategy.md) | Stratégie, absence de business model, contrainte de coût, services gratuits utilisés, risques de coût | On ajoute un service, un domaine, un plan payant |
| [product/features-and-user-journeys.md](product/features-and-user-journeys.md) | Liste des fonctionnalités avec statut et version cible, parcours utilisateurs J-01 à J-10 | On conçoit un écran ou un flux |
| [specs/functional-spec.md](specs/functional-spec.md) | Règles métier (workspaces, projets, versions, tasks, statuts, changelog, grids, stats, démo), matrice des droits | On implémente une règle ou un contrôle d'accès |
| [architecture/technical-architecture.md](architecture/technical-architecture.md) | Contraintes de stack, état actuel du repo, runtime Cloudflare, back-end, auth, front-end, sécurité, environnements, CI, phases, vérification | On code ou on configure l'infrastructure ; **§8 : organisation du code (où mettre un fichier)** |
| [architecture/data-model.md](architecture/data-model.md) | Tables, colonnes, contraintes, index, requêtes clés (grids, changelog, stats) | On écrit le schéma Drizzle ou une requête |
| [decisions/decision-log.md](decisions/decision-log.md) | Journal complet : D-01 à D-74 (validées), P-01 à P-41 (proposées), R-xx (rejetées), avec contexte, problème, alternatives, raisons et conséquences | On veut savoir *pourquoi*, ou on envisage de changer une décision |
| [open-questions.md](open-questions.md) | Questions ouvertes O-xx, hypothèses H-xx, contradictions C-xx, liste « à valider » | Avant chaque phase d'implémentation |
| [history/2026-11-14-grilling-session.md](history/2026-11-14-grilling-session.md) | Brief initial **verbatim**, chronologie de la session de grilling, questions et réponses | On a besoin du contexte d'origine exact |
| [history/2026-11-14-phase-0.md](history/2026-11-14-phase-0.md) | Implémentation de la phase 0 : demande, questions / réponses (D-33, D-34), constats (pnpm 12, Biome et Markdown) | On reprend après la phase 0 |
| [history/2026-11-14-phase-1.md](history/2026-11-14-phase-1.md) | Implémentation de la phase 1 : questions / réponses (D-36 à D-39), vérifications, constats (C-16, CLI), étapes avant le prochain déploiement | On reprend après la phase 1, ou avant de pousser sur `main` |
| [history/2026-11-14-architecture-dossiers.md](history/2026-11-14-architecture-dossiers.md) | Organisation du code par domaine (D-40) : question, réponses, mise en œuvre, constat sur les middlewares isomorphes, garde-fous testés | On ajoute un domaine ou un fichier, ou on touche à `vite.config.ts` / `biome.json` |
| [history/2026-11-15-phase-3.md](history/2026-11-15-phase-3.md) | Implémentation de la phase 3 : questions / réponses (D-50), périmètre et choix minimaux (D-51), nouvelle proposition P-32 (colonnes), vérifications (dont un parcours HTTP sur le serveur de dev), constats (sous-requêtes corrélées de Drizzle, CLI shadcn, captcha en local) | On reprend après la phase 3, ou avant la phase 4 |
| [history/2026-11-15-phase-4.md](history/2026-11-15-phase-4.md) | Implémentation de la phase 4 : questions / réponses (D-52), périmètre et choix minimaux (D-53), choix à valider, vérifications (tests d'intégration, parcours HTTP SSR et server functions), constats (TanStack Table v9, CSRF des server functions, CTE Drizzle) | On reprend après la phase 4, ou avant la phase 5 |
| [history/2026-11-15-phase-5.md](history/2026-11-15-phase-5.md) | Implémentation de la phase 5 (kanban) : proposition et validation (D-54), périmètre (D-55), choix à valider, vérifications (tests d'intégration, parcours HTTP SSR et `moveTask`), constats (mise à jour optimiste sans clignotement, callbacks de `mutate`, dnd-kit et SSR) | On reprend après la phase 5, ou avant la phase 6 |
| [history/2026-11-15-phase-6.md](history/2026-11-15-phase-6.md) | Implémentation de la phase 6 (release + changelog) : questions / réponses (D-56 : URL publique, cache, notes, public = released), périmètre (D-57), choix à valider, vérifications (tests d'intégration dont releases concurrentes, parcours HTTP avec `Cache-Control`), constats (cache partagé, taille du changelog, CLI shadcn) | On reprend après la phase 6, ou avant la phase 7 |
| [history/2026-11-15-phase-7.md](history/2026-11-15-phase-7.md) | Implémentation de la phase 7 (grids, vue d'ensemble, profil) : questions / réponses (D-58 : événements comptés, recomptage, fenêtre, visibilité du profil), périmètre (D-59), choix à valider, vérifications (tests d'intégration, parcours HTTP dont le fuseau), constats (générateur de routes qui écrase un fichier vidé, `GROUP BY` et paramètres, `additionalFields` de Better Auth) | On reprend après la phase 7, ou avant la phase 8 |
| [history/2026-11-15-phase-8.md](history/2026-11-15-phase-8.md) | Implémentation de la phase 8 (Gantt) : stratégie proposée, questions / réponses (D-60 : Gantt maison, task sans échéance, zooms, `target_date`, start ≤ due), périmètre (D-61), choix à valider, vérifications (tests d'intégration, parcours HTTP SSR), constats | On reprend après la phase 8, ou avant la phase 9 |
| [history/2026-11-15-phase-9.md](history/2026-11-15-phase-9.md) | Implémentation de la phase 9 (sandbox démo) : questions / réponses (D-62 : FK de `task_event.task_id` supprimée, pas de conversion, modèle + clonage SQL, cron horaire), périmètre (D-63), choix à valider, vérifications (tests d'intégration, mesures de taille, parcours HTTP démo → sorties → cron), constats (clés Turnstile de `.env.local`, plugin `captcha`, entrée du Worker) | On reprend après la phase 9, ou avant la phase 10 |
| [history/2026-11-16-fix-demo-uuid.md](history/2026-11-16-fix-demo-uuid.md) | Correctif de la démo : ids clonés (`md5::uuid`) rejetés par `z.uuid()`, d'où les tasks non modifiables ; migration `0008_demo_uuid_v4`, test de régression | On touche au clonage de la démo, ou aux validateurs d'ids |
| [history/2026-11-16-phase-10.md](history/2026-11-16-phase-10.md) | Phase 10 en partie (⌘K, raccourcis, accessibilité) : demande (sans e2e ni previews, D-65), questions / réponses (D-64 : WCAG AA partout, ⌘K sur le workspace, P-20 + « ? », « / » ouvre ⌘K), choix à valider, vérifications (axe dans Edge : 0 violation, 23 tests clavier, reflow à 320 px), constats (cmdk et Ctrl+K, matches et location, `overflow-x: hidden`) | On reprend après la phase 10, ou avant les e2e et previews |
| [history/2026-11-16-restyle.md](history/2026-11-16-restyle.md) | Restyle monochrome du dashboard (aucune logique touchée) : demande verbatim, état des lieux (thème du template encore actif, radius, ombres, tailles), questions / réponses (D-66 : types par glyphe + couleur en renfort, rouge destructive, Schibsted Grotesk), choix de détail P-33, 9 commits, vérifications (revue visuelle et axe à refaire avant push) | On touche au style, aux tokens ou aux composants shadcn |
| [history/2026-11-17-sidebar.md](history/2026-11-17-sidebar.md) | Navigation en sidebar (aucune logique métier touchée) : demande verbatim, état des lieux de l'en-tête et des données, questions / réponses (D-67 : shadcn Sidebar, rail de 48 px avec les clés des projets, « Settings » → fuseau horaire du profil, accueil du workspace au changement depuis un projet, `listProjectNav`), choix de détail P-34, 4 commits, vérifications (navigateur sur le build de prod : parcours, rail, CLS 0 au rechargement, reflow 320 px, axe 0 violation), constats (CLI shadcn qui s'arrête sur l'écrasement, clés Turnstile de test sans fichier) | On touche à la navigation, au layout de l'app, à la sidebar ou à l'en-tête de page |
| [history/2026-11-17-loading.md](history/2026-11-17-loading.md) | Chargements lents (aucune logique métier touchée) : demande verbatim, état des lieux (aucun pending, « Loading… » qui clignotent), règle 500 / 400 ms (P-35), barre de progression, skeletons de page, cas des tasks (skeleton depuis le layout du projet, constats sur le router), vérifications (latence simulée dans Edge sur le build de prod) | On touche aux états de chargement, aux `pendingComponent` ou à une nouvelle page avec loader |
| [history/2026-11-17-my-tasks-top-contributors.md](history/2026-11-17-my-tasks-top-contributors.md) | My tasks et top contributors : demande verbatim, grilling en deux tours (Q1 à Q20, recommandations acceptées : D-68, D-69), ce qui est fait, choix à valider (P-36 : fenêtre du top en jours du viewer, badge quelle que soit la colonne), vérifications (navigateur non fait, seed du modèle refusé), constats (Intent absent, modèle de démo variable selon l'ancre) | On touche à My tasks, au badge de la sidebar, au top contributors ou au contenu du visiteur de la démo |
| [history/2026-11-18-profile-layout.md](history/2026-11-18-profile-layout.md) | Profil : sidebar complète (D-70 : cookie `last_workspace`, P-37), avatar et nom centrés, grid sans carte, sélecteur discret ; second tour en grilling (D-71, P-38 : select sous la grid, cards total et série, radar des types) ; vérifications (navigateur non fait) | On touche au profil, à la sidebar hors workspace ou au cookie du dernier workspace |
| [history/2026-11-18-mobile.md](history/2026-11-18-mobile.md) | Mobile en app native (aucune logique métier touchée) : demande verbatim (D-72), choix de Claude à valider (P-39 : barre d'onglets, menu pleine largeur non modal, en-tête collant, zones sûres, manifest, bottom sheets, board en snap, onglets du projet défilants), vérifications (téléphone émulé avec zones sûres sur le build de prod, ordinateur et paysage inchangés, axe 0 violation ; **vrai téléphone non fait**), constats (tooltips masqués qui prenaient Échap, focus d'un Dialog non modal, onglets coupés sur téléphone) | On touche au mobile, aux zones sûres, à la barre d'onglets, au menu mobile, aux dialogs ou aux Sheets |
| [history/2026-11-18-landing.md](history/2026-11-18-landing.md) | Landing (aucune logique métier touchée) : demande verbatim (D-73), choix de Claude à valider (P-40 : fond en grille de contributions par shader WebGL avec zone protégée autour du texte, hero à gauche, six features ouvertes par un morceau de l'interface, footer « Built by @valentin_afso »), vérifications (Chrome sans interface sur le serveur de dev, 7 tailles d'écran, mouvement réduit ; **vrai GPU, vrai téléphone, axe et Lighthouse non faits**), constats (captures et boucle d'animation, espace avant la ponctuation en mode sans interface, hash entier pour l'hydratation) | On touche à la landing, au bouton « Try the demo » ou au fond du hero |
| [history/2026-11-18-landing-mobile.md](history/2026-11-18-landing-mobile.md) | Landing sur téléphone, bureau inchangé (aucune logique métier touchée) : demande verbatim (D-74), constats (boutons de 40 px, tap de 32 px, titre figé, case des features, footer empilé ; **bug** : pas d'activité de la grille en paysage iPhone), choix à valider (P-41 : titre fluide, actions à parts égales en 44 px, zones de tap par `::after`, footer sur une ligne, fond en portrait sans activité sous l'en-tête, « large » sur la largeur de `<main>`), vérifications (Edge sans interface, 6 tailles tactiles avec zones sûres ; mise en page du bureau, de la tablette et du paysage identique au pixel près, seul le foyer de la grille bouge en tablette portrait ; **vrai téléphone non fait**) | On touche à la landing sur téléphone, à `TryDemo` ou au shader du hero |
| [history/2026-11-15-phase-2.md](history/2026-11-15-phase-2.md) | Implémentation de la phase 2 : questions / réponses (D-41 à D-48), choix minimaux pour les propositions non validées (D-49), vérifications, constats (hooks Better Auth, collation), étapes avant le prochain push | On reprend après la phase 2, ou avant de pousser sur `main` |
| [history/2026-11-14-deploiement.md](history/2026-11-14-deploiement.md) | Mise en place du déploiement prod : Cloudflare, Neon (sans Neon Auth), secrets, job `deploy` de la CI (D-35), constats (C-14, C-15) | On touche au déploiement, aux secrets ou aux environnements |

## Règles de mise à jour de `docs/`

1. **Ne jamais écraser une décision.** Pour changer une décision, ajouter une nouvelle entrée dans le
   decision-log avec `Remplace : D-xx`, et compléter l'ancienne avec `Remplacée par : D-yy`, sans supprimer son contenu.
2. **Promotion d'une proposition** (P → VALIDATED) : uniquement sur validation explicite du porteur.
   Noter la date et la source, puis créer une entrée D-xx qui référence la P-xx.
3. **Le silence ne vaut pas validation.**
4. Toute nouvelle session de réflexion ajoute un fichier `history/AAAA-MM-JJ-<sujet>.md`.
5. Une question résolue dans `open-questions.md` n'est pas supprimée : elle est marquée résolue, avec le lien vers la décision.
6. Les détails vont dans `docs/`. `AGENTS.md` ne contient qu'un pointeur vers cet index.
7. Tenir ce fichier INDEX à jour à chaque création, renommage ou suppression de document.

## Fichiers hors `docs/` liés à la documentation

- `AGENTS.md` (racine) : instructions chargées automatiquement par l'agent. Il contient le bloc `intent-skills`
  (généré) et un pointeur vers cet index. **Il n'existe pas de `CLAUDE.md`** dans le repo au 2026-11-14.
- Plan de session d'origine (local, **non versionné**, informatif seulement) :
  `C:\Users\Valentin\.claude\plans\je-souhaite-d-velopper-un-clever-hamster.md`. Son contenu est entièrement repris
  et requalifié (D / P / H / O) dans `docs/`.
