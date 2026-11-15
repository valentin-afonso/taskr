// Tasks and their content: tags, sub-tasks, comments. See docs/architecture/data-model.md §2.7 to §2.10.
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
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
  varchar,
} from 'drizzle-orm/pg-core'

import { user } from './auth.ts'
import { createdAt, orderKey, updatedAt } from './columns.ts'
import { project, tag, taskStatus, version } from './project.ts'

// Conventional Commits types (D-13): the ones cited in the brief, plus perf for the changelog mapping. The longer
// list of P-26 (refactor, docs, ci) is not validated; adding a value later is a one-line migration.
export const taskType = pgEnum('task_type', ['feat', 'fix', 'perf', 'chore', 'style', 'test'])

export const task = pgTable(
  'task',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    // Sequential per project, shown as KEY-number (D-20).
    number: integer('number').notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description').notNull().default(''),
    type: taskType('type').notNull(),
    // RESTRICT: a column is emptied (its tasks moved to another column) before it is deleted (D-43).
    statusId: uuid('status_id')
      .notNull()
      .references(() => taskStatus.id, { onDelete: 'restrict' }),
    position: orderKey('position').notNull(),
    // No version = backlog (D-01). Deleting a planned version sends its tasks back to the backlog (D-44).
    versionId: uuid('version_id').references(() => version.id, { onDelete: 'set null' }),
    // One assignee (D-08). Losing access to the project unassigns the task (D-42, trigger in drizzle/).
    assigneeId: text('assignee_id').references(() => user.id, { onDelete: 'set null' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    startDate: date('start_date', { mode: 'string' }),
    dueDate: date('due_date', { mode: 'string' }),
    // Set when the task enters a "done" column, cleared when it leaves it (D-07).
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
    // Soft delete (D-22).
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('task_project_id_number_uidx').on(t.projectId, t.number),
    // Board: live tasks of a project, by column then position (partial index, D-22).
    index('task_board_idx')
      .on(t.projectId, t.statusId, t.position)
      .where(sql`${t.deletedAt} is null`),
    // Foreign key lookups (RESTRICT / SET NULL checks, tasks of a version, tasks of an assignee).
    index('task_status_id_idx').on(t.statusId),
    index('task_version_id_idx').on(t.versionId),
    index('task_assignee_id_idx').on(t.assigneeId),
    // P-28 → D-60: a task cannot end before it starts.
    check('task_dates_check', sql`${t.startDate} <= ${t.dueDate}`),
  ],
)

export const taskTag = pgTable(
  'task_tag',
  {
    taskId: uuid('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tag.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.tagId] }), index('task_tag_tag_id_idx').on(t.tagId)],
)

// Checklist item: title, done, position (D-06).
export const subtask = pgTable(
  'subtask',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    done: boolean('done').notNull().default(false),
    position: orderKey('position').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('subtask_task_id_position_idx').on(t.taskId, t.position)],
)

// Markdown comments (D-19). The author stays null if their account is deleted; the comment is kept.
export const comment = pgTable(
  'comment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('comment_task_id_created_at_idx').on(t.taskId, t.createdAt)],
)
