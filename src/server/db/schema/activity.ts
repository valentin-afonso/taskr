// Append-only task history, source of the contribution grids (D-16). See docs/architecture/data-model.md §2.11.
import { sql } from 'drizzle-orm'
import { bigint, index, jsonb, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core'

import { user } from './auth.ts'
import { createdAt } from './columns.ts'
import { project } from './project.ts'
import { task } from './task.ts'

// Events named by validated decisions: created / updated / moved (status_changed) / commented / completed (D-16,
// D-08), assigned (D-42), version_changed (release, D-21). Other values of P-08 (reopened, subtask_changed,
// deleted, restored) come with the phase that needs them.
export const taskEventType = pgEnum('task_event_type', [
  'created',
  'updated',
  'status_changed',
  'completed',
  'commented',
  'assigned',
  'version_changed',
])

// Values are ids, short texts, dates (YYYY-MM-DD) or lists of tag ids; null when empty or not copied.
export type TaskEventValue = string | string[] | null
export type TaskEventPayload = { field: string; from: TaskEventValue; to: TaskEventValue }

export const taskEvent = pgTable(
  'task_event',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    // Foreign key with cascade: P-09 (no foreign key, so the 30-day purge keeps the grids) is not validated.
    // C-08 must be settled before the purge exists (phase 9).
    taskId: uuid('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    // Null for system changes (e.g. unassignment when a member loses access, D-42).
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    type: taskEventType('type').notNull(),
    // Assignee at the moment of a `completed` event, frozen: the user grid credits them (D-08).
    creditedUserId: text('credited_user_id').references(() => user.id, { onDelete: 'set null' }),
    payload: jsonb('payload').$type<TaskEventPayload>(),
    createdAt: createdAt(),
  },
  (t) => [
    // Project grid (data-model.md §3.1).
    index('task_event_project_id_created_at_idx').on(t.projectId, t.createdAt),
    // User grid (§3.2).
    index('task_event_credited_idx')
      .on(t.creditedUserId, t.createdAt)
      .where(sql`${t.type} = 'completed'`),
    // Task history.
    index('task_event_task_id_created_at_idx').on(t.taskId, t.createdAt),
  ],
)
