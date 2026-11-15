// Tasks of a project: list, detail, create, update, soft delete and restore. Every function is scoped to
// ctx.projectId (D-48). Server only.
import {
  and,
  asc,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  notExists,
  type SQL,
  sql,
} from 'drizzle-orm'
import { generateKeyBetween } from 'fractional-indexing'

import { can, canDelete } from '#/features/projects/project.rules'
import type { ProjectContext } from '#/features/projects/server/project-access'
import type { StatusCategory } from '#/features/statuses/status.rules'
import {
  completionChange,
  diffTask,
  isTaskLocked,
  lockedTaskMessage,
  type TaskEventDraft,
  type TaskFields,
} from '#/features/tasks/task.rules'
import type { CreateTaskInput, TaskFilters, UpdateTaskInput } from '#/features/tasks/task.schemas'
import { fail } from '#/lib/action-result'
import { db } from '#/server/db/client'
import {
  project,
  subtask,
  tag,
  task,
  taskEvent,
  taskStatus,
  taskTag,
  user,
  version,
} from '#/server/db/schema'

import { canBeAssigned, editableTask } from './task-guards'

// The list shows at most this many tasks (newest first) and says when there are more.
export const taskListLimit = 500

const gone = () => fail('This task no longer exists. Reload the page.')

// Tag ids of the outer task, as a JSON array. Built with the query builder so that the outer column stays
// qualified ("task"."id"), see docs/architecture/technical-architecture.md §4.
const tagIdsOfTask = sql<string[]>`coalesce((${db
  .select({ ids: sql`jsonb_agg(${taskTag.tagId})` })
  .from(taskTag)
  .where(eq(taskTag.taskId, task.id))}), '[]'::jsonb)`

const listColumns = {
  id: task.id,
  number: task.number,
  title: task.title,
  type: task.type,
  statusId: task.statusId,
  versionId: task.versionId,
  assigneeId: task.assigneeId,
  startDate: task.startDate,
  dueDate: task.dueDate,
  completedAt: task.completedAt,
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
  tagIds: tagIdsOfTask,
  // Sub-task progress by aggregate, no stored counter (P-10 applied as written: nothing to store).
  subtaskCount: db.$count(subtask, eq(subtask.taskId, task.id)),
  subtaskDone: db.$count(subtask, and(eq(subtask.taskId, task.id), eq(subtask.done, true))),
}

// Live tasks of the project matching the filters (P-06), newest first.
export async function findTasks(ctx: ProjectContext, filters: TaskFilters) {
  const conditions: (SQL | undefined)[] = [
    eq(task.projectId, ctx.projectId),
    isNull(task.deletedAt),
    filters.status ? eq(task.statusId, filters.status) : undefined,
    filters.type ? eq(task.type, filters.type) : undefined,
    filters.assignee === 'none'
      ? isNull(task.assigneeId)
      : filters.assignee
        ? eq(task.assigneeId, filters.assignee)
        : undefined,
    filters.version === 'backlog'
      ? isNull(task.versionId)
      : filters.version
        ? eq(task.versionId, filters.version)
        : undefined,
    filters.tag
      ? exists(
          db
            .select({ one: sql`1` })
            .from(taskTag)
            .where(and(eq(taskTag.taskId, task.id), eq(taskTag.tagId, filters.tag))),
        )
      : undefined,
  ]
  const rows = await db
    .select(listColumns)
    .from(task)
    .where(and(...conditions))
    .orderBy(desc(task.number))
    .limit(taskListLimit + 1)
  return { tasks: rows.slice(0, taskListLimit), hasMore: rows.length > taskListLimit }
}

