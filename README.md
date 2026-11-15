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
pnpm db:migrate              # apply migrations to the `dev` branch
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
| `pnpm test` / `pnpm test:watch` | Vitest unit tests (no database) |
| `pnpm test:integration` | Integration tests (`*.int.test.ts`) on the Neon `dev` branch from `.env.local`; they create and delete their own data. Never run them against production. |
| `pnpm db:generate` | Generate a SQL migration from the Drizzle schema into `drizzle/` |
| `pnpm db:migrate` | Apply pending migrations to `DATABASE_URL` |
| `pnpm db:studio` | Drizzle Studio |

## Code organization

Code is grouped by domain: `src/features/<domain>/` holds a domain's UI, schemas, rules and server functions;
`src/server/` holds shared server-only infrastructure (database, Better Auth); routes stay thin. `pnpm build` rejects
server code in the client bundle and `pnpm check` enforces the folder rules. Details:
[docs/architecture/technical-architecture.md §8](docs/architecture/technical-architecture.md#8-organisation-du-code-d-40).

## Database

- Neon branches: `main` for production, `dev` for local development and previews.
- Schema changes go through versioned migrations: `pnpm db:generate`, commit `drizzle/`, then `pnpm db:migrate`.
  `drizzle-kit push` is intentionally not exposed as a script: never push to production.
- The `neon-http` driver is stateless (one HTTP request per query). It has no interactive transactions:
  use `db.batch([...])` or a single SQL statement (CTE) for atomic writes.

## Authentication

- Better Auth with email + password, no email verification and no password reset in v1 (no email service).
- Workspaces are Better Auth organizations. Invitations are links an admin copies and sends; each link is bound to
  the email address entered by the admin and expires after 7 days.
- Sign-up is protected by Cloudflare Turnstile. Auth endpoints are rate limited, with counters stored in Postgres
  (an in-memory store does not work across Worker isolates).

### Password hashing trade-off

Passwords are hashed with PBKDF2-SHA256 through WebCrypto (`src/server/auth/password.ts`), not Better Auth's default scrypt:
the Workers Free plan allows about 10 ms of CPU per request, and scrypt does not fit in it.

- **10,000 iterations**, well below the OWASP recommendation for PBKDF2-SHA256 (600,000). It costs about 3–4 ms of
  CPU; 600,000 iterations would take a quarter of a second, and Workers' WebCrypto refuses more than 100,000 anyway.
- This is a deliberate trade-off for a free-tier showcase app. Each password still gets a random 16-byte salt, and
  sign-up is protected by Turnstile and rate limiting, which slows down online guessing. The low iteration count
  matters mostly if the database leaks.
- The stored format is versioned, `pbkdf2$<iterations>$<salt>$<hash>`, so the iteration count can be raised later
  (for instance on a paid plan) without breaking existing accounts.

## shadcn/ui

```bash
pnpm dlx shadcn@latest add button
```

The CLI may resolve the `#/lib/utils` alias to an npm package named `cn`: if so, remove that package and import
`cn` from `#/lib/utils`.

## Deployment

Production secrets are set with `wrangler secret put <NAME>` (see `.env.example` for the list):
`DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`.
For Turnstile, create a widget for the production hostname in the Cloudflare dashboard; never use the test keys
from `.env.example` in production.
