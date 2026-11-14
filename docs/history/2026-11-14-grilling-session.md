# Session du 2026-11-14 — Cadrage par grilling

> Historique de la session. Le contenu normatif est dans les autres documents ; ce fichier conserve le
> **contexte d'origine** et la **chronologie**. Statuts : voir [../INDEX.md](../INDEX.md#statuts-utilisés-partout).

- **Participants** : le porteur du projet ; Claude Code (Opus 5.5), en mode plan puis en mode auto.
- **Skill utilisé** : `/grill-me` → skill `grilling` (`.claude/skills/grilling`). Rounds de questions numérotées,
  chacune avec une réponse recommandée.
- **État du repo** : commit `c2ede62 chore: init project` (scaffold TanStack Start + Cloudflare + Neon + Better-auth).
- **Résultat** : 32 décisions validées (D-01 à D-32), un plan d'architecture approuvé globalement, **aucune implémentation**.

## 1. Échange préalable (hors projet)

Question : « À quoi sert `agents/openai.yaml` dans les skills ? »
Réponse : métadonnées propres à **OpenAI Codex** (`interface.display_name`, `short_description` ; d'autres champs
possibles comme `policy` ou `dependencies`, cités de mémoire et non vérifiés). Elles sont **ignorées par Claude Code**,
qui ne lit que le frontmatter de `SKILL.md`. Le fichier provient probablement du paquet d'origine du skill
(`skills-lock.json` → `mattpocock/skills`).

## 2. Brief initial du porteur (verbatim)

*Seuls les apostrophes et guillemets typographiques ont été normalisés et les espaces de fin de ligne retirés.
Orthographe et contenu inchangés.*

