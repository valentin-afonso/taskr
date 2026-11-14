# 2026-11-14 — Mise en place du déploiement prod (Cloudflare + Neon + GitHub Actions)

## Demandes du porteur (verbatim)

> Pour que ma CI soit fonctionnelle et que ma branche main siot directment déployé sur cloudflare, quelle sont les
> etapes a faire sur github et sur cloudflare ?

> ok github et cloudflare son setup, met a jour ci.yml

## Déroulé

1. Claude a proposé de déployer depuis GitHub Actions (`wrangler deploy`) plutôt qu'avec Cloudflare Workers Builds,
   pour respecter D-31 (migrations en CI avant le déploiement) et D-32 (déploiement après la CI). → D-35.
2. `pnpm wrangler login`, puis premier `pnpm run deploy` en local par le porteur : le Worker `taskr` a été créé
   (déploiement vérifié avec `wrangler deployments list`).
3. Base Neon créée (projet `square-water-21401929`). Le service « Better Auth » (Neon Auth) proposé par Neon n'a
   **pas** été activé : l'app héberge Better Auth elle-même (D-11, D-03, D-30). Seul Postgres est utilisé.
4. Le prompt d'installation fourni par Neon (`neon init` / `neon deploy`) n'a **pas** été suivi : il écrirait la
   connexion de la branche de prod dans `.env.local` (contraire à D-31), ajouterait un `neon.ts` non prévu, et le
   driver est déjà en place (D-33).
5. Le porteur a configuré les secrets GitHub et Cloudflare (D-35), puis Claude a ajouté le job `deploy` à `ci.yml`.

## Constats

- La branche Neon de prod s'appelle `production`, pas `main` (C-14).
- `pnpm deploy` est une commande intégrée de pnpm : il faut taper `pnpm run deploy`.
- `wrangler deploy` n'envoie pas `.dev.vars` : les secrets du Worker sont à créer à part.
- `drizzle-kit migrate` se connecte à Neon par WebSocket (`@neondatabase/serverless`, `ws` est embarqué dans
  `drizzle-kit`). Les migrations demandent une connexion directe (sans `-pooler`).
- Previews par PR : les versions de preview partagent les secrets du Worker de prod (C-15).
- `intent` toujours absent (C-13).

## Vérification

Le YAML du workflow a été validé localement (parser `yaml`). Le job `deploy` n'a pas encore tourné sur GitHub : il
tournera au prochain push sur `main`.
