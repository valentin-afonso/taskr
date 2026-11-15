// Tasks of a project: list, board, detail, create, update, move, soft delete and restore. Every function is scoped
// to ctx.projectId (D-48). Server only.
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
import { type BoardLimits, boardColumnLimit } from '#/features/tasks/kanban.rules'
import {
  completionChange,
  datesInOrder,
  datesOrderMessage,
  diffTask,
  isTaskLocked,
  lockedTaskMessage,
  type TaskEventDraft,
  type TaskFields,
} from '#/features/tasks/task.rules'
import type {
  CreateTaskInput,
  MoveTaskInput,
  TaskFilters,
  UpdateTaskInput,
} from '#/features/tasks/task.schemas'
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

export const listColumns = {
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

// Live tasks of the project matching the filters (P-06): shared by the list, the board and the Gantt.
export function filterConditions(ctx: ProjectContext, filters: TaskFilters): SQL | undefined {
  return and(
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
  )
}

// List view: newest first.
export async function findTasks(ctx: ProjectContext, filters: TaskFilters) {
  const rows = await db
    .select(listColumns)
    .from(task)
    .where(filterConditions(ctx, filters))
    .orderBy(desc(task.number))
    .limit(taskListLimit + 1)
  return { tasks: rows.slice(0, taskListLimit), hasMore: rows.length > taskListLimit }
}

// Board (P-04 → D-54): the tasks of each column in their order, at most `limits[statusId]` per column (100 by
// default, more after "Load more"), with the number of matching tasks of the column. One query: a CTE ranks the
// matching tasks within their column (task_board_idx), the outer select keeps the first ones.
export async function findBoard(ctx: ProjectContext, filters: TaskFilters, limits: BoardLimits) {
  const ranked = db.$with('ranked').as(
    db
      .select({
        id: task.id,
        statusId: task.statusId,
        rank: sql<number>`(row_number() over (partition by ${task.statusId} order by ${task.position}, ${task.number}))::int`.as(
          'rank',
        ),
        total: sql<number>`(count(*) over (partition by ${task.statusId}))::int`.as('total'),
      })
      .from(task)
      .where(filterConditions(ctx, filters)),
  )
  const limitOf = sql`coalesce((${JSON.stringify(limits)}::jsonb ->> ${ranked.statusId}::text)::int, ${boardColumnLimit})`
  const rows = await db
    .with(ranked)
    .select({ ...listColumns, total: ranked.total })
    .from(task)
    .innerJoin(ranked, eq(ranked.id, task.id))
    .where(sql`${ranked.rank} <= ${limitOf}`)
    .orderBy(asc(task.statusId), asc(ranked.rank))

  const columns = new Map<string, { statusId: string; total: number; tasks: TaskListRow[] }>()
  for (const { total, ...row } of rows) {
    let column = columns.get(row.statusId)
    if (!column) {
      column = { statusId: row.statusId, total, tasks: [] }
      columns.set(row.statusId, column)
    }
    column.tasks.push(row)
  }
  return {
    columns: [...columns.values()].map((c) => ({ ...c, hasMore: c.total > c.tasks.length })),
  }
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

// Entering or leaving a done column (D-07, D-08, BR-104): the completion date to write, and the `completed` event
// to add. Leaving done writes no `reopened` event (P-08 not validated, D-53): `status_changed` records it.
function completionUpdate(
  from: StatusCategory,
  to: StatusCategory,
  stamp: Date,
): { completedAt?: Date | null; events: { type: 'completed'; payload: null }[] } {
  switch (completionChange(from, to)) {
    case 'completed':
      return { completedAt: stamp, events: [{ type: 'completed', payload: null }] }
    case 'reopened':
      return { completedAt: null, events: [] }
    default:
      return { events: [] }
  }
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
  // P-28 → D-60, against the stored date when only one changes (the database check is the last guard).
  if (
    !datesInOrder(
      changed.startDate !== undefined ? changed.startDate : current.startDate,
      changed.dueDate !== undefined ? changed.dueDate : current.dueDate,
    )
  ) {
    return fail(datesOrderMessage)
  }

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
    // Changed from the list or the detail: the task goes to the end of its new column (the board places it
    // precisely, see moveTask).
    set.statusId = changed.statusId
    set.position = await endOfColumn(changed.statusId)
    const completion = completionUpdate(current.statusCategory, refs.category, stamp)
    if (completion.completedAt !== undefined) set.completedAt = completion.completedAt
    allEvents.push(...completion.events)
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

// Board move (P-04 → D-54): the task goes to `statusId`, between the two given tasks of that column (null = the
// start or the end of the column; both null = the end). The client sends the ids of the neighbors, never a key: the
// server reads their keys and computes one between them, so only this row changes. If the neighbors moved or
// disappeared meanwhile, the task goes to the end of the column rather than failing.
// Changing column writes `status_changed` (+ `completed` with the credit of the assignee, D-08); a move within the
// column writes no event.
export async function moveTask(ctx: ProjectContext, input: MoveTaskInput) {
  const current = await loadTask(ctx, and(eq(task.id, input.taskId), isNull(task.deletedAt)) as SQL)
  if (!current) return gone()
  if (isTaskLocked(current.versionStatus)) return fail(lockedTaskMessage)

  const neighborIds = [input.previousId, input.nextId].filter((id) => id !== null)
  const [statuses, neighbors] = await Promise.all([
    db
      .select({ category: taskStatus.category })
      .from(taskStatus)
      .where(and(eq(taskStatus.id, input.statusId), eq(taskStatus.projectId, ctx.projectId))),
    neighborIds.length > 0
      ? db
          .select({ id: task.id, position: task.position })
          .from(task)
          .where(
            and(
              eq(task.projectId, ctx.projectId),
              eq(task.statusId, input.statusId),
              isNull(task.deletedAt),
              inArray(task.id, neighborIds),
            ),
          )
      : [],
  ])
  const category = statuses[0]?.category
  if (!category) return fail('This column no longer exists. Reload the page.')

  const position =
    keyBetweenNeighbors(neighbors, input.previousId, input.nextId) ??
    (await endOfColumn(input.statusId))

  const stamp = new Date()
  const set: Partial<typeof task.$inferInsert> = {
    statusId: input.statusId,
    position,
    updatedAt: stamp,
  }
  const events: Parameters<typeof insertEvents>[2] = []
  if (input.statusId !== current.statusId) {
    events.push({
      type: 'status_changed',
      payload: { field: 'status', from: current.statusId, to: input.statusId },
    })
    const completion = completionUpdate(current.statusCategory, category, stamp)
    if (completion.completedAt !== undefined) set.completedAt = completion.completedAt
    events.push(...completion.events)
  }
  const applied = sql`exists (select 1 from ${task} where id = ${current.id} and updated_at = ${stamp})`

  const [updated] = await db.batch([
    db
      .update(task)
      .set(set)
      .where(and(eq(task.id, current.id), editableTask(ctx.projectId, current.id)))
      .returning({ id: task.id }),
    ...(events.length > 0
      ? [insertEvents(ctx, current.id, events, current.assigneeId, applied)]
      : []),
  ])
  if (updated.length === 0) {
    return fail('This task changed in the meantime (deleted or locked). Reload the page.')
  }
  return { ok: true as const }
}

// Key between the given neighbors, or null when it cannot be computed (a neighbor is gone or left the column, or
// they are out of order): the caller then puts the task at the end of the column. Both null: null too.
function keyBetweenNeighbors(
  rows: { id: string; position: string }[],
  previousId: string | null,
  nextId: string | null,
): string | null {
  if (previousId === null && nextId === null) return null
  const positionOf = (id: string | null) =>
    id === null ? null : rows.find((r) => r.id === id)?.position
  const previous = positionOf(previousId)
  const next = positionOf(nextId)
  if (previous === undefined || next === undefined) return null
  try {
    return generateKeyBetween(previous, next)
  } catch {
    return null
  }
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