// Current state of a live task, with what the writes need to check (lock, column category, author).
async function loadTask(ctx: ProjectContext, where: SQL) {
  const [row] = await db
    .select({
      id: task.id,
      number: task.number,
      title: task.title,
      description: task.description,
      type: task.type,
      statusId: task.statusId,
      statusCategory: taskStatus.category,
      versionId: task.versionId,
      versionStatus: version.status,
      assigneeId: task.assigneeId,
      startDate: task.startDate,
      dueDate: task.dueDate,
      completedAt: task.completedAt,
      createdBy: task.createdBy,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      deletedAt: task.deletedAt,
      tagIds: tagIdsOfTask,
    })
    .from(task)
    .innerJoin(taskStatus, eq(taskStatus.id, task.statusId))
    .leftJoin(version, eq(version.id, task.versionId))
    .where(and(eq(task.projectId, ctx.projectId), where))
    .limit(1)
  return row
}

// Full detail of a live task: fields, sub-tasks and history. Comments are fetched separately (they are polled).
export async function findTask(ctx: ProjectContext, number: number) {
  const current = await loadTask(ctx, and(eq(task.number, number), isNull(task.deletedAt)) as SQL)
  if (!current) return null

  const [subtasks, events, author] = await Promise.all([
    db
      .select({ id: subtask.id, title: subtask.title, done: subtask.done })
      .from(subtask)
      .where(eq(subtask.taskId, current.id))
      .orderBy(asc(subtask.position), asc(subtask.createdAt)),
    db
      .select({
        id: taskEvent.id,
        type: taskEvent.type,
        payload: taskEvent.payload,
        creditedUserId: taskEvent.creditedUserId,
        actorName: user.name,
        createdAt: taskEvent.createdAt,
      })
      .from(taskEvent)
      .leftJoin(user, eq(user.id, taskEvent.actorId))
      .where(eq(taskEvent.taskId, current.id))
      .orderBy(desc(taskEvent.createdAt), desc(taskEvent.id))
      .limit(200),
    current.createdBy
      ? db.select({ name: user.name }).from(user).where(eq(user.id, current.createdBy))
      : Promise.resolve([]),
  ])

  const { deletedAt: _deletedAt, statusCategory: _category, ...fields } = current
  return {
    ...fields,
    authorName: author[0]?.name ?? null,
    locked: isTaskLocked(current.versionStatus),
    canDelete: canDelete(ctx.role, 'task', current.createdBy === ctx.userId),
    subtasks,
    events,
  }
}

// Checks that the referenced column, version, assignee and tags belong to the project. Returns a user-facing
// failure, or the category of the column when one is given.
async function checkReferences(
  ctx: ProjectContext,
  refs: Partial<Pick<TaskFields, 'statusId' | 'versionId' | 'assigneeId' | 'tagIds'>>,
): Promise<{ ok: false; error: string } | { ok: true; category: StatusCategory | null }> {
  const [statusRows, versionRows, assignable, tagRows] = await Promise.all([
    refs.statusId
      ? db
          .select({ category: taskStatus.category })
          .from(taskStatus)
          .where(and(eq(taskStatus.id, refs.statusId), eq(taskStatus.projectId, ctx.projectId)))
      : null,
    refs.versionId
      ? db
          .select({ status: version.status })
          .from(version)
          .where(and(eq(version.id, refs.versionId), eq(version.projectId, ctx.projectId)))
      : null,
    refs.assigneeId ? canBeAssigned(ctx.projectId, refs.assigneeId) : true,
    refs.tagIds && refs.tagIds.length > 0
      ? db
          .select({ id: tag.id })
          .from(tag)
          .where(and(inArray(tag.id, refs.tagIds), eq(tag.projectId, ctx.projectId)))
      : null,
  ])

  if (statusRows && statusRows.length === 0) {
    return fail('This column no longer exists. Reload the page.')
  }
  if (versionRows) {
    if (versionRows.length === 0) return fail('This version no longer exists. Reload the page.')
    // A released version is locked: no task can be added to it (D-14, D-45).
    if (versionRows[0].status === 'released') {
      return fail('This version is released: tasks cannot be added to it.')
    }
  }
  if (!assignable) return fail('This person is not a member of the project.')
  if (tagRows && tagRows.length !== new Set(refs.tagIds).size) {
    return fail('A tag no longer exists. Reload the page.')
  }
  return { ok: true, category: statusRows?.[0]?.category ?? null }
}

