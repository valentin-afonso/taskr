# Questions ouvertes, hypothèses et contradictions

> Statuts : voir [INDEX.md](INDEX.md#statuts-utilisés-partout). **Ne pas supprimer** une entrée résolue :
> la marquer `RÉSOLUE → D-xx (date)`.
> Dernière revue : 2026-11-16 (après la phase 10, en partie : ⌘K, raccourcis, accessibilité).

## 1. Contradictions et conflits (C-xx)

| ID | Conflit | Entre | État | Proposition de résolution |
|---|---|---|---|---|
| C-01 | Le brief dit « les tasks sont systématiquement attribuées à une version » ; D-01 rend la version optionnelle. | Brief ↔ D-01 | **Résolu par D-01** (validée explicitement, plus récente) | — |
| C-02 | Le brief prévoit « date de création et date de fin (optionnelle) » ; D-07 ajoute `start_date` et `completed_at`. | Brief ↔ D-07 | **Résolu par D-07** (extension validée) | — |
| C-03 | Le brief définit l'activité d'un projet comme « tâche réalisée ou modifiée » ; D-16 compte aussi les tasks créées, déplacées et commentées. | Brief ↔ D-16 | **Résolu par D-16** (option validée qui listait explicitement ces cas) | Liste exacte des événements : O-12 |
| C-04 | La stack demande **pnpm**, mais le repo est sur **npm** (`package-lock.json`, README). | Brief ↔ repo | **RÉSOLU → D-33 (2026-11-14)** : migration vers pnpm faite en phase 0 | — |
| C-05 | D-15 dit « Cache-Control et **invalidation à chaque release** » ; le plan propose un **TTL de 60 s sans purge** (P-16), parce que le Cache API est local à chaque datacenter. | D-15 ↔ P-16 | **RÉSOLU → D-56 (2026-11-15)** : TTL court sans purge (P-16), sans domaine pour l'instant | — |
| C-06 | D-15 donne en exemple l'URL publique `/c/$workspace/$project` ; le plan utilise `/changelog/$ws/$KEY`. | D-15 ↔ P-06 | **RÉSOLU → D-56 (2026-11-15)** : `/changelog/$ws/$KEY` | — |
| C-07 | D-20 donne en exemple l'URL de task `/w/acme/p/TSK/tasks/42` ; le plan ouvre le détail via `?task=42` en Sheet. | D-20 ↔ P-06 | **RÉSOLU → D-47 (2026-11-15)** : les deux (route canonique + Sheet) | — |
| C-08 | D-22 promet que « les grids ne changent pas après une suppression », mais une purge à 30 j avec FK en cascade effacerait les événements. | D-22 ↔ purge | **RÉSOLU → D-62 (2026-11-15)** : FK supprimée (P-09 promue), la purge garde les événements. Fait en phase 9 (migration `0006_demo`). | — |
| C-09 | Quota Neon : le porteur dit **1 Go** ; Claude se souvient de **0,5 Go par projet** sur le free tier actuel. | Porteur ↔ Claude | **À vérifier** (H-04) | Consulter le dashboard Neon |
| C-10 | Plafond de **200 sandboxes** (D-30) × ~2 Mo (H-06) ≈ **400 Mo**, à comparer à un quota possiblement de 0,5 Go. | D-24 / D-30 ↔ H-04 | **Mesuré (2026-11-15, phase 9)** : ≈ 1,2 Mo par sandbox avec les index, soit ≈ 240 Mo pour 200. Reste à comparer au quota réel (H-04). | Si le quota est de 0,5 Go : plafond conservé ; sinon réduire le plafond (constante `MAX_SANDBOXES`) |
| C-11 | Objectif « sécurisé » contre PBKDF2 avec un nombre d'itérations **réduit** pour tenir dans 10 ms CPU (sous la recommandation OWASP). | Objectifs ↔ D-11 | **RÉSOLU → D-38 (2026-11-14)** : compromis accepté, 10 000 itérations, documenté dans le README | — |
| C-12 | Le plan liste « Hors v1 : … GitHub ». Seul **GitHub OAuth** a été reporté en v2 par le porteur ; l'**intégration GitHub** (commits / PR) n'a jamais été discutée. | Plan ↔ D-04 | Clarification nécessaire | O-25 |
| C-13 | `AGENTS.md` exige `npm exec --no -- intent list` avant toute tâche substantielle, mais **`intent` n'est pas installé** (« could not determine executable to run »). La commande est aussi en npm alors que le projet doit passer à pnpm. | AGENTS.md ↔ repo | **Dépendance manquante**. Phase 0 faite sans `intent` (D-33). Constat : pnpm 12 signale aussi des « agent skills awaiting approval » (`@tanstack/devtools-vite`, `@tanstack/react-router`, `@tanstack/react-start`, `dotenv`) via `pnpm approve`, non approuvées. | O-24 |
| C-14 | D-31 nomme la branche Neon de prod `main` ; dans le projet Neon créé le 2026-11-14 (`square-water-21401929`), elle s'appelle **`production`** (nom par défaut de Neon). Même rôle, autre nom. | D-31 ↔ Neon | **Constat**, mineur | Nouvelle entrée D-xx qui acte le nom `production` (D-31 n'est pas modifiée) |
| C-16 | D-10 décrit un « lien copiable » ; avec le plugin `organization` de Better Auth (1.7.22), une invitation est **liée à un email** : l'admin saisit l'email de l'invité, et seul un compte avec cet email peut voir ou accepter l'invitation (403 sinon). | D-10 ↔ Better Auth | **Constat** (phase 1). Implémenté tel quel ; l'UI l'explique. | Accepter (contrôle supplémentaire) ou, si un lien utilisable par n'importe qui est voulu, l'implémenter hors du plugin (nouvelle décision) |
| C-15 | D-32 prévoit des previews Cloudflare par PR et D-31 les branche sur la base `dev`, mais les versions de preview d'un Worker partagent ses secrets, donc la `DATABASE_URL` de prod. | D-31 / D-32 ↔ runtime Cloudflare | **NON RÉSOLU**, à trancher avec les previews, reportées sans date (D-65, 2026-11-16) | Worker séparé (`taskr-preview`) avec ses propres secrets (branche `dev`) |

