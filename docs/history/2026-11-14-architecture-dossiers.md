# 2026-11-14 — Organisation du code (architecture des dossiers)

## Demande du porteur (verbatim)

> Quelle architecure et organisation de dossier peux etre la plus cohérente, scalable et intuitive possible sur un
> projet TanstackStart et react comme celui ci ?

Question complémentaire, posée pendant la revue du plan :

> ok ce plans me semble cohérent, faut t-il ecrire des instructions dans des fichier rules,skill ou autre pour que
> les prochaine session claude code respecte cette organisation ?

Le porteur a ensuite approuvé le plan, mise en œuvre comprise. Résultat : **D-40**, qui remplace P-21 (R-40a).

## Vérifications préalables

- `npm exec --no -- intent list` → `npm error could not determine executable to run` : `intent` toujours absent
  (C-13, O-24). Aucune skill locale chargée.
- Point de départ : `pnpm check`, `pnpm typecheck` propres ; 43 tests passent.
- Lu dans `node_modules` (`@tanstack/start-plugin-core`) : l'import protection est active par défaut. Elle refuse
  `**/*.server.*` côté client et `**/*.client.*` côté serveur, et accepte des motifs `files` personnalisés.
- Lu dans le schéma de Biome 2.6.7 : `noRestrictedImports` accepte des `patterns` (groupes gitignore + `message`).

## Réponses données

1. **Organisation** : par domaine (`src/features/<domaine>/`), infrastructure serveur transverse dans
   `src/server/`, routes minces, frontière serveur / client indiquée par le nom des fichiers et vérifiée au build.
   Détail : [technical-architecture.md §8](../architecture/technical-architecture.md#8-organisation-du-code-d-40).
2. **Faire respecter l'organisation dans les prochaines sessions** : surtout via des outils qui bloquent (import
   protection au build, Biome au lint, les deux en CI), puis via les docs (§8, D-40), et une seule ligne dans
   `AGENTS.md` qui y renvoie. Pas de skill ni de `.claude/rules/`, qui dupliqueraient les docs. Une skill
   « ajouter un domaine » pourra être créée plus tard si cette opération revient souvent.

## Réalisé

Voir [technical-architecture.md §2 quater](../architecture/technical-architecture.md#2-quater-état-du-repo-après-la-réorganisation-du-code-2026-11-14-d-40).
Aucun changement de comportement : uniquement des déplacements et des découpages.

## Constats

- **Un middleware n'est pas du code réservé au serveur.** Premier build après le déplacement : refusé par l'import
  protection, parce que `workspace.functions.ts` référence `authMiddleware` (alors dans `src/server/auth/session.ts`)
  dans `.middleware([...])`. Le compilateur retire le corps des handlers, mais il **garde** la liste des middlewares
  côté client et ne retire que leur `.server()`. Correction : `authMiddleware` → `features/auth/auth.middleware.ts` ;
  `server/auth/session.ts` ne garde que `readSession` (`createServerOnlyFn`). Ce sera aussi la place du middleware
  projet de D-25 (phase 2), dans `features/projects/`.
- Garde-fous testés avec un import interdit ajouté exprès, puis retiré :
  - `#/features/…` importé dans `src/components/` → `pnpm check` échoue avec le message prévu ;
  - `#/server/db/client` importé dans un composant de feature → `pnpm check` échoue, et `pnpm build` échoue
    (« Import denied in client environment »).
- Vérifications finales : `pnpm check`, `pnpm typecheck`, `pnpm test` (43 tests), `pnpm build`, `pnpm db:generate`
  (« No schema changes ») passent. `pnpm dev` : `/`, `/sign-in`, `/sign-up`, `/invite/$id` répondent 200, `/w` et
  `/w/$workspace/settings` redirigent vers `/sign-in` sans session, une URL inconnue répond 404.
- **Non testé** : le parcours connecté (onboarding, paramètres, invitations) n'a pas été rejoué dans un navigateur.
  Il ne doit pas avoir changé (même code, déplacé), mais il est à vérifier avant le prochain push sur `main`.