// Ordering key after the last task of a column (soft-deleted ones included: they keep their key).
async function endOfColumn(statusId: string): Promise<string> {
  const [last] = await db
    .select({ position: task.position })
    .from(task)
    .where(eq(task.statusId, statusId))
    .orderBy(desc(task.position))
    .limit(1)
  return generateKeyBetween(last?.position ?? null, null)
}

// Events of one task in a single INSERT … SELECT. `applied` is the condition that the task change went through,
// evaluated in the same transaction (see editTask).
function insertEvents(
  ctx: ProjectContext,
  taskId: string,
  events: (TaskEventDraft | { type: 'created' | 'completed'; payload: null })[],
  creditedUserId: string | null,
  applied: SQL = sql`true`,
) {
  const rows = JSON.stringify(
    events.map((e) => ({
      type: e.type,
      payload: e.payload,
      // D-08: the assignee at the moment of completion is credited, frozen in the event.
      credited_user_id: e.type === 'completed' ? creditedUserId : null,
    })),
  )
  return db.execute(sql`
    insert into ${taskEvent} (project_id, task_id, actor_id, type, credited_user_id, payload)
    select ${ctx.projectId}::uuid, ${taskId}::uuid, ${ctx.userId}, e.type, e.credited_user_id, e.payload
    from jsonb_to_recordset(${rows}::jsonb)
      as e(type task_event_type, credited_user_id text, payload jsonb)
    where ${applied}
  `)
}

// D-20: the number comes from project.task_seq, incremented in the same transaction (db.batch). P-11 (a single
// CTE) is not validated: the batch is atomic too, and the row lock taken by the UPDATE serializes concurrent
// creations, so two tasks never get the same number.
export async function addTask(ctx: ProjectContext, input: CreateTaskInput) {
  const tagIds = [...new Set(input.tagIds)]
  const refs = await checkReferences(ctx, { ...input, tagIds })
  if (!refs.ok) return refs

  const id = crypto.randomUUID()
  const position = await endOfColumn(input.statusId)
  const done = refs.category === 'done'

  const [, inserted] = await db.batch([
    db
      .update(project)
      .set({ taskSeq: sql`${project.taskSeq} + 1` })
      .where(eq(project.id, ctx.projectId)),
    db
      .insert(task)
      .values({
        id,
        projectId: ctx.projectId,
        number: sql`(select task_seq from ${project} where id = ${ctx.projectId})`,
        title: input.title,
        description: input.description,
        type: input.type,
        statusId: input.statusId,
        position,
        versionId: input.versionId,
        assigneeId: input.assigneeId,
        createdBy: ctx.userId,
        startDate: input.startDate,
        dueDate: input.dueDate,
        // Created straight into a done column: completed now (D-07).
        completedAt: done ? new Date() : null,
      })
      .returning({ number: task.number }),
    ...(tagIds.length > 0
      ? [db.insert(taskTag).values(tagIds.map((tagId) => ({ taskId: id, tagId })))]
      : []),
    insertEvents(
      ctx,
      id,
      done
        ? [
            { type: 'created', payload: null },
            { type: 'completed', payload: null },
          ]
        : [{ type: 'created', payload: null }],
      input.assigneeId,
    ),
  ])
  return { ok: true as const, number: inserted[0].number }
}