## 2. Questions ouvertes (O-xx)

### Produit / règles métier
| ID | Question | Contexte | Réf. |
|---|---|---|---|
| O-01 | Comment récupérer son compte (**reset du mot de passe**) sans service d'email en v1 ? **RÉSOLUE → D-36 (2026-11-14) : pas de reset en v1.** | L'option recommandée en Q4 disait « pas de reset en v1 », mais la réponse libre du porteur n'en parle pas | D-04, BR-224 |
| O-02 | Un visiteur démo peut-il **convertir sa sandbox** en compte réel ? **RÉSOLUE → D-62 (2026-11-15) : non en v1.** | Non discuté | D-03, BR-205 |
| O-03 | Faut-il supporter les versions **pre-release** semver (`1.0.0-beta.1`) ? **RÉSOLUE → D-46 (2026-11-15) : non en v1.** | Non discuté ; le tri major / minor / patch les ignore | D-14, BR-050 |
| O-04 | Quels rôles du **workspace** peuvent **créer un projet** ? **RÉSOLUE → D-37 (2026-11-14) : owner et admin.** | Non discuté | BR-010 |
| O-05 | Faut-il être membre du workspace pour être ajouté à un projet ? **RÉSOLUE → D-41 (2026-11-15) : oui.** | Le plan le suppose | BR-029 |
| O-06 | Quand un membre est **retiré** (workspace ou projet), que deviennent ses tasks assignées ? **RÉSOLUE → D-42 (2026-11-15) : désassignées.** | Non discuté | BR-011 |
| O-07 | Peut-on **supprimer une colonne** qui contient des tasks ? Si oui, où vont-elles ? **RÉSOLUE → D-43 (2026-11-15) : oui, après transfert vers une colonne choisie.** | Non discuté ; le plan met `ON DELETE RESTRICT` | BR-106 |
| O-08 | Que se passe-t-il quand on **supprime une version** ? **RÉSOLUE → D-44 (2026-11-15) : planned seulement, tasks au backlog.** | P-30 propose le retour au backlog | BR-048 |
| O-09 | Dans une version released, les champs d'une task (titre, description, tags…) restent-ils modifiables ? **RÉSOLUE → D-45 (2026-11-15) : non, tout est verrouillé (commentaires permis).** | D-14 ne vise que l'ajout et la réouverture ; P-31 propose de tout verrouiller | BR-047 |
| O-10 | Faut-il des **notes de release** en texte libre par version dans le changelog ? **RÉSOLUE → D-56 (2026-11-15) : oui, en Markdown, verrouillées à la release.** | Non discuté | BR-127 |
| O-11 | Le projet affiche-t-il une « **version actuelle** » ? Le brief dit « pour chaque projet, on peut lui attribuer une version (ex : 1.0.1) ». **RÉSOLUE → D-50 (2026-11-15) : dernière version released, calculée.** | Ambiguïté du brief : D-14 / D-28 parlent de versions multiples et de « version courante = prochaine planned » | BR-030 |
| O-12 | Quels **événements** comptent exactement dans la grid projet (sub-task modifiée, suppression, restauration) ? **RÉSOLUE → D-58 (2026-11-15) : tous ceux écrits par une personne, sans nouvel événement.** | D-16 liste : créées, modifiées, déplacées, commentées, terminées | BR-167 |
| O-13 | Une task terminée, rouverte puis **terminée de nouveau** un autre jour compte-t-elle deux fois dans la grid user ? **RÉSOLUE → D-58 (2026-11-15) : oui, chaque jour.** | — | BR-168 |
| O-14 | Fenêtre des grids : **un an glissant** (P-19) ou **sélecteur d'année** façon GitHub ? **RÉSOLUE → D-58 (2026-11-15) : un an glissant.** | — | BR-166 |
| O-15 | Qui peut voir la **page profil** d'un utilisateur, en dehors d'un workspace commun ? **RÉSOLUE → D-58 (2026-11-15) : personne (workspace commun requis, 404 sinon).** | D-12 couvre l'activité affichée, pas l'accès à la page | BR-169 |
| O-16 | Peut-on **éditer** un commentaire ? **RÉSOLUE → D-52 (2026-11-15) : non en v1.** | Le plan prévoit `edited_at` | BR-092 |
| O-27 | **Mentions `@`** dans les commentaires ? **RÉSOLUE → D-52 (2026-11-15) : non en v1.** | Notifications rejetées en v1 | BR-093 |
| O-28 | Limites de volume (tasks par projet, projets par workspace) ? **RÉSOLUE → D-52 (2026-11-15) : 100 sub-tasks et 1 000 commentaires par task, rien d'autre.** | Non discuté | — |

