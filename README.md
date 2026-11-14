# Taskr

Project management showcase app (projects, versions, tasks, kanban, Gantt, changelog, contribution grids).

Stack: TanStack Start on Cloudflare Workers, Better Auth, Neon Postgres (Drizzle ORM, `neon-http` driver),
Tailwind CSS + shadcn/ui, Zod, TypeScript, pnpm.

Project documentation (product, business rules, architecture, decisions) lives in [`docs/`](docs/INDEX.md).

## Getting started

Requirements: Node 24+, pnpm (version pinned in `package.json` → `packageManager`).

```bash
pnpm install
cp .env.example .env.local   # then fill in DATABASE_URL (Neon `dev` branch) and BETTER_AUTH_SECRET
pnpm dev                     # http://localhost:3000, runs in workerd via @cloudflare/vite-plugin
```

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Local dev server |
| `pnpm build` | Production build |
| `pnpm deploy` | Build + `wrangler deploy` |
| `pnpm check` / `pnpm check:fix` | Biome lint + format (check / apply fixes) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` / `pnpm test:watch` | Vitest |
| `pnpm db:generate` | Generate a SQL migration from the Drizzle schema into `drizzle/` |
| `pnpm db:migrate` | Apply pending migrations to `DATABASE_URL` |
| `pnpm db:studio` | Drizzle Studio |

## Database

- Neon branches: `main` for production, `dev` for local development and previews.
- Schema changes go through versioned migrations: `pnpm db:generate`, commit `drizzle/`, then `pnpm db:migrate`.
  `drizzle-kit push` is intentionally not exposed as a script: never push to production.
- The `neon-http` driver is stateless (one HTTP request per query). It has no interactive transactions:
  use `db.batch([...])` or a single SQL statement (CTE) for atomic writes.

## shadcn/ui

```bash
pnpm dlx shadcn@latest add button
```

## Deployment

Production secrets are set with `wrangler secret put <NAME>` (see `.env.example` for the list).