// Updates the fields that changed, with one history event per field (D-16), in one atomic batch. Every statement is
// conditioned on the task still being editable (D-45): the UPDATE through editableTask(), the others through
// `updated_at = <this write's timestamp>`, which only the UPDATE of this batch can have set.
export async function editTask(ctx: ProjectContext, input: UpdateTaskInput) {
  const current = await loadTask(ctx, and(eq(task.id, input.taskId), isNull(task.deletedAt)) as SQL)
  if (!current) return gone()
  if (isTaskLocked(current.versionStatus)) return fail(lockedTaskMessage)

  const { changed, events } = diffTask(current, input.changes)
  if (events.length === 0) return { ok: true as const }

  const refs = await checkReferences(ctx, {
    statusId: changed.statusId,
    versionId: changed.versionId ?? undefined,
    assigneeId: changed.assigneeId ?? undefined,
    tagIds: changed.tagIds,
  })
  if (!refs.ok) return refs

  const stamp = new Date()
  const set: Partial<typeof task.$inferInsert> = {
    title: changed.title,
    description: changed.description,
    type: changed.type,
    versionId: changed.versionId,
    assigneeId: changed.assigneeId,
    startDate: changed.startDate,
    dueDate: changed.dueDate,
    updatedAt: stamp,
  }

  const allEvents: Parameters<typeof insertEvents>[2] = [...events]
  if (changed.statusId && refs.category) {
    // A moved task goes to the end of its new column (the kanban, phase 5, will place it precisely).
    set.statusId = changed.statusId
    set.position = await endOfColumn(changed.statusId)
    const completion = completionChange(current.statusCategory, refs.category)
    if (completion === 'completed') {
      set.completedAt = stamp
      allEvents.push({ type: 'completed', payload: null })
    } else if (completion === 'reopened') {
      // No `reopened` event (P-08 not validated, D-52): the `status_changed` event records it.
      set.completedAt = null
    }
  }
  const assignee = changed.assigneeId !== undefined ? changed.assigneeId : current.assigneeId
  const applied = sql`exists (select 1 from ${task} where id = ${current.id} and updated_at = ${stamp})`

  const [updated] = await db.batch([
    db
      .update(task)
      .set(set)
      .where(and(eq(task.id, current.id), editableTask(ctx.projectId, current.id)))
      .returning({ id: task.id }),
    ...(changed.tagIds
      ? [
          db.delete(taskTag).where(and(eq(taskTag.taskId, current.id), applied)),
          db.execute(sql`
            insert into ${taskTag} (task_id, tag_id)
            select ${current.id}::uuid, value::uuid
            from jsonb_array_elements_text(${JSON.stringify(changed.tagIds)}::jsonb)
            where ${applied}
          `),
        ]
      : []),
    insertEvents(ctx, current.id, allEvents, assignee, applied),
  ])
  if (updated.length === 0) {
    return fail('This task changed in the meantime (deleted or locked). Reload the page.')
  }
  return { ok: true as const }
}

// Soft delete (D-22): the author or an admin (D-17); a locked task cannot be deleted (D-45).
export async function softDeleteTask(ctx: ProjectContext, taskId: string) {
  const current = await loadTask(ctx, and(eq(task.id, taskId), isNull(task.deletedAt)) as SQL)
  if (!current) return gone()
  if (isTaskLocked(current.versionStatus)) return fail(lockedTaskMessage)
  if (!canDelete(ctx.role, 'task', current.createdBy === ctx.userId)) {
    return fail('Only an admin can delete a task created by someone else.')
  }

  const deleted = await db
    .update(task)
    .set({ deletedAt: new Date() })
    .where(and(eq(task.id, taskId), editableTask(ctx.projectId, taskId)))
    .returning({ id: task.id })
  return deleted.length > 0 ? { ok: true as const, number: current.number } : gone()
}

// Undo of a delete (D-22), with the same rights. Purged tasks (after 30 days, phase 9) cannot come back.
export async function restoreTask(ctx: ProjectContext, taskId: string) {
  const authorOnly = can(ctx.role, 'task.delete.any') ? undefined : eq(task.createdBy, ctx.userId)
  const restored = await db
    .update(task)
    .set({ deletedAt: null })
    .where(
      and(
        eq(task.id, taskId),
        eq(task.projectId, ctx.projectId),
        isNotNull(task.deletedAt),
        authorOnly,
        // Its version may have been released meanwhile: a released version gets no new task (D-14).
        notExists(
          db
            .select({ one: sql`1` })
            .from(version)
            .where(and(eq(version.id, task.versionId), eq(version.status, 'released'))),
        ),
      ),
    )
    .returning({ number: task.number })
  return restored.length > 0
    ? { ok: true as const, number: restored[0].number }
    : fail('This task cannot be restored anymore.')
}

// Used by the project overview later; kept here so that every task query stays in this file.
export type TaskListRow = Awaited<ReturnType<typeof findTasks>>['tasks'][number]
