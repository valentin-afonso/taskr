// Projects and what belongs to them: members, kanban columns, versions, tags.
// See docs/architecture/data-model.md §2.2 to §2.6.
import { type SQL, sql } from 'drizzle-orm'
import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

import { member, organization, user } from './auth.ts'
import { createdAt, orderKey, updatedAt } from './columns.ts'

export const projectRole = pgEnum('project_role', ['admin', 'member'])
export const statusCategory = pgEnum('status_category', ['todo', 'in_progress', 'done'])
export const versionStatus = pgEnum('version_status', ['planned', 'released'])

// A project belongs to a workspace (= organization, D-02); deleting the workspace deletes it (D-22).
export const project = pgTable(
  'project',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    // Short key shown in task ids (TSK-42), unique in the workspace (D-20).
    key: text('key').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    // Last task number handed out; incremented atomically with UPDATE … RETURNING (D-20).
    taskSeq: integer('task_seq').notNull().default(0),
    changelogPublic: boolean('changelog_public').notNull().default(false),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('project_workspace_id_key_uidx').on(t.workspaceId, t.key)],
)

// Project role of a workspace member (D-09). It points at the workspace membership, not at the user: only a
// workspace member can be added to a project, and leaving the workspace removes all project roles (D-41).
export const projectMember = pgTable(
  'project_member',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    role: projectRole('role').notNull().default('member'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.memberId] }),
    index('project_member_member_id_idx').on(t.memberId),
  ],
)

// Kanban columns, customizable per project; the category drives "done" everywhere (D-05).
export const taskStatus = pgTable(
  'task_status',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull(),
    category: statusCategory('category').notNull(),
    position: orderKey('position').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('task_status_project_id_position_idx').on(t.projectId, t.position)],
)

// Semver versions without pre-release (D-14, D-46). Sorted numerically on major / minor / patch.
export const version = pgTable(
  'version',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    major: integer('major').notNull(),
    minor: integer('minor').notNull(),
    patch: integer('patch').notNull(),
    // Display name, always in sync with the numbers. Explicit ::text casts: `integer || text` is only STABLE,
    // and a generated column needs an IMMUTABLE expression.
    name: text('name')
      .notNull()
      .generatedAlwaysAs(
        (): SQL => sql`"major"::text || '.' || "minor"::text || '.' || "patch"::text`,
      ),
    status: versionStatus('status').notNull().default('planned'),
    releasedAt: timestamp('released_at', { withTimezone: true, mode: 'date' }),
    // Release notes in Markdown (O-10 → D-56), shown at the top of the version in the changelog. Locked with the
    // version once released, like its tasks.
    notes: text('notes').notNull().default(''),
    // Target date of a planned version (P-27 → D-60): its milestone in the Gantt. A released version is placed at
    // released_at instead.
    targetDate: date('target_date', { mode: 'string' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // One row per version number; also serves the descending semver sort of a project's versions.
    uniqueIndex('version_project_id_semver_uidx').on(t.projectId, t.major, t.minor, t.patch),
  ],
)

// Project tags, managed by project admins (D-17).
export const tag = pgTable(
  'tag',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('tag_project_id_idx').on(t.projectId)],
)
