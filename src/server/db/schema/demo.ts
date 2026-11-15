// Demo sandboxes (D-03, D-24, D-30; mechanism P-14 → D-62). See docs/architecture/data-model.md §2.13.
//
// A hidden template workspace is written by `pnpm db:seed-template` (src/features/demo/server/template.ts).
// clone_demo_workspace() (drizzle/0007_demo_functions.sql) copies it for each visitor in one round trip, and a
// trigger on "user" deletes a visitor's sandbox with them (cap, 24 h purge, sign-up from the demo).

import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

import { organization, user } from './auth.ts'
import { createdAt } from './columns.ts'

// The template: one row at most. Its dates were written relative to anchored_at; a clone shifts them by
// now() - anchored_at, so a sandbox always ends "today".
export const demoTemplate = pgTable(
  'demo_template',
  {
    singleton: boolean('singleton').primaryKey().default(true),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    // Placeholder user who stands for the visitor in the template; replaced by the visitor in each clone.
    visitorId: text('visitor_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // Version of the generator that wrote the template: the seed script rewrites it only when this changes.
    version: integer('version').notNull(),
    anchoredAt: timestamp('anchored_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (t) => [check('demo_template_singleton_check', sql`${t.singleton}`)],
)

// One row per live sandbox: its workspace and the anonymous visitor who owns it.
export const demoSandbox = pgTable(
  'demo_sandbox',
  {
    workspaceId: text('workspace_id')
      .primaryKey()
      .references(() => organization.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    // The trigger on "user" looks sandboxes up by visitor; the cap (D-30) evicts the oldest.
    index('demo_sandbox_user_id_idx').on(t.userId),
    index('demo_sandbox_created_at_idx').on(t.createdAt),
  ],
)