### Stratégie / coût / infrastructure
| ID | Question | Réf. |
|---|---|---|
| O-17 | Prendre un **domaine personnalisé** (payant), nécessaire au cache edge (H-11) et à une URL de showcase propre ? **RÉSOLUE POUR L'INSTANT → D-56 (2026-11-15) : pas de domaine** ; l'en-tête de cache du changelog public servira le jour où un domaine est ajouté. | P-16, C-05 |
| O-18 | Le repo GitHub sera-t-il **public** (CI gratuite, vitrine) ou privé ? **RÉSOLUE → D-34 (2026-11-14) : privé.** | D-32, H-17 |
| O-19 | **Business model** : confirmer qu'il n'y en a pas (showcase uniquement) ? | strategy.md |
| O-20 | **Critères de succès** du showcase (Lighthouse, temps de chargement, couverture de tests…) ? | P-23 |
| O-21 | Niveau d'**accessibilité** visé (WCAG AA ?) **RÉSOLUE EN PARTIE → D-54 (2026-11-15) : WCAG AA pour le kanban** (clavier, annonces, menu de déplacement). **RÉSOLUE → D-64 (2026-11-16) : WCAG 2.2 AA pour toute l'application** (BR-152, fait en phase 10). | P-04, P-19 |
| O-22 | **Monitoring** d'erreurs / **analytics** (Sentry, Cloudflare Web Analytics) ? | — |
| O-23 | Accepter le compromis PBKDF2 (C-11), ou basculer sur Workers Paid si le benchmark l'exige ? **RÉSOLUE → D-38 (2026-11-14) : compromis accepté.** | D-11, P-17 |
| O-24 | Installer `intent` (et adapter `AGENTS.md` à pnpm), ou retirer la procédure ? Reportée : la phase 0 a été faite sans (D-33). Piste : les « agent skills » gérés par pnpm 12 (`pnpm approve`) pourraient remplacer `intent`. | C-13 |
| O-25 | Une **intégration GitHub** (liens commits / PR ↔ `TSK-42`) est-elle envisagée, et pour quand ? | C-12 |
| O-26 | Trancher C-05, C-06 et C-07 (cache du changelog, URL publique, URL de task). **RÉSOLUE** : C-07 → D-47, C-05 et C-06 → D-56 (2026-11-15). | D-15, D-20, P-06, P-16 |

