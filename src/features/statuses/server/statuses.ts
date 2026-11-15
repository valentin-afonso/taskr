// Kanban columns of a project (D-05, D-43). Every function is scoped to ctx.projectId (D-48). Server only.
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing'

import type { ProjectContext } from '#/features/projects/server/project-access'
import type {
  CreateStatusInput,
  DeleteStatusInput,
  MoveStatusInput,
  UpdateStatusInput,
} from '#/features/statuses/status.schemas'
import { fail } from '#/lib/action-result'
import { db } from '#/server/db/client'
import { isForeignKeyViolation } from '#/server/db/errors'
import { task, taskEvent, taskStatus } from '#/server/db/schema'

const notFound = () => fail('This column no longer exists. Reload the page.')

export function findStatuses(ctx: ProjectContext) {
  return db
    .select({
      id: taskStatus.id,
      name: taskStatus.name,
      color: taskStatus.color,
      category: taskStatus.category,
      // Live tasks only: the number shown to the user. Soft-deleted tasks still count for the RESTRICT rule.
      // db.$count keeps the outer column qualified ("task_status"."id"); a raw sql`` subquery in a single-table
      // select renders a bare "id", which Postgres would resolve to task.id.
      taskCount: db.$count(task, and(eq(task.statusId, taskStatus.id), isNull(task.deletedAt))),
    })
    .from(taskStatus)
    .where(eq(taskStatus.projectId, ctx.projectId))
    .orderBy(asc(taskStatus.position))
}

async function lastPosition(projectId: string): Promise<string | null> {
  const [row] = await db
    .select({ position: taskStatus.position })
    .from(taskStatus)
    .where(eq(taskStatus.projectId, projectId))
    .orderBy(desc(taskStatus.position))
    .limit(1)
  return row?.position ?? null
}

// New columns go to the end of the board.
export async function addStatus(ctx: ProjectContext, input: CreateStatusInput) {
  const position = generateKeyBetween(await lastPosition(ctx.projectId), null)
  const [row] = await db
    .insert(taskStatus)
    .values({ projectId: ctx.projectId, ...input, position })
    .returning({ id: taskStatus.id })
  return { ok: true as const, id: row.id }
}

// The category of a column that holds tasks cannot change: it would complete or reopen all of them at once
// (P-32). Checked in the UPDATE itself, so a task added meanwhile cannot slip through.
export async function editStatus(ctx: ProjectContext, input: UpdateStatusInput) {
  const updated = await db
    .update(taskStatus)
    .set({ name: input.name, color: input.color, category: input.category })
    .where(
      and(
        eq(taskStatus.id, input.statusId),
        eq(taskStatus.projectId, ctx.projectId),
        sql`(${taskStatus.category} = ${input.category}
          or not exists (select 1 from ${task} where ${task.statusId} = ${taskStatus.id}))`,
      ),
    )
    .returning({ id: taskStatus.id })
  if (updated.length > 0) return { ok: true as const }

  const [exists] = await db
    .select({ id: taskStatus.id })
    .from(taskStatus)
    .where(and(eq(taskStatus.id, input.statusId), eq(taskStatus.projectId, ctx.projectId)))
  return exists
    ? fail('Move the tasks out of this column before changing its category.')
    : notFound()
}

// Places the column between two neighbors with a fractional key: only this row changes (P-04).
export async function reorderStatus(ctx: ProjectContext, input: MoveStatusInput) {
  const ids = [input.statusId, input.previousId, input.nextId].filter((id) => id !== null)
  const rows = await db
    .select({ id: taskStatus.id, position: taskStatus.position })
    .from(taskStatus)
    .where(and(eq(taskStatus.projectId, ctx.projectId), inArray(taskStatus.id, ids)))
  const positionOf = (id: string | null) =>
    id === null ? null : rows.find((r) => r.id === id)?.position
  const previous = positionOf(input.previousId)
  const next = positionOf(input.nextId)
  if (!rows.some((r) => r.id === input.statusId) || previous === undefined || next === undefined) {
    return notFound()
  }

  let position: string
  try {
    position = generateKeyBetween(previous, next)
  } catch {
    // Neighbors out of order: the board changed since the page was loaded.
    return fail('The columns changed in the meantime. Reload the page.')
  }
  await db
    .update(taskStatus)
    .set({ position })
    .where(and(eq(taskStatus.id, input.statusId), eq(taskStatus.projectId, ctx.projectId)))
  return { ok: true as const }
}

// D-43: the tasks of the column (soft-deleted ones included) move to the target column, appended in their order,
// with a `status_changed` event each; then the column is deleted. One atomic batch. The target must have the same
// category (P-32). If a task lands in the column meantime, RESTRICT fails the delete and the batch rolls back.
export async function dropStatus(ctx: ProjectContext, input: DeleteStatusInput) {
  const ids = input.targetId ? [input.statusId, input.targetId] : [input.statusId]
  const statuses = await db
    .select({ id: taskStatus.id, category: taskStatus.category })
    .from(taskStatus)
    .where(and(eq(taskStatus.projectId, ctx.projectId), inArray(taskStatus.id, ids)))
  const source = statuses.find((s) => s.id === input.statusId)
  if (!source) return notFound()

  const deleteSource = db
    .delete(taskStatus)
    .where(and(eq(taskStatus.id, source.id), eq(taskStatus.projectId, ctx.projectId)))

  const tasks = await db
    .select({ id: task.id })
    .from(task)
    .where(eq(task.statusId, source.id))
    .orderBy(asc(task.position))

  try {
    if (tasks.length === 0) {
      await deleteSource
      return { ok: true as const }
    }

    const target = statuses.find((s) => s.id === input.targetId)
    if (!target || target.id === source.id) {
      return fail('Choose the column that will receive the tasks of this column.')
    }
    if (target.category !== source.category) {
      return fail('Tasks can only move to a column of the same category.')
    }

    const [last] = await db
      .select({ position: task.position })
      .from(task)
      .where(eq(task.statusId, target.id))
      .orderBy(desc(task.position))
      .limit(1)
    const keys = generateNKeysBetween(last?.position ?? null, null, tasks.length)
    const moves = JSON.stringify(tasks.map((t, i) => ({ id: t.id, position: keys[i] })))

    await db.batch([
      db.execute(sql`
        with moved as (
          update ${task}
          set status_id = ${target.id}::uuid, position = v.position, updated_at = now()
          from jsonb_to_recordset(${moves}::jsonb) as v(id uuid, position text)
          where ${task.id} = v.id and ${task.statusId} = ${source.id}::uuid
          returning ${task.id} as id
        )
        insert into ${taskEvent} (project_id, task_id, actor_id, type, payload)
        select ${ctx.projectId}::uuid, moved.id, ${ctx.userId}, 'status_changed',
          jsonb_build_object('field', 'status', 'from', ${source.id}::text, 'to', ${target.id}::text)
        from moved
      `),
      deleteSource,
    ])
    return { ok: true as const }
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      return fail('Tasks were added to this column in the meantime. Try again.')
    }
    throw error
  }
}