> Je souhaite développer un dashboard type Saas pour la gestion de projet destiné principalement pour une équipe de développeur.
>
> Features :
>
> Création de projet, pour chaques projet, on peut lui attribuer une version (ex: 1.0.1) et lui attribuer des membres. Les membres attribué pourront voir le projet, créer et voir les task du projet, ect.
>
> Un projet contient également un titre, une descriptio, il affichera une page changelog de ses version et les features qui on été faite, une progress bar et d'autre stat lié au projet, une grid de contribution (type github) pour voir l'activité du projet.
>
> Dans chaques projets, les task pourront être affiché sous format kanban, gantt ou liste.
>
> Lorsque l'on créé une tache on peux lui definir :
>
> - un titre
> - une description
> -des commentaires (sous forme de petit chat)
> - un status (correspond au colonne du kanban)
> - des tags (tags custom créé par l'admin du projet)
> - un type (feat, fix, chore, style, test, ect)
> - des sub-task  (si des sub task sont définit, une progress bar s'affiche pour la task en question)
> - une date de création et un date de fin (optionnel)
> - la version du projet à laquel la task appartient (sila task est atribué à laversion 1.1.2 du projet alors elle apparaitra dans la section 1.1.2 du changelog)
>
> Les users pourront voir leurs projets, voir une grid de contribution (type github) représentant l'activité du user sur l'enssemble de ses projet. Possibilité de voir la grid de contribution pour chaque projet.
>
> Concernant la fonctionnalité changelog, chaque projet génerera une page changelog. Vue que les task sont sytématiquement attribué à une version, pour chaque version créé dans le projet, les task "done"  seront récupéé et afficher dans le changelog. (uniquement un certains types de task seront affiché ex: feat, fix, ect)
>
> Concernant les grid de contribution:
> -pour la grid d'un projet, une activité correspondra à un tache réalisé ou modifié .
> -pour la grid d'un user, une activité correspond au nombre de task attribué au user qu'il a éfféctué (passé à "done"), la grid d'un user peut etre pour tout les projet ou un seul orojet specifique.
>
> Stack technique :
>
> - Tanstack start déployé sur Cloudflare (non optionel)
> - Better-auth (non optionel)
> - PostgresQL avec Neon database (non optionel)
> - TailwindCSS avec ShadcnUI
> - Zod pour la validation de type
> - Typescript
> - DrizzleORM
> - pnpm
>
> Questions :
>
> - Mon app gère les task des projets et les issues, est-ce la même chose (mais avec un type différent) ?
> - Concernant la stack, y voit tu des probleme ou proposerait tu des améliorations ?
> - Pour l'UI, comment implémenterai tu la vue Gantt et Kanban ?
> - Ce projet est un show case, il n'y aura pas de reel utilisateur, je possède une base PostgresQL de 1Go (free-tier de Neon database) est-ce suffisant ?
>
> Le but est-d'avoir une application optimisé, rapide, sécurisé et qui respecte toute les bonne pratique de développement. De plus ceci est un projet showcase sans reel utilisateur ce qui signifie que je souhaite "payer" le moins possible pour une première version.
> Ne développe rien pour le moment, challenge moi et explique comment developperais-tu et implémenterais-tu ce projet, quelle architecture de base de donnnée, quelle logique back-end, frontend ?
> /grill-me

## 3. Réponses initiales de Claude (avant les rounds) — toutes PROPOSED

1. **Constats sur le scaffold** : npm au lieu de pnpm ; deux clients DB concurrents ; Better-auth sans adapter ;
   `vite-plugin-neon-new` (base jetable) ; `drizzle-kit` en dependencies.
   → [../architecture/technical-architecture.md §2](../architecture/technical-architecture.md#2-état-du-repo-au-2026-11-14-constats-commit-c2ede62-chore-init-project)
2. **Task contre issue** : même entité avec un `type` ; la vraie différence est le cycle de vie. Cette réponse a mené à Q1 / D-01.
3. **Stack** : cohérente et gratuite ; points de friction : 10 ms CPU (H-01) et scrypt (H-02), driver `neon-http`
   (P-01), rate limit en mémoire inopérant (H-10) ; ajouts proposés : TanStack Query / Table, dnd-kit,
   fractional-indexing, date-fns, drizzle-zod, Biome, Vitest + Playwright (P-03, P-04 ; Biome / Vitest / Playwright
   validés ensuite en D-32).
4. **Kanban / Gantt** : dnd-kit + fractional indexing (P-04) ; Gantt fait maison (P-05).
5. **1 Go suffit-il ?** « Largement » : estimation ~30 Mo (H-05). Le vrai budget est le compute Neon + le CPU Workers
   (H-07). Quota exact à vérifier : de mémoire, 0,5 Go par projet (H-04).

## 4. Rounds de questions

Légende : ★ = option recommandée par Claude. « Libre » = réponse rédigée par le porteur.

| Q | Sujet | Option choisie | ★ ? | Décision |
|---|---|---|---|---|
| Q1 | Task / issue, version optionnelle | Version optionnelle | ★ | D-01 |
| Q2 | Tenancy | **Workspaces → projets** | ✗ (Claude recommandait projets + membres seuls) | D-02 |
| Q3 | Démo | Sandbox perso éphémère | ★ | D-03 |
| Q4 | Méthodes de connexion | **Libre** : « Simple email / mdp sans vérification d'email, on ajoutera la possibilité de connexion via github dans une v2 » | ✗ | D-04 |
| Q5 | Statuts | Custom + catégorie | ★ | D-05 |
| Q6 | Sub-tasks | Checklist simple | ★ | D-06 |
| Q7 | Dates | start + due + completed_at | ★ | D-07 |
| Q8 | Assignation | 1 assigné, crédit à l'assigné | ★ | D-08 |
| Q9 | Droits | Admins voient tout, members = projets assignés | ★ | D-09 |
| Q10 | Invitations | Lien d'invitation copiable | ★ | D-10 |
| Q11 | Hash | PBKDF2 WebCrypto | ★ | D-11 |
| Q12 | Grid privée | Filtrée par accès commun | ★ | D-12 |
| Q13 | Changelog | Mapping fixe | ★ | D-13 |
| Q14 | Versions | Released = verrouillée | ★ | D-14 |
| Q15 | Visibilité | Interrupteur « changelog public » | ★ | D-15 |
| Q16 | Grid projet | Tasks distinctes par jour | ★ | D-16 |
| Q17 | Rôles | Cette répartition | ★ | D-17 |
| Q18 | Temps réel | Polling léger en v1 | ★ | D-18 |
| Q19 | Éditeur | Markdown | ★ | D-19 |
| Q20 | Clé de task | Clé projet + numéro | ★ | D-20 |
| Q21 | Release | Déplacer à la release | ★ | D-21 |
| Q22 | Suppression | Soft delete des tasks | ★ | D-22 |
| Q23 | Fuseau | Fuseau du viewer | ★ | D-23 |
| Q24 | Seed démo | Bots partagés + 1 an d'historique | ★ | D-24 |
| Q25 | Authz | Dans l'application | ★ | D-25 |
| Q26 | Langue | Anglais seul | ★ | D-26 |
| Q27 | Scope v1 (choix multiple) | Seulement « Palette ⌘K + raccourcis » | ★ | D-27 |
| Q28 | Stats projet | Progress version + 4 stats | ★ | D-28 |
| Q29 | Onboarding | Créer / rejoindre | ★ | D-29 |
| Q30 | Anti-abus | Turnstile + plafond + rate limit | ★ | D-30 |
| Q31 | Envs et migrations | Branches Neon + migrations versionnées | ★ | D-31 |
| Q32 | CI et tests | Pipeline complet | ★ | D-32 |

Remarques :
- 30 réponses sur 32 suivent la recommandation de Claude. **Q2** (workspaces) va contre la recommandation, **Q4** est
  une réponse libre. Ces deux choix sont donc des orientations propres au porteur.
- Les descriptions d'options contenaient des détails (exemples d'URL, mécanismes). Ils font partie de la décision
  validée, ce qui crée les conflits C-05, C-06 et C-07 avec le plan rédigé ensuite.

## 5. Plan et approbation

- Claude a rédigé un plan d'architecture complet (fichier local non versionné :
  `C:\Users\Valentin\.claude\plans\je-souhaite-d-velopper-un-clever-hamster.md`). En le rédigeant, Claude a ajouté
  ou ajusté plusieurs points **sans les reposer au porteur** :
  cache du changelog en TTL au lieu d'une purge (P-16 / C-05), clonage de la démo en PL/pgSQL (P-14),
  `task_event` sans FK (P-09), itérations PBKDF2 sous la recommandation OWASP (P-17 / C-11).
- Réponse du porteur au plan : **« yes and use auto mode mais n'implémente rien pour le moment »**.
  - Interprétation retenue : approbation **globale** de la direction ; les P-xx restent PROPOSED (voir l'INDEX).
  - Consigne active : **aucune implémentation** tant que le porteur ne la demande pas explicitement.

## 6. Consolidation documentaire (même jour)

Le porteur a demandé de transformer la session en documentation persistante dans `docs/` (source de vérité), avec
un classement strict VALIDATED / PROPOSED / HYPOTHESIS / REJECTED / OPEN, sans convertir de suggestion en décision.
Création de l'arborescence `docs/` et ajout d'un pointeur dans `AGENTS.md`. Le pointeur se trouve dans `AGENTS.md`
car il n'existe pas de `CLAUDE.md`.