### À trancher avant quelle phase
| Phase (P-22) | Questions bloquantes |
|---|---|
| 0 — Scaffold | ✅ Faite le 2026-11-14 (D-33). O-18 résolue (D-34) ; O-24 reportée. |
| 1 — Auth / workspaces | ✅ Faite le 2026-11-14 (D-39). O-01 → D-36, O-04 → D-37, O-23 → D-38. H-03 à mesurer en prod. |
| 2 — Schéma / droits | ✅ Faite le 2026-11-15 (D-49). O-05 → D-41, O-06 → D-42, O-07 → D-43, O-08 → D-44, O-09 → D-45, O-03 → D-46, C-07 → D-47. |
| 3 — Projets | ✅ Faite le 2026-11-15 (D-51). O-11 → D-50. Nouvelle proposition à valider : P-32. |
| 4 — Tasks | ✅ Faite le 2026-11-15 (D-53). O-16, O-27, O-28 → D-52 ; P-03 et P-06 promues en partie (D-52). |
| 5 — Kanban | ✅ Faite le 2026-11-15 (D-55). P-04 promue en entier, O-21 résolue pour le board (D-54). |
| 6 — Release / changelog | ✅ Faite le 2026-11-15 (D-57). O-10, C-05, C-06, O-17 → D-56 ; P-16 promue. |
| 7 — Grids / stats | ✅ Faite le 2026-11-15 (D-59). O-12 à O-15 → D-58 ; P-19 (fenêtre) et P-06 (profil) promues. |
| 8 — Gantt | ✅ Faite le 2026-11-15 (D-61). P-05, P-27, P-28 (en partie) → D-60. |
| 9 — Démo | ✅ Faite le 2026-11-15 (D-63). O-02, C-08, P-09, P-14, P-15 → D-62 ; C-10 / H-06 mesurés. |
| 10 — Finitions | ⌘K, raccourcis et accessibilité faits le 2026-11-16 (D-65) : O-21 → D-64, P-20 promue. **Reportés** (D-65) : e2e Playwright et previews par PR, avec C-15. O-20 et O-22 restent ouvertes (ne bloquaient pas ce périmètre). |

## 3. Hypothèses à vérifier (H-xx)

> Essentiellement des limites de services citées **de mémoire** par Claude. À vérifier dans la documentation officielle
> ou par une mesure avant de s'en servir pour une décision.

