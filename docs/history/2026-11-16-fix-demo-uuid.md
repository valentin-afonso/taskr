# 2026-11-16 — Correctif : tasks non modifiables dans une sandbox démo

## Demande du porteur (verbatim)

> Ok sur une demo en prod, je ne peux modifier aucune task (erreur : Something went wrong. Try again.) est-ce normal ?

## Cause

- `demo_uuid()` (migration `0007_demo_functions`, D-62) remappait les ids par `md5(nouveau workspace || ancien id)::uuid`.
  Les chiffres de version (13ᵉ caractère) et de variante (17ᵉ) y sont quelconques.
- Les validateurs des server functions utilisent `z.uuid()` (Zod 4), qui exige le format RFC 9562 (version 1 à 8,
  variante 8 à b). Seul ≈ 1 id sur 8 d'une sandbox passait (mesuré : 119 sur 1 000).
- Effet : le validateur lève une erreur, que `useAction` affiche sous la forme du message générique. Touchés : tasks,
  sub-tasks, commentaires, colonnes, tags, versions, déplacement sur le kanban. Les filtres par colonne, tag ou version
  étaient ignorés en silence (`.catch(undefined)`).
- Les tests d'intégration de la phase 9 appelaient les fonctions serveur sans passer par les validateurs, d'où
  l'absence de détection.

## Correctif

- Migration `0008_demo_uuid_v4` (écrite à la main) :
  - `CREATE OR REPLACE FUNCTION demo_uuid` : même md5, avec le chiffre de version forcé à `4` et la variante ramenée
    dans `8`–`b`. Les ids restent déterministes au sein d'un clone (les `payload` des événements restent cohérents).
  - `DELETE FROM "user" WHERE is_anonymous` : les sandboxes déjà clonées gardaient des ids invalides. Elles sont donc
    supprimées (trigger), avec les sessions des visiteurs. Une démo dure 24 h au plus.
- Test d'intégration ajouté (`sandbox.int.test.ts`) : tous les ids d'une sandbox (projets, colonnes, versions, tags,
  tasks, sub-tasks, commentaires) passent `z.uuid()`. Il échouait avant la migration et passe après.

## Vérifications

- Migration appliquée sur la branche `dev`.
- `pnpm test:integration` : **112 tests** passent. `pnpm check`, `pnpm typecheck`, `pnpm test` (246) et `pnpm build`
  passent.
- **Non vérifié** : la modification d'une task dans un vrai navigateur, en prod.

## Au prochain push sur `main`

- Le job `deploy` appliquera `0008_demo_uuid_v4` : les démos en cours en prod seront terminées, et leurs visiteurs
  devront relancer « Try the demo ».