| ID | Hypothèse | Impact si fausse | Comment vérifier |
|---|---|---|---|
| H-01 | Workers Free = **10 ms de CPU** par requête | Toute la stratégie CPU (D-11, P-14) | Doc Cloudflare (limits) |
| H-02 | Le scrypt de Better-auth dépasse 10 ms → erreur 1102 | Justification de D-11 | Benchmark / issues Better-auth |
| H-03 | PBKDF2 WebCrypto tient dans le budget avec un nombre d'itérations acceptable | D-11, C-11 | Benchmark en prod (Workers Observability). Mesure locale (2026-11-14, Node WebCrypto) : 10 000 it. ≈ 3–4 ms CPU, 20 000 ≈ 8 ms, 100 000 ≈ 40 ms. Valeur retenue : 10 000 (D-38). |
| H-04 | Quota Neon free = 0,5 Go par projet (le porteur dit 1 Go) | C-09, C-10 | Dashboard Neon |
| H-05 | Task ≈ 1–2 Ko, événement ≈ 150 o ; 10 × 500 × 20 ≈ 30 Mo | Dimensionnement | Mesure après seed (`pg_total_relation_size`) |
| H-06 | Une sandbox démo ≈ 2 Mo (« quelques Mo ») ; 200 ≈ 400 Mo | C-10 | Mesure après clonage. **Mesuré (2026-11-15, branche `dev`)** : 305 tasks, 2 731 événements, 590 commentaires ; données ≈ 600 Ko (tasks 76 Ko, événements 452 Ko, commentaires 72 Ko), ≈ 1,2 Mo avec les index (croissance des tables après un clonage). 200 sandboxes ≈ 240 Mo. |
| H-07 | Le vrai budget à surveiller est le compute Neon + le CPU Workers, pas le stockage | Priorités de monitoring | Suivi après mise en prod |
| H-08 | Réutiliser une connexion TCP entre requêtes est interdit sur Workers | P-01 | Doc Cloudflare / Neon |
| H-09 | `neon-http` : pas de transaction interactive ; `db.batch()` = transaction non interactive atomique | P-01, D-21 | Doc Drizzle / Neon |
| H-10 | Le rate limit en mémoire de Better-auth est inopérant sur Workers | D-30 | Doc Better-auth |
| H-11 | Le Cache API est local à chaque datacenter et **inopérant sur `*.workers.dev`** | P-16, C-05, O-17 | Doc Cloudflare (Cache API) |
| H-12 | Durable Objects (WebSocket avec hibernation) disponibles sur le plan Free | P-25 | Doc Cloudflare |
| H-13 | Turnstile gratuit ; plugin captcha de Better-auth compatible Turnstile | D-30 | Doc Better-auth / Cloudflare. **Vérifié en partie (2026-11-14)** : le plugin `captcha` gère `cloudflare-turnstile` (testé en local avec les clés de test). Gratuité non vérifiée. **2026-11-15** : une inscription par l'API locale avec le jeton factice `XXXX.DUMMY.TOKEN.XXXX` a répondu « Captcha verification failed » ; à revérifier (quelles clés sont dans `.env.local` ?). **Expliqué (phase 9)** : `.env.local` contient de vraies clés (`0x4…`) malgré le commentaire « test keys » ; avec les clés de test (`.dev.vars` temporaire), le jeton factice passe, pour l'inscription comme pour la démo. |
| H-14 | Les plugins `organization` et `anonymous` couvrent les besoins (invitation avec callback sans effet, lien affiché) | D-02, D-03, D-10 | Doc Better-auth. **`organization` vérifié (2026-11-14)** : callback sans effet + lien affiché fonctionnent, mais l'invitation est liée à un email (C-16). **`anonymous` vérifié (2026-11-15, phase 9)** : `/sign-in/anonymous`, `deleteAnonymousUser`, suppression de l'anonyme à l'inscription ; le plugin `captcha` ne protège que les appels HTTP (pas `auth.api`). |
| H-15 | Cron Triggers gratuits ; TanStack Start permet un point d'entrée exportant `scheduled` | P-15 | Doc TanStack Start / Cloudflare. **Vérifié en partie (2026-11-15, phase 9)** : Start détecte `src/server.ts` comme entrée serveur, `wrangler.jsonc` le prend en `main`, le build contient `scheduled` et le cron ; déclenché en local par `/cdn-cgi/handler/scheduled` (purge effective). Gratuité et exécution en prod non vérifiées. |
| H-16 | Bundle Workers Free ≤ 3 Mo compressé | Choix des libs | Doc Cloudflare + `wrangler deploy --dry-run`. Mesure de la phase 0 (`vite build`) : chunk serveur `router` ≈ 296 Ko gzip, `worker-entry` ≈ 167 Ko gzip ; des dialectes SQLite de Better-auth / Kysely sont embarqués (à revoir en phase 1). Mesure de la phase 1 (`wrangler deploy --dry-run`, 2026-11-14) : **714 Kio gzip** (3,3 Mio non compressé). Phase 3 : 790 Kio ; phase 4 : **987 Kio gzip** (4,4 Mio non compressé ; TanStack Query / Table, `react-markdown`) ; phase 5 : **1 017 Kio gzip** (4,6 Mio ; dnd-kit) ; phase 6 : **1 034 Kio gzip** (4,6 Mio ; dialog, switch) ; phase 7 : **1 048 Kio gzip** (4,7 Mio ; aucune dépendance ajoutée) ; phase 8 : **1 056 Kio** ; phase 9 : **1 065 Kio gzip** (4,15 Mio ; aucune dépendance ajoutée, le générateur du modèle n'est pas dans le Worker) ; phase 10 : **1 080 Kio gzip** (4,8 Mio ; `cmdk`). |
| H-17 | GitHub Actions gratuit sur un repo public ; previews Cloudflare gratuites. Repo **privé** (D-34) : quota gratuit supposé ≈ 2 000 min/mois. | D-32, D-34 | Doc GitHub / Cloudflare |
| H-18 | R2 : 10 Go gratuits | Pièces jointes (hors v1) | Doc Cloudflare |
| H-19 | Drizzle supporte les CTE modifiantes (`$with` + update) | P-11 | Doc Drizzle (sinon `sql` brut) |
| H-20 | Branches Neon gratuites et instantanées ; `neondatabase/create-branch-action` utilisable en CI | D-31, P-23 | Doc Neon |
| H-21 | Public cible = recruteurs / devs internationaux | D-26, positionnement | Confirmation du porteur |
| H-22 | Les libs de Gantt existantes sont lourdes ou sous licence GPL | P-05 | Comparatif (SVAR, frappe-gantt, dhtmlx…). **Close (2026-11-15, D-60)** : en partie fausse (frappe-gantt et SVAR React Gantt sont MIT) ; le Gantt maison est choisi pour l'intégration, pas pour la licence. |
| H-23 | Le seed par PL/pgSQL coûte moins de CPU Worker qu'une génération dans le Worker | P-14 | Mesure. **En partie (2026-11-15)** : un clonage = un appel SQL (164 à 178 ms aller-retour depuis le poste, travail fait par Postgres) ; `startDemo` complet ≈ 0,7 s en local. CPU du Worker en prod non mesuré. |

## 4. Ce qui attend la validation du porteur (synthèse)

1. **Conflits non résolus** : C-16 (invitations liées à un email). C-05 et C-06 tranchées le 2026-11-15 (D-56), C-08 tranchée le 2026-11-15 (D-62).
2. **Propositions P-01 à P-31** : approuvées globalement, mais non validées une à une. Les plus structurantes à confirmer :
   P-06 (routes), P-07 (uuid v7),
   P-26 (liste des types), P-28 (contraintes ; le format de la clé est appliqué en Zod, D-51, et start ≤ due est validé, D-60),
   **P-32** (transfert et catégorie des colonnes, implémentée en phase 3), et les choix de la phase 4 listés dans
   [history/2026-11-15-phase-4.md](history/2026-11-15-phase-4.md). Tranchées le 2026-11-15 : P-12 (D-48),
   P-30 (D-44), P-31 (D-45), P-04 et P-06 en partie (D-50), P-03 et P-06 en partie (D-52), P-04 en entier (D-54), P-16 (D-56), P-05 et P-27 (D-60), P-09, P-14 et P-15 (D-62).
   Choix des phases 5 à 10 à valider : [history/2026-11-15-phase-5.md](history/2026-11-15-phase-5.md), [history/2026-11-15-phase-6.md](history/2026-11-15-phase-6.md), [history/2026-11-15-phase-7.md](history/2026-11-15-phase-7.md), [history/2026-11-15-phase-8.md](history/2026-11-15-phase-8.md), [history/2026-11-15-phase-9.md](history/2026-11-15-phase-9.md), [history/2026-11-16-phase-10.md](history/2026-11-16-phase-10.md).
   **P-36** (2026-11-17, My tasks et top contributors) : deux écarts à confirmer, la fenêtre du top en jours du viewer (et non `now() - 30 jours`) et le badge qui compte les tasks dues quelle que soit leur colonne ; voir [history/2026-11-17-my-tasks-top-contributors.md](history/2026-11-17-my-tasks-top-contributors.md).
3. **Questions de règles métier** encore ouvertes : aucune (O-10 tranchée, D-56 ; O-12 à O-15 tranchées, D-58 ; O-02 tranchée, D-62).
4. **Questions de stratégie** O-18 à O-25 (O-17 tranchée pour l'instant, D-56).
5. **Hypothèses** H-01 à H-23 (vérification factuelle, pas une décision).
